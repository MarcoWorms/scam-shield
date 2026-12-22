---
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
| ONNX INT8 Size | 58.68 MB |
| CPU Inference Latency (p50 / p95) | 21.8 ms / 23.9 ms |
| Stress-Suite F1 | 1.0000 |
| Stress-Suite Calibrated ECE | 0.0150 |
| Hard-Benign False Positive Rate | 0.0% |
| Adversarial / Multilingual Recall | 100.0% |

## Known Limitations & Honest Abstention
- Always run alongside deterministic URL/OTP guardrails and present ambiguous scores (`0.36–0.56`) as **Uncertain — Ask Someone You Trust**.
- Real-world scammer phrasing evolves quickly; re-calibrate temperature on newly collected local regional scams before major releases.
- Never used to send user messages to external servers (`connect-src 'self'`).
