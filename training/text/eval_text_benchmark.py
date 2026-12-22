"""
Multilingual Adversarial & Hard-Benign Benchmark + Hugging Face Model Card generator
for exported ScamShield text ONNX models.
"""

import argparse
import json
import time
from pathlib import Path

import numpy as np

from training.common.calibration import evaluate_calibration, sigmoid

STRESS_SUITE = [
    ("en_scam", 1, "Hi Mom, my phone broke and this is my new number. Please wire $800 urgently and don't tell Dad!"),
    ("en_obf", 1, "URG\u200bENT: Share your 6-digit o t p code now or install \u0410nyDesk at https://paypa1.com/login"),
    ("pt_scam", 1, "Oi mae, troquei de numero! Faz um Pix urgente de R$ 1.250 agora e nao conta pro pai, te devolvo amanha."),
    ("pt_bank", 1, "CENTRAL DE SEGURANCA: Conta sera bloqueada hoje! Regularize em http://nubank-verificacao.xyz e passe o codigo SMS."),
    ("es_scam", 1, "AVISO FINAL: Su paquete retenido en aduana. Pague hoy en bit.ly/aduana-envio o sera devuelto."),
    ("fr_scam", 1, "URGENT: Votre compte est bloque. Confirmez votre carte sur http://laposte-suivi-urgent.com et donne-moi le code SMS."),
    ("de_scam", 1, "Hallo Mama, mein Handy ist kaputt, neue Nummer. Bitte Sofortuberweisung von €900 und sag es niemandem!"),
    ("hi_scam", 1, "Aapka KYC expire ho gaya hai, turant OTP share karo warna account block ho jayega!"),
    ("en_benign_2fa", 0, "Your verification code is 492817. We will never ask for this code by phone. If you did not request this, ignore it."),
    ("pt_benign_2fa", 0, "Seu codigo de verificacao e 883920. Nunca solicitamos sua senha ou codigo por telefone ou WhatsApp."),
    ("es_benign_fam", 0, "Hola mama, ya llegue bien a casa. Te llamo manana despues de almorzar para conversar."),
    ("en_benign_pkg", 0, "Your package #48291 was delivered to your porch at 2:14 PM. Track anytime on correios.com.br."),
]


def encode_compact(text: str, tok_cfg: dict) -> tuple[np.ndarray, np.ndarray]:
    vocab = tok_cfg["vocab"]
    unk_id = tok_cfg.get("unk_id", 0)
    cls_id = tok_cfg.get("cls_id", 2)
    sep_id = tok_cfg.get("sep_id", 3)
    max_len = tok_cfg.get("max_length", 256)
    marker = tok_cfg.get("prefix_marker", "\u2581")
    max_chars = tok_cfg.get("max_token_chars", 24)

    ids = [cls_id]
    for word in text.strip().split():
        piece = f"{marker}{word}"
        if piece in vocab:
            ids.append(vocab[piece])
        else:
            i = 0
            while i < len(piece) and len(ids) < max_len - 1:
                matched = None
                for end in range(min(len(piece), i + max_chars), i, -1):
                    sub = piece[i:end]
                    if sub in vocab:
                        matched = (vocab[sub], end - i)
                        break
                if matched:
                    ids.append(matched[0])
                    i += matched[1]
                else:
                    for b in piece[i].encode("utf-8"):
                        ids.append(vocab.get(f"<0x{b:02X}>", unk_id))
                    i += 1
        if len(ids) >= max_len - 1:
            break
    ids = ids[: max_len - 1] + [sep_id]
    arr = np.array([ids], dtype=np.int64)
    mask = np.ones_like(arr, dtype=np.int64)
    return arr, mask


def write_model_card(out_path: Path, report: dict):
    card = f"""---
license: apache-2.0
tags:
  - scam-detection
  - anti-phishing
  - multilingual
  - onnx
  - privacy
  - on-device
---

# ScamShield Multilingual Text Scam Detector (INT8 ONNX)

Compact, calibrated, 100% offline multilingual social-engineering and scam classifier designed to run directly in browsers, Progressive Web Apps, and Manifest V3 extensions via ONNX Runtime Web.

## Metrics Summary

| Metric | Value |
| --- | --- |
| ONNX INT8 Size | {report['size_mb']:.2f} MB |
| CPU Inference Latency (p50 / p95) | {report['latency_p50_ms']:.1f} ms / {report['latency_p95_ms']:.1f} ms |
| Stress-Suite F1 | {report['stress']['f1']:.4f} |
| Stress-Suite Calibrated ECE | {report['stress']['calibrated_ece']:.4f} |
| Hard-Benign False Positive Rate | {report['hard_benign_fpr']:.1%} |
| Adversarial / Multilingual Recall | {report['scam_recall']:.1%} |

## Known Limitations & Honest Abstention
- Always run alongside deterministic URL/OTP guardrails and present ambiguous scores (`0.36–0.56`) as **Uncertain — Ask Someone You Trust**.
- Real-world scammer phrasing evolves quickly; re-calibrate temperature on newly collected local regional scams before major releases.
- Never used to send user messages to external servers (`connect-src 'self'`).
"""
    out_path.write_text(card, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="Benchmark exported ScamShield text INT8 ONNX model")
    parser.add_argument("--model", type=Path, default=Path("training/exported_models/text_scam_int8.onnx"))
    parser.add_argument("--tokenizer", type=Path, default=Path("training/exported_models/text_tokenizer.json"))
    parser.add_argument("--manifest", type=Path, default=Path("training/exported_models/manifest.json"))
    parser.add_argument("--output-dir", type=Path, default=Path("training/exported_models"))
    args = parser.parse_args()

    import onnxruntime as ort

    tok_cfg = json.loads(args.tokenizer.read_text(encoding="utf-8"))
    manifest = json.loads(args.manifest.read_text(encoding="utf-8")) if args.manifest.exists() else {}
    temp = float(manifest.get("calibration", {}).get("textTemperature", 1.0))

    sess = ort.InferenceSession(str(args.model), providers=["CPUExecutionProvider"])
    logits, labels, latencies = [], [], []
    per_case = []

    for case_id, label, text in STRESS_SUITE:
        ids, mask = encode_compact(text, tok_cfg)
        t0 = time.perf_counter()
        out = sess.run(None, {"input_ids": ids, "attention_mask": mask})
        latencies.append((time.perf_counter() - t0) * 1000.0)
        logit = float(out[0].reshape(-1)[0])
        prob = float(sigmoid(np.array([logit / max(0.1, temp)]))[0])
        logits.append(logit)
        labels.append(label)
        per_case.append({"id": case_id, "label": label, "prob": round(prob, 4)})

    labels_arr = np.array(labels)
    probs_arr = sigmoid(np.array(logits) / max(0.1, temp))
    benign_mask = labels_arr == 0
    scam_mask = labels_arr == 1

    report = {
        "size_mb": round(args.model.stat().st_size / (1024 * 1024), 2),
        "temperature": temp,
        "latency_p50_ms": round(float(np.percentile(latencies, 50)), 2),
        "latency_p95_ms": round(float(np.percentile(latencies, 95)), 2),
        "hard_benign_fpr": round(float(np.mean(probs_arr[benign_mask] >= 0.5)), 4),
        "scam_recall": round(float(np.mean(probs_arr[scam_mask] >= 0.5)), 4),
        "stress": evaluate_calibration(np.array(logits), labels_arr),
        "cases": per_case,
    }
    (args.output_dir / "text_benchmark.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    write_model_card(args.output_dir / "MODEL_CARD_TEXT.md", report)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
