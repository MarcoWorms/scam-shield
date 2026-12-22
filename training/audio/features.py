"""
Exact parity NumPy feature extractor mirroring packages/core/src/audio/features.js.
Produces shape (2, 64, 401) float32 tensors:
  - Channel 0: Standardized Log-Mel spectrogram (64 bands)
  - Channel 1: Standardized Linear-Frequency Cepstral Coefficients (64 LFCC bands)
"""

import math
import numpy as np

from training.common.taxonomy import AUDIO_CONFIG


def _hz_to_mel(hz: float) -> float:
    return 2595.0 * math.log10(1.0 + hz / 700.0)


def _mel_to_hz(mel: float) -> float:
    return 700.0 * (10.0 ** (mel / 2595.0) - 1.0)


def _create_hann_window(win_length: int) -> np.ndarray:
    idx = np.arange(win_length, dtype=np.float64)
    return (0.5 - 0.5 * np.cos((2.0 * math.pi * idx) / win_length)).astype(np.float32)


def _build_triangular_filterbank(
    n_filters: int,
    n_fft: int,
    sample_rate: int,
    f_min: float,
    f_max: float,
    linear: bool = False,
) -> np.ndarray:
    n_bins = n_fft // 2 + 1
    if linear:
        edges = np.linspace(f_min, f_max, n_filters + 2, dtype=np.float64)
    else:
        edges = np.array(
            [_mel_to_hz(m) for m in np.linspace(_hz_to_mel(f_min), _hz_to_mel(f_max), n_filters + 2)],
            dtype=np.float64,
        )
    bin_freqs = (np.arange(n_bins, dtype=np.float64) * sample_rate) / n_fft
    bank = np.zeros((n_filters, n_bins), dtype=np.float32)
    for m in range(n_filters):
        left, center, right = edges[m], edges[m + 1], edges[m + 2]
        if center > left:
            mask = (bin_freqs > left) & (bin_freqs <= center)
            bank[m, mask] = ((bin_freqs[mask] - left) / (center - left)).astype(np.float32)
        if right > center:
            mask = (bin_freqs > center) & (bin_freqs < right)
            bank[m, mask] = ((right - bin_freqs[mask]) / (right - center)).astype(np.float32)
    return bank


def _build_dct_matrix(n_coeffs: int, n_filters: int) -> np.ndarray:
    mat = np.zeros((n_coeffs, n_filters), dtype=np.float32)
    scale0 = math.sqrt(1.0 / n_filters)
    scale_k = math.sqrt(2.0 / n_filters)
    n = np.arange(n_filters, dtype=np.float64)
    for k in range(n_coeffs):
        scale = scale0 if k == 0 else scale_k
        mat[k] = (scale * np.cos((math.pi * (n + 0.5) * k) / n_filters)).astype(np.float32)
    return mat


_TABLES = None


def _get_tables():
    global _TABLES
    if _TABLES is None:
        cfg = AUDIO_CONFIG
        _TABLES = {
            "hann": _create_hann_window(cfg["win_length"]),
            "mel_bank": _build_triangular_filterbank(
                cfg["n_mels"], cfg["n_fft"], cfg["sample_rate"], cfg["f_min"], cfg["f_max"], linear=False
            ),
            "lin_bank": _build_triangular_filterbank(
                cfg["n_lfcc"], cfg["n_fft"], cfg["sample_rate"], cfg["f_min"], cfg["f_max"], linear=True
            ),
            "dct": _build_dct_matrix(cfg["n_lfcc"], cfg["n_lfcc"]),
        }
    return _TABLES


def pad_or_crop_window(samples: np.ndarray, rng: np.random.Generator | None = None) -> np.ndarray:
    target = AUDIO_CONFIG["window_samples"]
    samples = np.asarray(samples, dtype=np.float32).reshape(-1)
    if len(samples) == target:
        return samples
    if len(samples) > target:
        start = int(rng.integers(0, len(samples) - target + 1)) if rng is not None else 0
        return samples[start : start + target]
    out = np.zeros(target, dtype=np.float32)
    out[: len(samples)] = samples
    return out


def extract_dual_audio_features(samples_64k: np.ndarray) -> np.ndarray:
    """Returns float32 array of shape (2, 64, 401) matching JS extractDualAudioFeatures."""
    cfg = AUDIO_CONFIG
    tables = _get_tables()

    padded = pad_or_crop_window(samples_64k)
    n_fft = cfg["n_fft"]
    win_len = cfg["win_length"]
    hop_len = cfg["hop_length"]
    pad_side = n_fft // 2

    signal = np.pad(padded, (pad_side, pad_side), mode="constant")
    n_frames = (len(signal) - n_fft) // hop_len + 1
    win_offset = (n_fft - win_len) // 2

    # Frame matrix: (n_frames, n_fft)
    frames = np.zeros((n_frames, n_fft), dtype=np.float32)
    hann = tables["hann"]
    for i in range(n_frames):
        start = i * hop_len + win_offset
        frames[i, win_offset : win_offset + win_len] = signal[start : start + win_len] * hann

    spec = np.fft.rfft(frames, n=n_fft, axis=1)
    power = (spec.real ** 2 + spec.imag ** 2).astype(np.float32)  # (n_frames, n_bins)

    log_mel = np.log(tables["mel_bank"] @ power.T + 1e-6).astype(np.float32)  # (64, 401)
    lin_log = np.log(tables["lin_bank"] @ power.T + 1e-6).astype(np.float32)  # (64, 401)
    lfcc = (tables["dct"] @ lin_log).astype(np.float32)  # (64, 401)

    log_mel = (log_mel - log_mel.mean()) / (log_mel.std() + 1e-5)
    lfcc = (lfcc - lfcc.mean()) / (lfcc.std() + 1e-5)

    return np.stack([log_mel, lfcc], axis=0).astype(np.float32)
