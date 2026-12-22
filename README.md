# ScamShield

**Local, privacy-preserving, 100% offline protection against text scams and AI-cloned voices — built for everyday people (especially parents and grandparents).**

- **Live Offline App (Installable PWA with Both Trained Neural ONNX Models):** https://worms.io/scamshield/
- **Open Apache-2.0 Weights & Chrome Extension Release (`v0.3.0`):** https://github.com/MarcoWorms/scam-shield/releases/tag/v0.3.0
- **Open Model 1 in Colab (Multilingual Text Scam Detector):** https://colab.research.google.com/github/MarcoWorms/scam-shield/blob/main/training/notebooks/01_train_text_multilingual_g4.ipynb
- **Open Model 2 in Colab (VoiceGuard Telephony & WhatsApp AI-Voice Detector):** https://colab.research.google.com/github/MarcoWorms/scam-shield/blob/main/training/notebooks/02_train_audio_deepfake_g4.ipynb

Nothing ever leaves the user's phone or computer: zero accounts, zero API keys, zero analytics, and zero cloud servers (enforced by HTTP `Content-Security-Policy: connect-src 'self' blob:`).

---

## Verified Model Benchmarks (Trained on Colab A100)

### 1. Multilingual Text Scam & Manipulation Detector (`scamshield-mmBERT-small-int8` v2)
Fine-tuned from `jhu-clsp/mmBERT-small` on real & synthetic casual, zero-urgency, and typo-heavy multilingual money/data scams + hard benign negatives (`7,937` curated examples across EN/PT/ES/FR/DE/HI), temperature-calibrated (`T = 0.999`), and byte-safely pruned to 48k tokens:

| Metric | Result |
| --- | --- |
| INT8 ONNX Size | `58.68 MB` (streamed in 4 same-origin chunks & cached permanently in IndexedDB) |
| CPU Inference Latency (p50 / p95) | `10.0 ms` / `21.3 ms` |
| Validation F1 (Precision / Recall) | `0.9982` (`1.0000` / `0.9965`) |
| Validation Calibrated ECE / EER | `0.0023` / `0.38%` |
| 28-Case Casual/Typo/Zero-Urgency Stress Suite (Neural / Hybrid) | `95.5%` raw neural / `100%` hybrid |
| Hard-Benign False Positive Rate (real 2FA, family, already-paid) | `0.0%` |

### 2. VoiceGuardTiny Audio Deepfake Detector (`scamshield-voiceguard-tiny-int8`)
Distilled from `microsoft/wavlm-base-plus` on **5 strictly 50/50 per-dataset balanced corpora** (`11,466` samples across `deepfake-audio-detection`, `ASVspoof2019_LA`, `ASVspoof2021_LA`, `ASVspoof2021_DF`, `InTheWild`) under WhatsApp Opus + PSTN G.711 + speakerphone noise augmentations:

- **INT8 ONNX Size:** **`0.87 MB`** · **CPU Latency per 4s window:** `19.7 ms` (p50) · **Calibrated Temperature:** `T = 1.1474`

| Acoustic Channel (300 Balanced Eval Clips) | EER (lower is better) | Calibrated ECE | F1 |
| --- | --- | --- | --- |
| Clean 16 kHz Speech | `5.3%` | `0.027` | `0.947` |
| **WhatsApp Opus 16 kbps (Voice Notes)** | **`6.0%`** | **`0.025`** | **`0.940`** |
| **PSTN 8 kHz G.711 μ-law (Phone Calls)** | **`8.0%`** | `0.061` | **`0.918`** |
| Noisy Speakerphone + Room Reverb | `14.3%` | `0.069` | `0.830` |

Full model cards and limitations live in [training/model_cards](training/model_cards).

---

## How Everyday Users Install & Use It

### 1. Phone & Desktop App (Zero-Friction Offline PWA)
- Open https://worms.io/scamshield/ and tap **Install App** (or iPhone Safari → Share → **Add to Home Screen**).
- Works **100% offline in airplane mode** once the models cache locally in IndexedDB.
- **Android WhatsApp Share Integration:** Long-press a suspicious WhatsApp message or voice note → **Share → ScamShield**.
- **Senior-Friendly Accessibility:** 1-tap **Read Aloud** voice verdict (EN/PT/ES), **`Aa+` Large Text**, inline risky-phrase highlighting, local **Family Safe Word & Trusted Contact** reminder, and **Copy Safe Summary for Family** (auto-defangs clickable phishing links).

### 2. Chrome / Edge / Brave Extension (Manifest V3)
- Download `scamshield-extension.zip` from Releases (or run `npm run build:extension`), unzip, and load in `chrome://extensions` (**Developer Mode → Load unpacked**).
- Enforces `connect-src 'self'` CSP, protects **WhatsApp Web**, **Gmail**, and **Outlook Web** inline, and adds right-click **"Check with ScamShield (Offline)"** on any site.

---

## Local Development & Reproducibility

```bash
npm install
npm run models:download   # Fetches Apache-2.0 ONNX weights from GitHub Release v0.2.0
npm test                  # Deterministic 7-language, typosquatting, tokenizer & audio feature tests
npm run build             # Builds Offline PWA + Chrome/Edge Extension + store zip
npm run dev               # Runs local PWA at http://127.0.0.1:5173
npm run deploy:ghpages  # Builds with /scamshield/ base path and deploys to https://worms.io/scamshield/
```

Licensed under Apache-2.0.
