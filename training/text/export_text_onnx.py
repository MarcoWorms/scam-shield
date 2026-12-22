import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch
from onnxruntime.quantization import QuantType, quantize_dynamic
from transformers import AutoTokenizer

from training.text.train_text import MultiTaskScamClassifier


def prune_vocab_byte_safe(model: MultiTaskScamClassifier, tokenizer, corpus_path: Path | None, target_vocab: int):
    """Prunes large multilingual embedding tables while preserving special + all 256 byte-fallback tokens."""
    vocab = tokenizer.get_vocab()
    if target_vocab <= 0 or target_vocab >= len(vocab):
        return vocab

    keep = set()
    for tok in tokenizer.all_special_tokens:
        if tok in vocab:
            keep.add(tok)
    for b in range(256):
        hex_tok = f"<0x{b:02X}>"
        if hex_tok in vocab:
            keep.add(hex_tok)

    counts = Counter()
    if corpus_path and corpus_path.exists():
        for line in corpus_path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            row = json.loads(line)
            for tok in tokenizer.tokenize(row["text"]):
                counts[tok] += 1

    for tok, _ in counts.most_common():
        if len(keep) >= target_vocab:
            break
        if tok in vocab:
            keep.add(tok)

    for tok, _ in sorted(vocab.items(), key=lambda kv: kv[1]):
        if len(keep) >= target_vocab:
            break
        keep.add(tok)

    kept_sorted = sorted(keep, key=lambda t: vocab[t])
    old_ids = torch.tensor([vocab[t] for t in kept_sorted], dtype=torch.long)

    emb = model.encoder.get_input_embeddings()
    new_weight = emb.weight.data[old_ids].clone()
    new_emb = torch.nn.Embedding(len(kept_sorted), emb.embedding_dim)
    new_emb.weight.data.copy_(new_weight)
    model.encoder.set_input_embeddings(new_emb)
    model.config.vocab_size = len(kept_sorted)

    return {tok: new_id for new_id, tok in enumerate(kept_sorted)}


def export_compact_tokenizer_json(new_vocab: dict, tokenizer, max_length: int, out_path: Path):
    def tok_id(tok, fallback=0):
        return new_vocab.get(tok, fallback)

    payload = {
        "vocab": new_vocab,
        "unk_id": tok_id(tokenizer.unk_token, 0),
        "cls_id": tok_id(tokenizer.cls_token or tokenizer.bos_token, 2),
        "sep_id": tok_id(tokenizer.sep_token or tokenizer.eos_token, 3),
        "pad_id": tok_id(tokenizer.pad_token, 0),
        "max_length": max_length,
        "lowercase": False,
        "prefix_marker": "\u2581",
        "byte_fallback": True,
        "max_token_chars": 24,
    }
    out_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="Export calibrated ScamShield text model to INT8 ONNX")
    parser.add_argument("--checkpoint", type=Path, default=Path("training/checkpoints/text/best.pt"))
    parser.add_argument("--corpus", type=Path, default=Path("training/data/text/train.jsonl"))
    parser.add_argument("--output-dir", type=Path, default=Path("training/exported_models"))
    parser.add_argument("--prune-vocab", type=int, default=48000, help="0 disables pruning; 48000 shrinks ~143MB -> ~58MB")
    args = parser.parse_args()

    ckpt = torch.load(args.checkpoint, map_location="cpu", weights_only=False)
    backbone = ckpt["backbone"]
    tokenizer = AutoTokenizer.from_pretrained(args.checkpoint.parent / "tokenizer")

    model = MultiTaskScamClassifier(backbone, for_export=True)
    model.load_state_dict(ckpt["state_dict"])
    model.float().eval()

    new_vocab = prune_vocab_byte_safe(model, tokenizer, args.corpus, args.prune_vocab)
    args.output_dir.mkdir(parents=True, exist_ok=True)

    tok_path = args.output_dir / "text_tokenizer.json"
    export_compact_tokenizer_json(new_vocab, tokenizer, ckpt.get("max_length", 256), tok_path)

    fp32_path = args.output_dir / "text_scam_fp32.onnx"
    int8_path = args.output_dir / "text_scam_int8.onnx"

    dummy_ids = torch.randint(0, len(new_vocab), (1, 32), dtype=torch.long)
    dummy_mask = torch.ones((1, 32), dtype=torch.long)

    export_kwargs = dict(
        export_params=True,
        opset_version=17,
        do_constant_folding=True,
        input_names=["input_ids", "attention_mask"],
        output_names=["scam_logit", "tactic_logits"],
        dynamic_axes={
            "input_ids": {0: "batch", 1: "seq"},
            "attention_mask": {0: "batch", 1: "seq"},
            "scam_logit": {0: "batch"},
            "tactic_logits": {0: "batch"},
        },
    )
    try:
        torch.onnx.export(model, (dummy_ids, dummy_mask), str(fp32_path), dynamo=False, **export_kwargs)
    except TypeError:
        torch.onnx.export(model, (dummy_ids, dummy_mask), str(fp32_path), **export_kwargs)

    quantize_dynamic(str(fp32_path), str(int8_path), weight_type=QuantType.QUInt8)
    fp32_path.unlink(missing_ok=True)

    # Verify ONNX parity
    with torch.no_grad():
        pt_scam, _ = model(dummy_ids, dummy_mask)
    sess = ort.InferenceSession(str(int8_path), providers=["CPUExecutionProvider"])
    ort_out = sess.run(None, {"input_ids": dummy_ids.numpy(), "attention_mask": dummy_mask.numpy()})
    max_diff = float(np.max(np.abs(pt_scam.numpy() - ort_out[0])))
    print(f"Exported {int8_path} ({int8_path.stat().st_size / (1024*1024):.1f} MB) | INT8 max logit delta={max_diff:.4f}")

    manifest_path = args.output_dir / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"schemaVersion": 1, "calibration": {}, "models": {}}
    temp = ckpt.get("calibration", {}).get("temperature", 1.0)
    manifest["calibration"]["textTemperature"] = temp
    manifest["models"]["text"] = {
        "name": f"scamshield-{Path(backbone).name}-int8",
        "file": int8_path.name,
        "tokenizerFile": tok_path.name,
        "available": True,
        "temperature": temp,
        "vocabSize": len(new_vocab),
        "bytes": int8_path.stat().st_size,
        "sha256": hashlib.sha256(int8_path.read_bytes()).hexdigest(),
        "valMetrics": ckpt.get("calibration", {}),
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
