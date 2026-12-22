import math
import numpy as np


def sigmoid(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, -40.0, 40.0)
    return 1.0 / (1.0 + np.exp(-x))


def fit_temperature(logits: np.ndarray, labels: np.ndarray, lr: float = 0.05, steps: int = 300) -> float:
    """Fits post-hoc scalar temperature T > 0 minimizing binary cross-entropy NLL."""
    logits = np.asarray(logits, dtype=np.float64).reshape(-1)
    labels = np.asarray(labels, dtype=np.float64).reshape(-1)
    log_t = 0.0

    for _ in range(steps):
        temp = math.exp(log_t)
        scaled = logits / temp
        probs = sigmoid(scaled)
        # d(NLL)/d(log_t) = mean((probs - labels) * (-logits / temp))
        grad = float(np.mean((probs - labels) * (-scaled)))
        log_t -= lr * grad
        log_t = max(-2.0, min(2.5, log_t))

    return round(float(math.exp(log_t)), 4)


def compute_ece(probs: np.ndarray, labels: np.ndarray, n_bins: int = 15) -> float:
    probs = np.asarray(probs, dtype=np.float64).reshape(-1)
    labels = np.asarray(labels, dtype=np.float64).reshape(-1)
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    total = max(1, len(probs))
    for i in range(n_bins):
        mask = (probs >= bins[i]) & (probs < bins[i + 1] if i < n_bins - 1 else probs <= bins[i + 1])
        if np.any(mask):
            acc = float(np.mean(labels[mask]))
            conf = float(np.mean(probs[mask]))
            ece += (np.sum(mask) / total) * abs(acc - conf)
    return round(float(ece), 5)


def compute_eer(scores: np.ndarray, labels: np.ndarray) -> float:
    scores = np.asarray(scores, dtype=np.float64).reshape(-1)
    labels = np.asarray(labels, dtype=np.int64).reshape(-1)
    order = np.argsort(-scores)
    sorted_labels = labels[order]
    pos = max(1, int(np.sum(sorted_labels == 1)))
    neg = max(1, int(np.sum(sorted_labels == 0)))
    tpr = np.cumsum(sorted_labels == 1) / pos
    fpr = np.cumsum(sorted_labels == 0) / neg
    fnr = 1.0 - tpr
    idx = int(np.argmin(np.abs(fnr - fpr)))
    return round(float((fnr[idx] + fpr[idx]) * 0.5), 5)


def evaluate_calibration(logits: np.ndarray, labels: np.ndarray) -> dict:
    logits = np.asarray(logits, dtype=np.float64).reshape(-1)
    labels = np.asarray(labels, dtype=np.int64).reshape(-1)
    raw_probs = sigmoid(logits)
    temp = fit_temperature(logits, labels)
    cal_probs = sigmoid(logits / temp)

    preds = (cal_probs >= 0.5).astype(np.int64)
    tp = int(np.sum((preds == 1) & (labels == 1)))
    fp = int(np.sum((preds == 1) & (labels == 0)))
    fn = int(np.sum((preds == 0) & (labels == 1)))
    precision = tp / max(1, tp + fp)
    recall = tp / max(1, tp + fn)
    f1 = 2 * precision * recall / max(1e-9, precision + recall)

    return {
        "temperature": temp,
        "raw_ece": compute_ece(raw_probs, labels),
        "calibrated_ece": compute_ece(cal_probs, labels),
        "eer": compute_eer(cal_probs, labels),
        "brier": round(float(np.mean((cal_probs - labels) ** 2)), 5),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
    }
