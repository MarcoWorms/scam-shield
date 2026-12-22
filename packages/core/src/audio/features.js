import { AUDIO_CONFIG } from "../taxonomy.js";

const TWO_PI = Math.PI * 2;

function hzToMel(hz) {
  return 2595 * Math.log10(1 + hz / 700);
}

function melToHz(mel) {
  return 700 * (Math.pow(10, mel / 2595) - 1);
}

function createHannWindow(winLength) {
  const win = new Float32Array(winLength);
  for (let i = 0; i < winLength; i++) {
    win[i] = 0.5 - 0.5 * Math.cos((TWO_PI * i) / winLength);
  }
  return win;
}

function buildTriangularFilterbank(nFilters, nFft, sampleRate, fMin, fMax, linear = false) {
  const nBins = Math.floor(nFft / 2) + 1;
  const edges = new Float64Array(nFilters + 2);
  if (linear) {
    for (let i = 0; i < nFilters + 2; i++) {
      edges[i] = fMin + ((fMax - fMin) * i) / (nFilters + 1);
    }
  } else {
    const melMin = hzToMel(fMin);
    const melMax = hzToMel(fMax);
    for (let i = 0; i < nFilters + 2; i++) {
      edges[i] = melToHz(melMin + ((melMax - melMin) * i) / (nFilters + 1));
    }
  }

  const binFreqs = new Float64Array(nBins);
  for (let b = 0; b < nBins; b++) {
    binFreqs[b] = (b * sampleRate) / nFft;
  }

  const bank = new Float32Array(nFilters * nBins);
  for (let m = 0; m < nFilters; m++) {
    const left = edges[m];
    const center = edges[m + 1];
    const right = edges[m + 2];
    const rowOffset = m * nBins;
    for (let b = 0; b < nBins; b++) {
      const freq = binFreqs[b];
      if (freq > left && freq <= center && center > left) {
        bank[rowOffset + b] = (freq - left) / (center - left);
      } else if (freq > center && freq < right && right > center) {
        bank[rowOffset + b] = (right - freq) / (right - center);
      }
    }
  }
  return bank;
}

function buildDctMatrix(nCoeffs, nFilters) {
  const mat = new Float32Array(nCoeffs * nFilters);
  const scale0 = Math.sqrt(1 / nFilters);
  const scaleK = Math.sqrt(2 / nFilters);
  for (let k = 0; k < nCoeffs; k++) {
    const scale = k === 0 ? scale0 : scaleK;
    for (let n = 0; n < nFilters; n++) {
      mat[k * nFilters + n] = scale * Math.cos((Math.PI * (n + 0.5) * k) / nFilters);
    }
  }
  return mat;
}

function fftRadix2(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const angle = -TWO_PI / len;
    const wLenRe = Math.cos(angle);
    const wLenIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextRe = wRe * wLenRe - wIm * wLenIm;
        wIm = wRe * wLenIm + wIm * wLenRe;
        wRe = nextRe;
      }
    }
  }
}

let cachedTables = null;
function getTables() {
  if (cachedTables) return cachedTables;
  const { nFft, winLength, sampleRate, nMels, nLfcc, fMin, fMax } = AUDIO_CONFIG;
  cachedTables = {
    hann: createHannWindow(winLength),
    melBank: buildTriangularFilterbank(nMels, nFft, sampleRate, fMin, fMax, false),
    linBank: buildTriangularFilterbank(nLfcc, nFft, sampleRate, fMin, fMax, true),
    dct: buildDctMatrix(nLfcc, nLfcc),
  };
  return cachedTables;
}

export function resampleMono(samples, inputRate, targetRate = AUDIO_CONFIG.sampleRate) {
  if (!samples || samples.length === 0) return new Float32Array(0);
  if (inputRate === targetRate) {
    return samples instanceof Float32Array ? samples : Float32Array.from(samples);
  }
  const ratio = inputRate / targetRate;
  const outLength = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = samples[idx] ?? 0;
    const b = samples[Math.min(idx + 1, samples.length - 1)] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

export function computeRms(samples) {
  if (!samples || samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i];
  }
  return Math.sqrt(sum / samples.length);
}

export function sliceAudioWindows(samples16k) {
  const { windowSamples, hopSamples, sampleRate, minVoicedRms } = AUDIO_CONFIG;
  if (!samples16k || samples16k.length === 0) return [];

  const windows = [];
  if (samples16k.length <= windowSamples) {
    const padded = new Float32Array(windowSamples);
    padded.set(samples16k);
    const rms = computeRms(samples16k);
    windows.push({
      index: 0,
      startSec: 0,
      endSec: Number((samples16k.length / sampleRate).toFixed(2)),
      rms,
      voiced: rms >= minVoicedRms,
      samples: padded,
    });
    return windows;
  }

  let index = 0;
  for (let start = 0; start < samples16k.length; start += hopSamples) {
    const end = Math.min(start + windowSamples, samples16k.length);
    const slice = samples16k.subarray(start, end);
    const padded = new Float32Array(windowSamples);
    padded.set(slice);
    const rms = computeRms(slice);
    windows.push({
      index,
      startSec: Number((start / sampleRate).toFixed(2)),
      endSec: Number((end / sampleRate).toFixed(2)),
      rms,
      voiced: rms >= minVoicedRms,
      samples: padded,
    });
    index += 1;
    if (end >= samples16k.length) break;
  }
  return windows;
}

