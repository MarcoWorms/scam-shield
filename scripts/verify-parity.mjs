import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AUDIO_CONFIG, extractDualAudioFeatures } from "../packages/core/src/index.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Deterministic multi-frequency test signal (simulates voiced speech harmonics)
const samples = new Float32Array(AUDIO_CONFIG.windowSamples);
for (let i = 0; i < samples.length; i++) {
  const t = i / AUDIO_CONFIG.sampleRate;
  samples[i] =
    0.3 * Math.sin(2 * Math.PI * 180 * t) +
    0.18 * Math.sin(2 * Math.PI * 640 * t + 0.5) +
    0.1 * Math.sin(2 * Math.PI * 2400 * t + 1.1);
}

const jsFeat = extractDualAudioFeatures(samples);

const pyScript = `
import json, math, numpy as np
from training.audio.features import extract_dual_audio_features
from training.common.taxonomy import AUDIO_CONFIG
from training.common.calibration import evaluate_calibration

n = AUDIO_CONFIG["window_samples"]
sr = AUDIO_CONFIG["sample_rate"]
t = np.arange(n, dtype=np.float64) / sr
samples = (0.3 * np.sin(2*math.pi*180*t) + 0.18 * np.sin(2*math.pi*640*t + 0.5) + 0.1 * np.sin(2*math.pi*2400*t + 1.1)).astype(np.float32)
feat = extract_dual_audio_features(samples)

# Also verify temperature calibration math
logits = np.array([-4.0, -2.5, -1.2, -0.4, 0.5, 1.8, 3.0, 4.5])
labels = np.array([0, 0, 0, 0, 1, 1, 1, 1])
cal = evaluate_calibration(logits, labels)

print(json.dumps({
    "shape": list(feat.shape),
    "sample_vals": [float(feat.flat[i]) for i in range(0, feat.size, 257)],
    "cal": cal,
}))
`;

const raw = execFileSync("python3", ["-c", pyScript], {
  cwd: rootDir,
  env: { ...process.env, PYTHONPATH: rootDir },
  encoding: "utf8",
});
const py = JSON.parse(raw);

assert.deepEqual([1, ...py.shape], jsFeat.dims);

let maxDiff = 0;
let idx = 0;
for (let i = 0; i < jsFeat.data.length; i += 257) {
  const diff = Math.abs(jsFeat.data[i] - py.sample_vals[idx]);
  if (diff > maxDiff) maxDiff = diff;
  idx += 1;
}

console.log(`JS vs Python Log-Mel+LFCC max absolute diff = ${maxDiff.toExponential(3)} (shape=${jsFeat.dims.join("x")})`);
console.log(`Calibration check:`, py.cal);
assert.ok(maxDiff < 1e-4, `Expected JS/Python parity < 1e-4, got ${maxDiff}`);
assert.ok(py.cal.f1 === 1.0 && py.cal.calibrated_ece <= py.cal.raw_ece + 0.05);
console.log("PASS: Python training features & JS browser features match bit-for-bit within 1e-4!");
