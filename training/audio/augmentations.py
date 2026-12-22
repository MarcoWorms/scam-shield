"""
Real-world telephony and WhatsApp voice-note torture augmentations.

Simulates the codecs, narrowband PSTN filters, speakerphone reverberation,
and background noise that break naive studio-trained deepfake detectors.
"""

import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy.signal import butter, lfilter

HAS_FFMPEG = shutil.which("ffmpeg") is not None


def _bandpass(samples: np.ndarray, sr: int, low_hz: float, high_hz: float) -> np.ndarray:
    nyq = 0.5 * sr
    b, a = butter(4, [low_hz / nyq, min(0.98, high_hz / nyq)], btype="band")
    return lfilter(b, a, samples).astype(np.float32)


def _ulaw_quantize(samples: np.ndarray, mu: float = 255.0) -> np.ndarray:
    x = np.clip(samples, -1.0, 1.0)
    comp = np.sign(x) * np.log1p(mu * np.abs(x)) / np.log1p(mu)
    q = np.round((comp + 1.0) * 127.5) / 127.5 - 1.0
    expanded = np.sign(q) * (1.0 / mu) * ((1.0 + mu) ** np.abs(q) - 1.0)
    return expanded.astype(np.float32)


def _ffmpeg_codec_roundtrip(samples: np.ndarray, sr: int, codec: str, bitrate: str) -> np.ndarray:
    if not HAS_FFMPEG:
        return samples
    pcm = (np.clip(samples, -1.0, 1.0) * 32767.0).astype(np.int16)
    with tempfile.TemporaryDirectory() as td:
        in_raw = Path(td) / "in.raw"
        mid = Path(td) / ("mid.ogg" if codec == "libopus" else "mid.mp3")
        out_raw = Path(td) / "out.raw"
        in_raw.write_bytes(pcm.tobytes())
        enc_cmd = [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", str(in_raw),
            "-c:a", codec, "-b:a", bitrate, str(mid),
        ]
        dec_cmd = [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(mid),
            "-f", "s16le", "-ar", str(sr), "-ac", "1", str(out_raw),
        ]
        try:
            subprocess.run(enc_cmd, check=True, timeout=5)
            subprocess.run(dec_cmd, check=True, timeout=5)
            decoded = np.frombuffer(out_raw.read_bytes(), dtype=np.int16).astype(np.float32) / 32768.0
            if len(decoded) >= len(samples):
                return decoded[: len(samples)]
            out = np.zeros_like(samples)
            out[: len(decoded)] = decoded
            return out
        except Exception:
            return samples


def _simulate_room_reverb(samples: np.ndarray, sr: int, rng: np.random.Generator) -> np.ndarray:
    ir_len = int(sr * rng.uniform(0.06, 0.18))
    decay = np.exp(-np.linspace(0.0, rng.uniform(4.0, 8.0), ir_len))
    ir = rng.normal(0.0, 1.0, size=ir_len) * decay
    ir[0] = 1.0
    ir = ir / (np.linalg.norm(ir) + 1e-6)
    wet = np.convolve(samples, ir, mode="full")[: len(samples)]
    mix = rng.uniform(0.15, 0.45)
    return ((1.0 - mix) * samples + mix * wet).astype(np.float32)


def _add_colored_noise(samples: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    snr_db = rng.uniform(6.0, 24.0)
    white = rng.normal(0.0, 1.0, size=len(samples)).astype(np.float32)
    # Approximate pink/ambient noise via simple 1-pole filter
    noise = lfilter([0.2], [1.0, -0.8], white).astype(np.float32)
    sig_pow = float(np.mean(samples ** 2)) + 1e-8
    noise_pow = float(np.mean(noise ** 2)) + 1e-8
    scale = np.sqrt(sig_pow / (noise_pow * (10.0 ** (snr_db / 10.0))))
    return (samples + noise * scale).astype(np.float32)


def apply_telephony_augmentation(
    samples: np.ndarray,
    sr: int = 16000,
    rng: np.random.Generator | None = None,
    use_ffmpeg_codecs: bool = True,
) -> np.ndarray:
    rng = rng or np.random.default_rng()
    x = np.asarray(samples, dtype=np.float32).copy()

    # 1. Telephony / messaging channel distortion (70% probability)
    p = rng.random()
    if p < 0.25:
        # PSTN narrowband 300-3400 Hz + G.711 mu-law
        x = _bandpass(x, sr, 300.0, 3400.0)
        x = _ulaw_quantize(x)
    elif p < 0.50 and use_ffmpeg_codecs and HAS_FFMPEG:
        # WhatsApp / Telegram Opus voice note compression
        bitrate = str(rng.choice(["12k", "16k", "24k"]))
        x = _ffmpeg_codec_roundtrip(x, sr, "libopus", bitrate)
    elif p < 0.65 and use_ffmpeg_codecs and HAS_FFMPEG:
        # Social media / voicemail MP3 re-encoding
        bitrate = str(rng.choice(["24k", "32k", "48k"]))
        x = _ffmpeg_codec_roundtrip(x, sr, "libmp3lame", bitrate)
    elif p < 0.72:
        # Mild handset bandpass
        x = _bandpass(x, sr, 180.0, 4200.0)

    # 2. Speakerphone room reverb (35% probability)
    if rng.random() < 0.35:
        x = _simulate_room_reverb(x, sr, rng)

    # 3. Environmental noise (45% probability)
    if rng.random() < 0.45:
        x = _add_colored_noise(x, rng)

    # 4. Random gain and soft mic clipping
    gain = float(rng.uniform(0.55, 1.35))
    x = np.tanh(x * gain * 1.15) / 1.15
    return np.clip(x, -1.0, 1.0).astype(np.float32)
