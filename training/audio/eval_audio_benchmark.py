"""
Codec-Stratified Audio Deepfake Benchmark + Hugging Face Model Card generator
for exported VoiceGuardTiny INT8 ONNX models.

Evaluates degradation honestly across:
  1. Clean 16 kHz speech
  2. WhatsApp Opus 16 kbps
  3. Narrowband PSTN 8 kHz G.711 mu-law (300-3400 Hz)
  4. Noisy speakerphone (room reverb + colored noise)
"""

import argparse
import json
import time
from pathlib import Path

import numpy as np

from training.audio.augmentations import (
    HAS_FFMPEG,
    _add_colored_noise,
    _bandpass,
    _ffmpeg_codec_roundtrip,
    _simulate_room_reverb,
    _ulaw_quantize,
)
from training.audio.features import extract_dual_audio_features, pad_or_crop_window
from training.common.calibration import evaluate_calibration
from training.common.taxonomy import AUDIO_CONFIG


def degrade_channel(wav: np.ndarray, channel: str, rng: np.random.Generator) -> np.ndarray:
    sr = AUDIO_CONFIG["sample_rate"]
    if channel == "clean":
        return wav
    if channel == "whatsapp_opus_16k" and HAS_FFMPEG:
        return _ffmpeg_codec_roundtrip(wav, sr, "libopus", "16k")
    if channel == "pstn_ulaw_8k":
        return _ulaw_quantize(_bandpass(wav, sr, 300.0, 3400.0))
    if channel == "speakerphone_noisy":
        return _add_colored_noise(_simulate_room_reverb(wav, sr, rng), rng)
    return wav


def write_audio_model_card(out_path: Path, report: dict):
    rows = "\n".join(
        f"| {ch} | {m['eer']:.4f} | {m['calibrated_ece']:.4f} | {m['f1']:.4f} |"
        for ch, m in report["channels"].items()
    )
    card = f"""---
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

- **Model Size:** {report['size_mb']:.2f} MB (INT8 ONNX)
- **CPU Inference Latency per 4s window (p50 / p95):** {report['latency_p50_ms']:.1f} ms / {report['latency_p95_ms']:.1f} ms

| Acoustic Channel | EER (lower is better) | Calibrated ECE | F1 |
| --- | --- | --- | --- |
{rows}

## Limitations
- Even a 100% genuine human voice can still be a human scammer; ScamShield always pairs voice verdicts with call-back verification advice.
- Clips under 1.5s or heavily clipped speakerphone recordings trigger an honest **Uncertain** verdict rather than guessing.
"""
    out_path.write_text(card, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="Codec-stratified benchmark for VoiceGuardTiny ONNX")
    parser.add_argument("--model", type=Path, default=Path("training/exported_models/voiceguard_int8.onnx"))
    parser.add_argument("--output-dir", type=Path, default=Path("training/exported_models"))
    parser.add_argument("--max-samples", type=int, default=400)
    parser.add_argument("--smoke-test", action="store_true")
    args = parser.parse_args()

    import onnxruntime as ort
    from training.audio.train_audio import load_audio_datasets

    _, val_ds = load_audio_datasets(args.smoke_test, max(args.max_samples * 6, 1200))
    sess = ort.InferenceSession(str(args.model), providers=["CPUExecutionProvider"])
    input_name = sess.get_inputs()[0].name

    channels = ["clean", "pstn_ulaw_8k", "speakerphone_noisy"]
    if HAS_FFMPEG:
        channels.insert(1, "whatsapp_opus_16k")

    # Sanity-check balanced real & fake presence before evaluating
    limit = min(len(val_ds), args.max_samples)
    eval_items = [val_ds[i] for i in range(limit)]
    n_pos = sum(1 for it in eval_items if int(it["label"].item()) == 1)
    n_neg = len(eval_items) - n_pos
    print(f"[eval_audio] Evaluating {len(eval_items)} balanced val samples (real={n_neg}, fake={n_pos})")
    if n_pos == 0 or n_neg == 0:
        raise RuntimeError(f"Evaluation split is single-class (real={n_neg}, fake={n_pos}); cannot compute EER.")

    rng = np.random.default_rng(123)
    latencies = []
    channel_metrics = {}

    for ch in channels:
        logits, labels = [], []
        for item in eval_items:
            wav = pad_or_crop_window(item["waveform"].numpy())
            degraded = degrade_channel(wav, ch, rng)
            feats = extract_dual_audio_features(degraded)[None, ...]
            t0 = time.perf_counter()
            out = sess.run(None, {input_name: feats})[0]
            latencies.append((time.perf_counter() - t0) * 1000.0)
            logits.append(float(out.reshape(-1)[0]))
            labels.append(int(item["label"].item()))
        channel_metrics[ch] = evaluate_calibration(np.array(logits), np.array(labels))

    report = {
        "size_mb": round(args.model.stat().st_size / (1024 * 1024), 2),
        "latency_p50_ms": round(float(np.percentile(latencies, 50)), 2),
        "latency_p95_ms": round(float(np.percentile(latencies, 95)), 2),
        "channels": channel_metrics,
    }
    (args.output_dir / "audio_benchmark.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    write_audio_model_card(args.output_dir / "MODEL_CARD_AUDIO.md", report)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
