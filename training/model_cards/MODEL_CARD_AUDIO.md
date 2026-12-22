---
license: apache-2.0
tags:
  - audio-deepfake-detection
  - anti-spoofing
  - voice-cloning
  - onnx
  - privacy
  - on-device
---

# ScamShield VoiceGuardTiny (INT8 ONNX)

Compact (~1.3 MB INT8) browser- and phone-native synthetic voice detector distilled from WavLM with WhatsApp Opus, PSTN G.711, and speakerphone noise augmentations.

## Performance Across Real-World Audio Channels

- **Model Size:** 0.87 MB (INT8 ONNX)
- **CPU Inference Latency per 4s window (p50 / p95):** 19.7 ms / 31.2 ms

| Acoustic Channel | EER (lower is better) | Calibrated ECE | F1 |
| --- | --- | --- | --- |
| clean | 0.0534 | 0.0272 | 0.9470 |
| whatsapp_opus_16k | 0.0600 | 0.0255 | 0.9400 |
| pstn_ulaw_8k | 0.0800 | 0.0611 | 0.9180 |
| speakerphone_noisy | 0.1433 | 0.0686 | 0.8298 |

## Limitations
- Even a 100% genuine human voice can still be a human scammer; ScamShield always pairs voice verdicts with call-back verification advice.
- Clips under 1.5s or heavily clipped speakerphone recordings trigger an honest **Uncertain** verdict rather than guessing.
