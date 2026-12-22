export const TACTIC_IDS = [
  "urgency",
  "authority_or_impersonation",
  "payment_or_transfer",
  "credential_or_otp",
  "suspicious_link",
  "secrecy_or_isolation",
  "too_good_to_be_true",
];

export const VERDICTS = {
  LIKELY_SCAM: "LIKELY_SCAM",
  CAUTION: "CAUTION",
  UNCERTAIN: "UNCERTAIN",
  SAFE_LOOKING: "SAFE_LOOKING",
};

export const ENGINE_MODES = {
  NEURAL_HYBRID: "neural-hybrid",
  GUARDRAILS_ONLY: "guardrails-only",
  AWAITING_AUDIO_MODEL: "awaiting-audio-model",
};

export const AUDIO_CONFIG = {
  sampleRate: 16000,
  windowSeconds: 4.0,
  hopSeconds: 2.0,
  windowSamples: 64000,
  hopSamples: 32000,
  nFft: 512,
  winLength: 400,
  hopLength: 160,
  nMels: 64,
  nLfcc: 64,
  fMin: 20,
  fMax: 7600,
  minVoicedRms: 0.008,
  minDurationSeconds: 1.5,
};

export const DEFAULT_CALIBRATION = {
  textTemperature: 1.0,
  audioTemperature: 1.0,
  scamHighThreshold: 0.72,
  scamCautionThreshold: 0.45,
  uncertainBand: [0.36, 0.56],
  audioHighThreshold: 0.72,
  audioCautionThreshold: 0.45,
  audioUncertainBand: [0.36, 0.56],
};

export function sigmoid(x) {
  if (x >= 0) {
    const z = Math.exp(-x);
    return 1 / (1 + z);
  }
  const z = Math.exp(x);
  return z / (1 + z);
}

export function calibrateLogit(logit, temperature = 1.0) {
  const safeTemp = Math.max(0.1, Number.isFinite(temperature) ? temperature : 1.0);
  return sigmoid(logit / safeTemp);
}

export function resolveTextVerdict(probability, { hasHardSignal = false, neuralActive = false, calibration = DEFAULT_CALIBRATION } = {}) {
  if (probability >= calibration.scamHighThreshold || (hasHardSignal && probability >= 0.62)) {
    return VERDICTS.LIKELY_SCAM;
  }
  if (probability >= calibration.scamCautionThreshold) {
    if (
      neuralActive &&
      !hasHardSignal &&
      probability >= calibration.uncertainBand[0] &&
      probability <= calibration.uncertainBand[1]
    ) {
      return VERDICTS.UNCERTAIN;
    }
    return VERDICTS.CAUTION;
  }
  if (
    neuralActive &&
    probability >= calibration.uncertainBand[0] &&
    probability <= calibration.uncertainBand[1]
  ) {
    return VERDICTS.UNCERTAIN;
  }
  return VERDICTS.SAFE_LOOKING;
}

export function resolveAudioVerdict(probability, { lowQuality = false, calibration = DEFAULT_CALIBRATION } = {}) {
  if (lowQuality && probability < calibration.audioHighThreshold) {
    return VERDICTS.UNCERTAIN;
  }
  if (probability >= calibration.audioHighThreshold) {
    return VERDICTS.LIKELY_SCAM;
  }
  if (
    probability >= calibration.audioUncertainBand[0] &&
    probability <= calibration.audioUncertainBand[1]
  ) {
    return VERDICTS.UNCERTAIN;
  }
  if (probability >= calibration.audioCautionThreshold) {
    return VERDICTS.CAUTION;
  }
  return VERDICTS.SAFE_LOOKING;
}