function standardizeInPlace(arr, offset, length) {
  let sum = 0;
  for (let i = 0; i < length; i++) sum += arr[offset + i];
  const mean = sum / length;
  let sq = 0;
  for (let i = 0; i < length; i++) {
    const d = arr[offset + i] - mean;
    sq += d * d;
  }
  const std = Math.sqrt(sq / length) + 1e-5;
  for (let i = 0; i < length; i++) {
    arr[offset + i] = (arr[offset + i] - mean) / std;
  }
}

export function extractDualAudioFeatures(windowSamples64k) {
  const { nFft, winLength, hopLength, nMels, nLfcc, windowSamples } = AUDIO_CONFIG;
  const { hann, melBank, linBank, dct } = getTables();

  const padded = new Float32Array(windowSamples);
  padded.set(windowSamples64k.subarray(0, Math.min(windowSamples, windowSamples64k.length)));

  const padSide = nFft >> 1;
  const signalLen = windowSamples + padSide * 2;
  const signal = new Float32Array(signalLen);
  signal.set(padded, padSide);

  const nFrames = Math.floor((signalLen - nFft) / hopLength) + 1;
  const nBins = (nFft >> 1) + 1;
  const channelSize = nMels * nFrames;
  const features = new Float32Array(2 * channelSize);

  const re = new Float32Array(nFft);
  const im = new Float32Array(nFft);
  const power = new Float32Array(nBins);
  const linLog = new Float32Array(nLfcc);
  const winOffset = (nFft - winLength) >> 1;

  for (let frame = 0; frame < nFrames; frame++) {
    const start = frame * hopLength;
    re.fill(0);
    im.fill(0);
    for (let i = 0; i < winLength; i++) {
      re[winOffset + i] = signal[start + winOffset + i] * hann[i];
    }

    fftRadix2(re, im);

    for (let b = 0; b < nBins; b++) {
      power[b] = re[b] * re[b] + im[b] * im[b];
    }

    for (let m = 0; m < nMels; m++) {
      let energy = 0;
      const row = m * nBins;
      for (let b = 0; b < nBins; b++) {
        const w = melBank[row + b];
        if (w !== 0) energy += w * power[b];
      }
      features[m * nFrames + frame] = Math.log(energy + 1e-6);
    }

    for (let c = 0; c < nLfcc; c++) {
      let energy = 0;
      const row = c * nBins;
      for (let b = 0; b < nBins; b++) {
        const w = linBank[row + b];
        if (w !== 0) energy += w * power[b];
      }
      linLog[c] = Math.log(energy + 1e-6);
    }

    for (let k = 0; k < nLfcc; k++) {
      let val = 0;
      const dRow = k * nLfcc;
      for (let c = 0; c < nLfcc; c++) {
        val += dct[dRow + c] * linLog[c];
      }
      features[channelSize + k * nFrames + frame] = val;
    }
  }

  standardizeInPlace(features, 0, channelSize);
  standardizeInPlace(features, channelSize, channelSize);

  return {
    data: features,
    dims: [1, 2, nMels, nFrames],
  };
}

export function inspectAudioQuality(samples16k) {
  const durationSec = Number((samples16k.length / AUDIO_CONFIG.sampleRate).toFixed(2));
  const rms = computeRms(samples16k);
  let clipped = 0;
  for (let i = 0; i < samples16k.length; i++) {
    if (Math.abs(samples16k[i]) >= 0.98) clipped += 1;
  }
  const clippingRatio = samples16k.length > 0 ? clipped / samples16k.length : 0;
  const windows = sliceAudioWindows(samples16k);
  const voicedCount = windows.filter((w) => w.voiced).length;
  const voicedRatio = windows.length > 0 ? voicedCount / windows.length : 0;

  const warnings = [];
  if (durationSec < AUDIO_CONFIG.minDurationSeconds) warnings.push("too_short");
  if (voicedCount === 0 || rms < AUDIO_CONFIG.minVoicedRms) warnings.push("too_quiet");
  if (clippingRatio > 0.03) warnings.push("clipped");

  return {
    durationSec,
    rms: Number(rms.toFixed(4)),
    clippingRatio: Number(clippingRatio.toFixed(4)),
    windowCount: windows.length,
    voicedWindowCount: voicedCount,
    voicedRatio: Number(voicedRatio.toFixed(3)),
    lowQuality: warnings.length > 0,
    warnings,
    windows,
  };
}
