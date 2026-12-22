# ScamShield

**Local, privacy-preserving, 100% offline protection against text scams and AI-cloned voices — built for everyday people (especially parents and grandparents).**

- **Live Offline App (Installable PWA):** https://scamshield.a-mulher-do-padre-fun.workers.dev
- **Open Model 1 in Colab G4 (Multilingual Text Scam Detector):** https://colab.research.google.com/github/MarcoWorms/scam-shield/blob/main/training/notebooks/01_train_text_multilingual_g4.ipynb
- **Open Model 2 in Colab G4 (VoiceGuard Audio Deepfake Detector):** https://colab.research.google.com/github/MarcoWorms/scam-shield/blob/main/training/notebooks/02_train_audio_deepfake_g4.ipynb

Nothing ever leaves the user's phone or computer: zero accounts, zero API keys, zero analytics, and zero cloud servers (enforced by `connect-src 'self'`).

---

## How Everyday Users Install & Use It

### 1. Phone & Desktop App (Zero-Friction Offline PWA)
- Open the hosted ScamShield URL (or run locally with `npm run dev`) and tap **Install ScamShield App** (or iPhone Safari → Share → **Add to Home Screen**).
- Works **100% offline in airplane mode** once cached.
- **Android WhatsApp Share Integration:** Installing the PWA registers a native Android `share_target`, so users can long-press a suspicious WhatsApp message or voice note → **Share → ScamShield**.
- **Voice Notes & Speakerphone Calls:** Drop any `.ogg`/`.opus` (WhatsApp), `.m4a` (iMessage), `.mp3`, or `.wav` file, or tap **Listen to Speakerphone (8s)** during a suspicious phone call.
- **Safe Family Sharing:** One-tap **Copy Safe Summary for Family** automatically disables clickable phishing links before copying.

### 2. Chrome / Edge / Brave Extension (Manifest V3)
- Run `npm run build:extension` to produce `apps/extension/dist/` (and `apps/extension/scamshield-extension.zip` for Chrome Web Store publishing).
- Load `apps/extension/dist/` in `chrome://extensions` (enable Developer Mode → **Load unpacked**).
- Enforces `connect-src 'self'` CSP so user messages can never be sent over the network.
- Automatically displays a gentle local warning pill on suspicious messages inside **WhatsApp Web**, **Gmail**, and **Outlook Web**, plus right-click **"Check with ScamShield (Offline)"** on any selected text on any website.

---

## Architecture

```text
scam-shield/
├── packages/core/         # Shared offline inference, multilingual guardrails, byte-fallback tokenizer,
│                          # exact-parity pure-JS Log-Mel + LFCC audio extractor, EN/PT/ES UI strings
├── apps/web/              # Installable Offline PWA (React + Vite + Web Share Target + Service Worker)
├── apps/extension/        # Chrome/Edge MV3 Extension (Offscreen ONNX Worker + WhatsApp Web/Gmail guard)
├── training/              # Google Colab G4 (RTX PRO 6000 96 GB) training, calibration & ONNX export
│   ├── common/            # Shared 7-tactic taxonomy + temperature scaling / ECE / EER calibration
│   ├── text/              # mmBERT-small multi-task trainer + G4 synthetic generator + byte-safe vocab pruning
│   ├── audio/             # WavLM teacher -> VoiceGuardTiny (~1.3 MB INT8 ONNX) with WhatsApp/PSTN augmentations
│   └── notebooks/         # Ready-to-run Colab G4 notebooks
└── scripts/               # Icon generator + 1-command ONNX model installer
```

---

## Training the Two AI Models on Google Colab G4 (96 GB VRAM)

1. Open `training/notebooks/01_train_text_multilingual_g4.ipynb` in Google Colab with **G4 GPU** selected.
   - Fine-tunes `jhu-clsp/mmBERT-small` on open multilingual scam/smishing/call-transcript corpora + optional G4 synthetic EN/PT/ES/FR/HI adversarial scams & hard benign negatives.
   - Applies post-hoc **temperature calibration** so ambiguous messages honestly report *"Not Certain — Ask Someone You Trust"*.
   - Performs **byte-safe vocabulary pruning** (preserving all 256 byte tokens) and exports `text_scam_int8.onnx` + `text_tokenizer.json`.
2. Open `training/notebooks/02_train_audio_deepfake_g4.ipynb` in Google Colab with **G4 GPU** selected.
   - Fine-tunes `microsoft/wavlm-base-plus` on `mueller91/In-The-Wild` + `mueller91/MLAAD` with **WhatsApp Opus + PSTN G.711 + speakerphone noise augmentations**.
   - Distills into `VoiceGuardTiny` (~1.3 MB INT8 ONNX, ~35 ms per 4s window in WebAssembly) and exports `voiceguard_int8.onnx`.
3. Install exported models into both the PWA and Chrome Extension in one command:

```bash
npm run models:install -- /path/to/exported_models
npm run build
```

*(You can also test exported `.onnx` files immediately without rebuilding by dragging them into the **Install & Privacy** tab of the PWA.)*

---

## Local Development & Verification

```bash
npm install
npm test            # Deterministic multilingual, obfuscation, tokenizer & audio feature tests
npm run build       # Generates icons, builds Offline PWA + Chrome/Edge Extension + store zip
npm run dev         # Starts local Offline PWA at http://127.0.0.1:5173
npm run deploy      # Builds and deploys the Offline PWA to Cloudflare Workers Static Assets
```

Licensed under Apache-2.0.
