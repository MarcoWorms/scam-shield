TACTIC_IDS = [
    "urgency",
    "authority_or_impersonation",
    "payment_or_transfer",
    "credential_or_otp",
    "suspicious_link",
    "secrecy_or_isolation",
    "too_good_to_be_true",
]

AUDIO_CONFIG = {
    "sample_rate": 16000,
    "window_seconds": 4.0,
    "hop_seconds": 2.0,
    "window_samples": 64000,
    "hop_samples": 32000,
    "n_fft": 512,
    "win_length": 400,
    "hop_length": 160,
    "n_mels": 64,
    "n_lfcc": 64,
    "f_min": 20.0,
    "f_max": 7600.0,
}
