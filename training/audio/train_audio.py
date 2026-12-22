"""
Two-stage Colab G4 (96 GB VRAM) training pipeline for ScamShield VoiceGuard:
  Stage 1 (optional --train-teacher): Fine-tunes WavLM/XLS-R teacher on MLAAD + In-The-Wild
          with WhatsApp/PSTN telephony codec augmentations.
  Stage 2: Trains & distills VoiceGuardTiny (~1.3 MB INT8 ONNX) using BCE + teacher KD
          and calibrates temperature T on held-out in-the-wild speech.
"""

import argparse
import json
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader, Dataset

from training.audio.augmentations import apply_telephony_augmentation
from training.audio.features import extract_dual_audio_features, pad_or_crop_window
from training.audio.model import VoiceGuardTiny, WavLMDeepfakeTeacher
from training.common.calibration import evaluate_calibration
from training.common.taxonomy import AUDIO_CONFIG


class SyntheticSmokeAudioDataset(Dataset):
    """Fast deterministic synthetic dataset solely for verifying the G4 pipeline end-to-end."""

    def __init__(self, size: int = 256, seed: int = 42, augment: bool = True):
        self.size = size
        self.seed = seed
        self.augment = augment

    def __len__(self):
        return self.size

    def __getitem__(self, idx):
        rng = np.random.default_rng(self.seed + idx)
        sr = AUDIO_CONFIG["sample_rate"]
        t = np.arange(AUDIO_CONFIG["window_samples"], dtype=np.float32) / sr
        is_spoof = idx % 2
        f0 = rng.uniform(110.0, 240.0)
        if is_spoof:
            # Over-regular harmonic structure simulating vocoder buzz
            wav = 0.25 * np.sin(2 * np.pi * f0 * t) + 0.12 * np.sin(2 * np.pi * f0 * 3 * t)
        else:
            # Natural jittered formant modulation
            jitter = 1.0 + 0.04 * np.sin(2 * np.pi * 5.0 * t)
            wav = 0.22 * np.sin(2 * np.pi * f0 * jitter * t) + rng.normal(0, 0.03, size=len(t))
        wav = wav.astype(np.float32)
        if self.augment:
            wav = apply_telephony_augmentation(wav, sr=sr, rng=rng, use_ffmpeg_codecs=False)
        feats = extract_dual_audio_features(wav)
        return {
            "waveform": torch.from_numpy(wav),
            "features": torch.from_numpy(feats),
            "label": torch.tensor(float(is_spoof), dtype=torch.float32),
        }


class HFAudioSpoofDataset(Dataset):
    """Loads MLAAD / In-The-Wild or local manifest JSONL with telephony torture augmentations."""

    def __init__(self, hf_items: list[dict], augment: bool = True, seed: int = 42):
        self.items = hf_items
        self.augment = augment
        self.seed = seed

    def __len__(self):
        return len(self.items)

    def __getitem__(self, idx):
        rng = np.random.default_rng(self.seed + idx)
        item = self.items[idx]
        audio = item["audio"]
        wav = np.asarray(audio["array"], dtype=np.float32)
        sr = int(audio["sampling_rate"])
        if wav.ndim > 1:
            wav = wav.mean(axis=-1)
        if sr != AUDIO_CONFIG["sample_rate"]:
            # Linear resample to 16 kHz
            ratio = sr / AUDIO_CONFIG["sample_rate"]
            out_len = max(1, int(len(wav) / ratio))
            xp = np.linspace(0, len(wav) - 1, out_len)
            wav = np.interp(xp, np.arange(len(wav)), wav).astype(np.float32)

        wav = pad_or_crop_window(wav, rng=rng if self.augment else None)
        if self.augment:
            wav = apply_telephony_augmentation(wav, sr=AUDIO_CONFIG["sample_rate"], rng=rng)
        feats = extract_dual_audio_features(wav)
        return {
            "waveform": torch.from_numpy(wav),
            "features": torch.from_numpy(feats),
            "label": torch.tensor(float(item["label"]), dtype=torch.float32),
        }


