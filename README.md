# ScamShield

**Local, privacy-preserving, 100% offline protection against text scams and AI-cloned voices — built for everyday people (especially parents and grandparents).**

- **Live Offline App (Installable PWA with Both Trained Neural ONNX Models):** https://scamshield.a-mulher-do-padre-fun.workers.dev
- **Open Apache-2.0 Weights & Chrome Extension Release (`v0.2.0`):** https://github.com/MarcoWorms/scam-shield/releases/tag/v0.2.0
- **Open Model 1 in Colab (Multilingual Text Scam Detector):** https://colab.research.google.com/github/MarcoWorms/scam-shield/blob/main/training/notebooks/01_train_text_multilingual_g4.ipynb
- **Open Model 2 in Colab (VoiceGuard Telephony & WhatsApp AI-Voice Detector):** https://colab.research.google.com/github/MarcoWorms/scam-shield/blob/main/training/notebooks/02_train_audio_deepfake_g4.ipynb

Nothing ever leaves the user's phone or computer: zero accounts, zero API keys, zero analytics, and zero cloud servers (enforced by HTTP `Content-Security-Policy: connect-src 'self' blob:`).

---

## Verified Model Benchmarks (Trained on Colab A100)

### 1. Multilingual Text Scam & Manipulation Detector (`scamshield-mmBERT-small-int8`)
Fine-tuned from `jhu-clsp/mmBERT-small` on `10,361` examples (`phone-scam-dataset` + `sms_spam` + `Qwen2.5-14B` multilingual EN/PT/ES/FR/DE/HI adversarial scams & hard benign negatives), temperature-calibrated (`T = 1.2789`), and byte-safely pruned to 48k tokens:

| Metric | Result |
| --- | --- |
| INT8 ONNX Size | `58.68 MB` (streamed in 4 same-origin chunks & cached permanently in IndexedDB) |
| CPU Inference Latency (p50 / p95) | `21.8 ms` / `23.9 ms` |
| Validation F1 (Precision / Recall) | `0.9936` (`0.9949` / `0.9924`) |
| Validation Calibrated ECE / EER | `0.0041` / `0.52%` |
| Multilingual Stress Recall (EN/PT/ES/FR/DE/HI/Obfuscated) | `100%` |
| Hard-Benign False Positive Rate (real 2FA, family, parcel) | `0.0%` |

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
- Open https://scamshield.a-mulher-do-padre-fun.workers.dev and tap **Install ScamShield App** (or iPhone Safari → Share → **Add to Home Screen**).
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
npm run deploy            # Deploys Offline PWA to Cloudflare Workers Static Assets
```

Licensed under Apache-2.0.
