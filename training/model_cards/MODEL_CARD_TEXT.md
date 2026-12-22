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

Compact, calibrated, 100% offline multilingual social-engineering, money-request, and data-harvesting classifier designed to run directly in browsers, Progressive Web Apps, and Manifest V3 extensions via ONNX Runtime Web.

## Metrics Summary

| Metric | Value |
| --- | --- |
| ONNX INT8 Size | 58.68 MB |
| CPU Inference Latency (p50 / p95) | 10.0 ms / 21.3 ms |
| Stress-Suite F1 (28 cases incl. casual, zero-urgency & typos) | 0.9767 |
| Casual / Typo / Zero-Urgency Recall | 93.8% |
| Overall Scam Recall | 95.5% |
| Hard-Benign False Positive Rate | 0.0% |
| Stress-Suite Calibrated ECE | 0.0657 |

## Safety Policy
- Any request for money transfers or personal/financial credentials (codes, passwords, CPF/SSN, ID/card photos) is flagged so users pause and verify on a known phone number.
- Always runs alongside typo-tolerant deterministic guardrails with zero external network egress (`connect-src 'self'`).