def load_audio_datasets(smoke_test: bool, max_samples: int):
    if smoke_test:
        return (
            SyntheticSmokeAudioDataset(size=192, seed=100, augment=True),
            SyntheticSmokeAudioDataset(size=64, seed=999, augment=False),
        )

    from datasets import Audio, load_dataset

    items = []

    def append_from_hf(repo_id: str, limit: int, streaming: bool = False):
        try:
            ds = load_dataset(repo_id, split="train", streaming=streaming)
            if "audio" in (ds.column_names or []):
                ds = ds.cast_column("audio", Audio(sampling_rate=16000))
            added = 0
            for row in ds:
                audio = row.get("audio")
                arr, sr = None, 16000
                if isinstance(audio, dict) and "array" in audio:
                    arr = np.asarray(audio["array"], dtype=np.float32)
                    sr = int(audio.get("sampling_rate", 16000))
                elif hasattr(audio, "get_all_samples"):
                    samples_obj = audio.get_all_samples()
                    arr = samples_obj.data.cpu().numpy().astype(np.float32)
                    sr = int(samples_obj.sample_rate)
                if arr is None or arr.size < 4000:
                    continue
                if arr.ndim > 1:
                    arr = arr.mean(axis=0 if arr.shape[0] <= 4 else -1)
                # Cap stored waveform at 10s to keep RAM compact and fast
                max_len = sr * 10
                if len(arr) > max_len:
                    arr = arr[:max_len]
                lbl_val = row.get("label", row.get("is_spoof", row.get("spoof", row.get("target"))))
                lbl_raw = str(lbl_val).strip().lower()
                if any(k in lbl_raw for k in ["spoof", "fake", "ai", "synth", "tts", "clone", "deepfake", "true"]):
                    label = 1
                elif any(k in lbl_raw for k in ["bona", "real", "human", "genuine", "auth", "false"]):
                    label = 0
                elif lbl_raw in ("1", "0"):
                    label = int(lbl_raw)
                else:
                    label = 1 if "mlaad" in repo_id.lower() else 0
                items.append({"audio": {"array": arr, "sampling_rate": sr}, "label": label})
                added += 1
                if added >= limit:
                    break
            print(f"[train_audio] Loaded {added} samples from {repo_id}")
        except Exception as exc:
            print(f"[train_audio] Skipping {repo_id}: {exc}")

    # Ungated high-value real + modern 2026 AI voice cloning sources first
    append_from_hf("mueller91/In-The-Wild", limit=max_samples // 2, streaming=True)
    append_from_hf("garystafford/deepfake-audio-detection", limit=max_samples // 2, streaming=True)
    append_from_hf("mueller91/human-perception-audio-deepfake-2026", limit=max_samples // 3, streaming=True)
    append_from_hf("mueller91/MLAAD", limit=max_samples // 3, streaming=True)

    if len(items) < 20:
        raise RuntimeError(
            "No real audio datasets were loaded. Check network/HF access or pass --smoke-test first."
        )

    rng = np.random.default_rng(42)
    perm = rng.permutation(len(items))
    n_val = max(16, int(len(items) * 0.15))
    val_items = [items[i] for i in perm[:n_val]]
    train_items = [items[i] for i in perm[n_val:]]
    return HFAudioSpoofDataset(train_items, augment=True), HFAudioSpoofDataset(val_items, augment=False)


def evaluate_student(model, loader, device):
    model.eval()
    logits_all, labels_all = [], []
    with torch.no_grad():
        for batch in loader:
            feats = batch["features"].to(device)
            logits = model(feats)
            logits_all.append(logits.float().cpu().numpy())
            labels_all.append(batch["label"].numpy())
    return evaluate_calibration(np.concatenate(logits_all), np.concatenate(labels_all))


def main():
    parser = argparse.ArgumentParser(description="Train & distill VoiceGuardTiny on Colab G4")
    parser.add_argument("--output-dir", type=Path, default=Path("training/checkpoints/audio"))
    parser.add_argument("--teacher-backbone", default="microsoft/wavlm-base-plus")
    parser.add_argument("--train-teacher", action="store_true", help="Train WavLM teacher first for distillation")
    parser.add_argument("--epochs", type=int, default=12)
    parser.add_argument("--teacher-epochs", type=int, default=4)
    parser.add_argument("--batch-size", type=int, default=64)
    parser.add_argument("--lr", type=float, default=1e-3)
    parser.add_argument("--max-samples", type=int, default=12000)
    parser.add_argument("--smoke-test", action="store_true")
    parser.add_argument("--resume", action="store_true", help="Resume student from voiceguard_latest.pt if present")
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    use_bf16 = device.type == "cuda" and torch.cuda.is_bf16_supported()
    print(f"VoiceGuard training on {device} (bf16={use_bf16}, smoke_test={args.smoke_test})")

    train_ds, val_ds = load_audio_datasets(args.smoke_test, args.max_samples)
    train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True, num_workers=2, pin_memory=True)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=2)

    args.output_dir.mkdir(parents=True, exist_ok=True)
    teacher = None

    if args.train_teacher and not args.smoke_test:
        print(f"Stage 1: Fine-tuning teacher {args.teacher_backbone}...")
        teacher = WavLMDeepfakeTeacher(args.teacher_backbone).to(device)
        t_opt = torch.optim.AdamW(teacher.parameters(), lr=2e-5, weight_decay=0.01)
        bce = nn.BCEWithLogitsLoss()
        for ep in range(1, args.teacher_epochs + 1):
            teacher.train()
            for batch in train_loader:
                t_opt.zero_grad(set_to_none=True)
                wavs = batch["waveform"].to(device)
                labels = batch["label"].to(device)
                with torch.autocast(device_type=device.type, dtype=torch.bfloat16, enabled=use_bf16):
                    loss = bce(teacher(wavs), labels)
                loss.backward()
                t_opt.step()
            print(f"Teacher epoch {ep}/{args.teacher_epochs} done")
        teacher.eval()
        for p in teacher.parameters():
            p.requires_grad_(False)
        torch.save(teacher.state_dict(), args.output_dir / "teacher.pt")

    print("Stage 2: Training compact browser-native VoiceGuardTiny student...")
    student = VoiceGuardTiny(width=48).to(device)
    optimizer = torch.optim.AdamW(student.parameters(), lr=args.lr, weight_decay=1e-2)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=max(1, args.epochs))

    if hasattr(train_ds, "items"):
        n_pos = sum(1 for it in train_ds.items if int(it["label"]) == 1)
        n_neg = max(1, len(train_ds.items) - n_pos)
        pos_weight = torch.tensor([min(4.0, max(0.25, n_neg / max(1, n_pos)))], device=device)
    else:
        pos_weight = torch.tensor([1.0], device=device)
    bce = nn.BCEWithLogitsLoss(pos_weight=pos_weight)

    start_epoch = 1
    best_eer = 1.0
    latest_path = args.output_dir / "voiceguard_latest.pt"
    if args.resume and latest_path.exists():
        saved = torch.load(latest_path, map_location=device, weights_only=False)
        student.load_state_dict(saved["state_dict"])
        optimizer.load_state_dict(saved["optimizer"])
        start_epoch = int(saved.get("epoch", 0)) + 1
        best_eer = float(saved.get("best_eer", 1.0))
        print(f"Resumed VoiceGuardTiny from {latest_path} at epoch {start_epoch} (best EER={best_eer:.4f})")

    for ep in range(start_epoch, args.epochs + 1):
        student.train()
        total_loss = 0.0
        for batch in train_loader:
            optimizer.zero_grad(set_to_none=True)
            feats = batch["features"].to(device)
            labels = batch["label"].to(device)

            with torch.autocast(device_type=device.type, dtype=torch.bfloat16, enabled=use_bf16):
                student_logits = student(feats)
                loss = bce(student_logits, labels)
                if teacher is not None:
                    with torch.no_grad():
                        teacher_logits = teacher(batch["waveform"].to(device))
                    kd_t = 2.0
                    kd_loss = F.binary_cross_entropy_with_logits(
                        student_logits / kd_t,
                        torch.sigmoid(teacher_logits / kd_t),
                    ) * (kd_t ** 2)
                    loss = 0.5 * loss + 0.5 * kd_loss

            loss.backward()
            torch.nn.utils.clip_grad_norm_(student.parameters(), 1.0)
            optimizer.step()
            total_loss += float(loss.item())

        scheduler.step()
        metrics = evaluate_student(student, val_loader, device)
        print(f"Student epoch {ep}/{args.epochs} | loss={total_loss / max(1, len(train_loader)):.4f} | val={metrics}")

        if metrics["eer"] <= best_eer:
            best_eer = metrics["eer"]
            torch.save(
                {
                    "width": 48,
                    "state_dict": student.state_dict(),
                    "calibration": metrics,
                    "audio_config": AUDIO_CONFIG,
                },
                args.output_dir / "voiceguard_best.pt",
            )
            (args.output_dir / "val_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
            print(f"Saved new best VoiceGuardTiny (EER={best_eer:.4f}, T={metrics['temperature']})")

        torch.save(
            {
                "epoch": ep,
                "best_eer": best_eer,
                "state_dict": student.state_dict(),
                "optimizer": optimizer.state_dict(),
            },
            latest_path,
        )


if __name__ == "__main__":
    main()
