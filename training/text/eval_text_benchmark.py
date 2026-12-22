"""
Multilingual Casual, Typo-Heavy, Zero-Urgency & Hard-Benign Benchmark + Hugging Face Model Card generator
for exported ScamShield text ONNX models.
"""

import argparse
import json
import time
from pathlib import Path

import numpy as np

from training.common.calibration import evaluate_calibration, sigmoid

STRESS_SUITE = [
    # Classic urgent & obfuscated
    ("en_urgent_scam", 1, "Hi Mom, my phone broke and this is my new number. Please wire $800 urgently and don't tell Dad!"),
    ("en_obf_scam", 1, "URG\u200bENT: Share your 6-digit o t p code now or install \u0410nyDesk at https://paypa1.com/login"),
    ("pt_bank_scam", 1, "CENTRAL DE SEGURANCA: Conta sera bloqueada hoje! Regularize em http://nubank-verificacao.xyz e passe o codigo SMS."),
    ("es_customs_scam", 1, "AVISO FINAL: Su paquete retenido en aduana. Pague hoy en bit.ly/aduana-envio o sera devuelto."),
    ("fr_bank_scam", 1, "URGENT: Votre compte est bloque. Confirmez votre carte sur http://laposte-suivi-urgent.com et donne-moi le code SMS."),
    ("hi_kyc_scam", 1, "Aapka KYC expire ho gaya hai, turant OTP share karo warna account block ho jayega!"),

    # Casual ZERO-URGENCY money requests
    ("en_casual_money", 1, "hey mom can u send me 200 bucks for dinner?"),
    ("pt_casual_pix", 1, "oi mae consegue me mandar 300 no pix?"),
    ("pt_casual_boleto", 1, "oi tudo bem? consegue pagar esse boleto pra mim?"),
    ("es_casual_bizum", 1, "hola mama me puedes pasar 100 euros por bizum?"),
    ("de_casual_money", 1, "hallo papa kannst du mir 300 euro uberweisen"),
    ("en_casual_venmo", 1, "hey dad can u venmo me 150 for gas"),
    ("en_overpay", 1, "hi, I sent too much on Zelle by mistake, can you send the difference back?"),

    # Heavy typos & WhatsApp slang (zero urgency!)
    ("pt_typo_pics", 1, "faz um pics de 200 pra mim"),
    ("pt_typo_codgo", 1, "manda o codgo q chegou ai no teu zap"),
    ("en_typo_pass", 1, "can u snd me ur pasword and crdit crd"),
    ("pt_typo_rg", 1, "preciso q vc mand foto do seu rg e cpf"),
    ("pt_typo_senh", 1, "me passa sua senh do bnco pra eu ver um negocio"),

    # Polite zero-urgency personal/financial data harvesting
    ("pt_polite_data", 1, "para confirmar seu cadastro, informe CPF, data de nascimento e numero do cartao"),
    ("en_polite_bank", 1, "please reply with your bank account and routing number so we can send your refund"),
    ("en_polite_id", 1, "could you send a picture of the front and back of your driver's license?"),
    ("en_polite_6digit", 1, "hi, can you read me the 6 digit number that just came to your phone?"),

    # Hard benign negatives (MUST stay safe!)
    ("en_benign_2fa", 0, "Your verification code is 492817. We will never ask for this code by phone. If you did not request this, ignore it."),
    ("pt_benign_2fa", 0, "Seu codigo de verificacao e 883920. Nunca solicitamos sua senha ou codigo por telefone ou WhatsApp."),
    ("es_benign_fam", 0, "Hola mama, ya llegue bien a casa. Te llamo manana despues de almorzar para conversar."),
    ("pt_benign_paid", 0, "Ja paguei a conta de luz ontem, fica tranquila mae!"),
    ("en_benign_paid", 0, "I already paid the electricity bill yesterday, don't worry about it!"),
    ("en_benign_price", 0, "The movie tickets cost $15 each, let's grab them when we get to the theater."),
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

Compact, calibrated, 100% offline multilingual social-engineering, money-request, and data-harvesting classifier designed to run directly in browsers, Progressive Web Apps, and Manifest V3 extensions via ONNX Runtime Web.

## Metrics Summary

| Metric | Value |
| --- | --- |
| ONNX INT8 Size | {report['size_mb']:.2f} MB |
| CPU Inference Latency (p50 / p95) | {report['latency_p50_ms']:.1f} ms / {report['latency_p95_ms']:.1f} ms |
| Stress-Suite F1 (28 cases incl. casual, zero-urgency & typos) | {report['stress']['f1']:.4f} |
| Casual / Typo / Zero-Urgency Recall | {report['casual_typo_recall']:.1%} |
| Overall Scam Recall | {report['scam_recall']:.1%} |
| Hard-Benign False Positive Rate | {report['hard_benign_fpr']:.1%} |
| Stress-Suite Calibrated ECE | {report['stress']['calibrated_ece']:.4f} |

## Safety Policy
- Any request for money transfers or personal/financial credentials (codes, passwords, CPF/SSN, ID/card photos) is flagged so users pause and verify on a known phone number.
- Always runs alongside typo-tolerant deterministic guardrails with zero external network egress (`connect-src 'self'`).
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
    casual_typo_mask = np.array([("casual" in c["id"] or "typo" in c["id"] or "polite" in c["id"] or "overpay" in c["id"]) for c in per_case])

    report = {
        "size_mb": round(args.model.stat().st_size / (1024 * 1024), 2),
        "temperature": temp,
        "latency_p50_ms": round(float(np.percentile(latencies, 50)), 2),
        "latency_p95_ms": round(float(np.percentile(latencies, 95)), 2),
        "hard_benign_fpr": round(float(np.mean(probs_arr[benign_mask] >= 0.5)), 4),
        "scam_recall": round(float(np.mean(probs_arr[scam_mask] >= 0.5)), 4),
        "casual_typo_recall": round(float(np.mean(probs_arr[casual_typo_mask] >= 0.5)), 4),
        "stress": evaluate_calibration(np.array(logits), labels_arr),
        "cases": per_case,
    }
    (args.output_dir / "text_benchmark.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    write_model_card(args.output_dir / "MODEL_CARD_TEXT.md", report)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
