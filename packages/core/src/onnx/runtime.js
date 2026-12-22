import * as ort from "onnxruntime-web/wasm";
import {
  AUDIO_CONFIG,
  DEFAULT_CALIBRATION,
  ENGINE_MODES,
  TACTIC_IDS,
  VERDICTS,
  calibrateLogit,
  resolveAudioVerdict,
  resolveTextVerdict,
  sigmoid,
} from "../taxonomy.js";
import { analyzeTextGuardrails } from "../text/guardrails.js";
import { stripObfuscation } from "../text/normalize.js";
import { CompactSubwordTokenizer } from "../text/tokenizer.js";
import { extractDualAudioFeatures, inspectAudioQuality, resampleMono } from "../audio/features.js";

function configureOrt(wasmPaths) {
  if (wasmPaths) {
    ort.env.wasm.wasmPaths = wasmPaths;
  }
  const canThread = typeof crossOriginIsolated !== "undefined" && crossOriginIsolated;
  ort.env.wasm.numThreads = canThread ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
}

async function fetchAssembledBytes(baseUrl, meta, onProgress) {
  const partFiles = Array.isArray(meta.parts) && meta.parts.length > 0 ? meta.parts : [meta.file];
  const expectedBytes = Number(meta.bytes) || 0;
  const buffers = [];
  let loaded = 0;

  for (let idx = 0; idx < partFiles.length; idx++) {
    const res = await fetch(`${baseUrl}${partFiles[idx]}`);
    if (!res.ok) {
      throw new Error(`Could not fetch model artifact ${partFiles[idx]} (HTTP ${res.status})`);
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    buffers.push(buf);
    loaded += buf.byteLength;
    if (onProgress) {
      const pct = expectedBytes > 0
        ? Math.min(100, Math.round((loaded / expectedBytes) * 100))
        : Math.round(((idx + 1) / partFiles.length) * 100);
      onProgress({ loaded, total: expectedBytes || loaded, percent: pct });
    }
  }

  if (buffers.length === 1) return buffers[0];
  const totalLen = buffers.reduce((sum, b) => sum + b.byteLength, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const b of buffers) {
    merged.set(b, offset);
    offset += b.byteLength;
  }
  return merged;
}

export class ScamShieldEngine {
  constructor(options = {}) {
    this.modelsBaseUrl = options.modelsBaseUrl ?? "/models/";
    this.wasmPaths = options.wasmPaths ?? "/ort/";
    this.onProgress = options.onProgress ?? null;
    this.cacheHooks = options.cacheHooks ?? null;
    this.manifest = null;
    this.calibration = { ...DEFAULT_CALIBRATION };
    this.textSession = null;
    this.textTokenizer = null;
    this.audioSession = null;
    this.initialized = false;
    this.status = {
      textNeuralReady: false,
      audioNeuralReady: false,
      textModelName: null,
      audioModelName: null,
      lastError: null,
    };
  }

  async init() {
    if (this.initialized) return this.getStatus();
    configureOrt(this.wasmPaths);

    try {
      const res = await fetch(`${this.modelsBaseUrl}manifest.json`, { cache: "no-store" });
      if (res.ok) {
        this.manifest = await res.json();
        if (this.manifest?.calibration) {
          this.calibration = { ...DEFAULT_CALIBRATION, ...this.manifest.calibration };
        }
      }
    } catch {
      this.manifest = null;
    }

    const audioMeta = this.manifest?.models?.audio;
    if (audioMeta?.available && (audioMeta.file || audioMeta.parts?.length)) {
      try {
        await this.loadAudioModelFromManifest(audioMeta);
      } catch (err) {
        this.status.lastError = `Audio model load skipped: ${err.message}`;
      }
    }

    const textMeta = this.manifest?.models?.text;
    if (textMeta?.available && (textMeta.file || textMeta.parts?.length) && textMeta.tokenizerFile) {
      try {
        await this.loadTextModelFromManifest(textMeta);
      } catch (err) {
        this.status.lastError = `Text model load skipped: ${err.message}`;
      }
    }

    this.initialized = true;
    return this.getStatus();
  }

  async loadTextModelFromManifest(meta) {
    const cacheKey = "bundled_text_model";
    if (this.cacheHooks?.load && meta.sha256) {
      const cached = await this.cacheHooks.load(cacheKey).catch(() => null);
      if (cached?.sha256 === meta.sha256 && cached.bytes && cached.tokenizer) {
        return this.loadTextModelFromBuffers(new Uint8Array(cached.bytes), cached.tokenizer, meta);
      }
    }

    const tokRes = await fetch(`${this.modelsBaseUrl}${meta.tokenizerFile}`);
    if (!tokRes.ok) throw new Error("Could not fetch text tokenizer");
    const [tokJson, modelBytes] = await Promise.all([
      tokRes.json(),
      fetchAssembledBytes(this.modelsBaseUrl, meta, (p) => {
        if (this.onProgress) this.onProgress({ kind: "text", ...p });
      }),
    ]);

    if (this.cacheHooks?.save && meta.sha256) {
      await this.cacheHooks
        .save(cacheKey, { sha256: meta.sha256, name: meta.name, bytes: modelBytes, tokenizer: tokJson })
        .catch(() => undefined);
    }
    return this.loadTextModelFromBuffers(modelBytes, tokJson, meta);
  }

  async loadAudioModelFromManifest(meta) {
    const cacheKey = "bundled_audio_model";
    if (this.cacheHooks?.load && meta.sha256) {
      const cached = await this.cacheHooks.load(cacheKey).catch(() => null);
      if (cached?.sha256 === meta.sha256 && cached.bytes) {
        return this.loadAudioModelFromBuffer(new Uint8Array(cached.bytes), meta);
      }
    }

    const modelBytes = await fetchAssembledBytes(this.modelsBaseUrl, meta, (p) => {
      if (this.onProgress) this.onProgress({ kind: "audio", ...p });
    });

    if (this.cacheHooks?.save && meta.sha256) {
      await this.cacheHooks
        .save(cacheKey, { sha256: meta.sha256, name: meta.name, bytes: modelBytes })
        .catch(() => undefined);
    }
    return this.loadAudioModelFromBuffer(modelBytes, meta);
  }

  getStatus() {
    return {
      ...this.status,
      calibration: this.calibration,
      manifest: this.manifest,
    };
  }

  async loadTextModelFromUrls(modelUrl, tokenizerUrl, meta = {}) {
    configureOrt(this.wasmPaths);
    const [tokRes, modelRes] = await Promise.all([fetch(tokenizerUrl), fetch(modelUrl)]);
    if (!tokRes.ok || !modelRes.ok) {
      throw new Error("Could not fetch text model artifacts");
    }
    const [tokJson, modelBuf] = await Promise.all([tokRes.json(), modelRes.arrayBuffer()]);
    return this.loadTextModelFromBuffers(new Uint8Array(modelBuf), tokJson, meta);
  }

  async loadTextModelFromBuffers(modelBytes, tokenizerJson, meta = {}) {
    configureOrt(this.wasmPaths);
    this.textTokenizer = new CompactSubwordTokenizer(tokenizerJson);
    this.textSession = await ort.InferenceSession.create(modelBytes, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
    if (typeof meta.temperature === "number") {
      this.calibration.textTemperature = meta.temperature;
    }
    this.status.textNeuralReady = true;
    this.status.textModelName = meta.name || "text_scam_int8.onnx";
    return this.getStatus();
  }

  async loadAudioModelFromUrl(modelUrl, meta = {}) {
    configureOrt(this.wasmPaths);
    const res = await fetch(modelUrl);
    if (!res.ok) throw new Error("Could not fetch audio model artifact");
    const modelBuf = await res.arrayBuffer();
    return this.loadAudioModelFromBuffer(new Uint8Array(modelBuf), meta);
  }

  async loadAudioModelFromBuffer(modelBytes, meta = {}) {
    configureOrt(this.wasmPaths);
    this.audioSession = await ort.InferenceSession.create(modelBytes, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
    if (typeof meta.temperature === "number") {
      this.calibration.audioTemperature = meta.temperature;
    }
    this.status.audioNeuralReady = true;
    this.status.audioModelName = meta.name || "voiceguard_int8.onnx";
    return this.getStatus();
  }

  async analyzeText(rawText) {
    const started = performance.now();
    const cleaned = stripObfuscation(rawText);
    const guard = analyzeTextGuardrails(cleaned);

    if (!cleaned) {
      return {
        kind: "text",
        mode: this.status.textNeuralReady ? ENGINE_MODES.NEURAL_HYBRID : ENGINE_MODES.GUARDRAILS_ONLY,
        verdict: VERDICTS.SAFE_LOOKING,
        probability: 0,
        neuralProbability: null,
        guardrailProbability: 0,
        tactics: guard.tactics,
        activeTactics: [],
        evidence: [],
        urls: [],
        latencyMs: 0,
      };
    }

    let neuralProbability = null;
    const mergedTactics = { ...guard.tactics };

    if (this.textSession && this.textTokenizer) {
      const encoded = this.textTokenizer.encode(cleaned);
      const feeds = {
        input_ids: new ort.Tensor("int64", encoded.inputIds, [1, encoded.length]),
        attention_mask: new ort.Tensor("int64", encoded.attentionMask, [1, encoded.length]),
      };
      const outputs = await this.textSession.run(feeds);
      const scamTensor = outputs.scam_logit || outputs.logits || Object.values(outputs)[0];
      const scamLogit = scamTensor.data[0];
      neuralProbability = calibrateLogit(scamLogit, this.calibration.textTemperature);

      const tacticTensor = outputs.tactic_logits;
      if (tacticTensor && tacticTensor.data.length >= TACTIC_IDS.length) {
        for (let i = 0; i < TACTIC_IDS.length; i++) {
          const id = TACTIC_IDS[i];
          const p = sigmoid(tacticTensor.data[i]);
          mergedTactics[id] = Number(Math.max(guard.tactics[id] || 0, p).toFixed(3));
        }
      }
    }

    let probability = guard.score;
    if (neuralProbability !== null) {
      if (guard.benignNoticeDetected && neuralProbability < 0.75) {
        probability = Math.min(neuralProbability * 0.55, 0.28);
      } else if (guard.hasHardSignal) {
        probability = Math.max(neuralProbability, guard.floorScore || 0, Math.min(0.98, guard.score * 0.65 + neuralProbability * 0.45));
      } else if (guard.hasMoneyOrDataRequest) {
        // Never allow a neural miss on casual/typo money or data requests to drop below Caution floor.
        probability = Math.max(guard.floorScore || 0.60, neuralProbability * 0.6 + guard.score * 0.4);
      } else {
        probability = neuralProbability * 0.78 + guard.score * 0.22;
      }
    }
    probability = Number(Math.max(0, Math.min(0.995, probability)).toFixed(4));

    const verdict = resolveTextVerdict(probability, {
      hasHardSignal: guard.hasHardSignal || guard.hasMoneyOrDataRequest,
      neuralActive: neuralProbability !== null,
      calibration: this.calibration,
    });

    const activeTactics = TACTIC_IDS
      .map((id) => ({ id, score: mergedTactics[id] || 0 }))
      .filter((item) => item.score >= 0.3)
      .sort((a, b) => b.score - a.score);

    return {
      kind: "text",
      mode: neuralProbability !== null ? ENGINE_MODES.NEURAL_HYBRID : ENGINE_MODES.GUARDRAILS_ONLY,
      verdict,
      probability,
      neuralProbability: neuralProbability !== null ? Number(neuralProbability.toFixed(4)) : null,
      guardrailProbability: guard.score,
      tactics: mergedTactics,
      activeTactics,
      evidence: guard.evidence,
      urls: guard.urls,
      benignNoticeDetected: guard.benignNoticeDetected,
      latencyMs: Math.round(performance.now() - started),
    };
  }

  async analyzeAudioSamples(rawSamples, inputSampleRate = AUDIO_CONFIG.sampleRate) {
    const started = performance.now();
    const samples16k = resampleMono(rawSamples, inputSampleRate, AUDIO_CONFIG.sampleRate);
    const quality = inspectAudioQuality(samples16k);

    if (!this.audioSession) {
      return {
        kind: "audio",
        mode: ENGINE_MODES.AWAITING_AUDIO_MODEL,
        verdict: VERDICTS.UNCERTAIN,
        probability: null,
        quality: {
          durationSec: quality.durationSec,
          rms: quality.rms,
          clippingRatio: quality.clippingRatio,
          windowCount: quality.windowCount,
          voicedWindowCount: quality.voicedWindowCount,
          lowQuality: quality.lowQuality,
          warnings: quality.warnings,
        },
        timeline: quality.windows.map((w) => ({
          index: w.index,
          startSec: w.startSec,
          endSec: w.endSec,
          voiced: w.voiced,
          rms: Number(w.rms.toFixed(4)),
          probability: null,
        })),
        latencyMs: Math.round(performance.now() - started),
      };
    }

    const timeline = [];
    const voicedProbs = [];
    for (const win of quality.windows) {
      if (!win.voiced) {
        timeline.push({
          index: win.index,
          startSec: win.startSec,
          endSec: win.endSec,
          voiced: false,
          rms: Number(win.rms.toFixed(4)),
          probability: null,
        });
        continue;
      }

      const feat = extractDualAudioFeatures(win.samples);
      const inputName = this.audioSession.inputNames[0] || "features";
      const feeds = {
        [inputName]: new ort.Tensor("float32", feat.data, feat.dims),
      };
      const outputs = await this.audioSession.run(feeds);
      const logitTensor = outputs.spoof_logit || outputs.logits || Object.values(outputs)[0];
      const prob = calibrateLogit(logitTensor.data[0], this.calibration.audioTemperature);
      voicedProbs.push(prob);

      timeline.push({
        index: win.index,
        startSec: win.startSec,
        endSec: win.endSec,
        voiced: true,
        rms: Number(win.rms.toFixed(4)),
        probability: Number(prob.toFixed(4)),
      });
    }

    let aggregate = 0;
    if (voicedProbs.length > 0) {
      const sorted = [...voicedProbs].sort((a, b) => b - a);
      const topK = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.5)));
      const meanTop = topK.reduce((acc, v) => acc + v, 0) / topK.length;
      const maxProb = sorted[0];
      aggregate = Number((meanTop * 0.65 + maxProb * 0.35).toFixed(4));
    }

    const verdict =
      voicedProbs.length === 0
        ? VERDICTS.UNCERTAIN
        : resolveAudioVerdict(aggregate, {
            lowQuality: quality.lowQuality,
            calibration: this.calibration,
          });

    return {
      kind: "audio",
      mode: ENGINE_MODES.NEURAL_HYBRID,
      verdict,
      probability: voicedProbs.length > 0 ? aggregate : null,
      quality: {
        durationSec: quality.durationSec,
        rms: quality.rms,
        clippingRatio: quality.clippingRatio,
        windowCount: quality.windowCount,
        voicedWindowCount: quality.voicedWindowCount,
        lowQuality: quality.lowQuality,
        warnings: quality.warnings,
      },
      timeline,
      latencyMs: Math.round(performance.now() - started),
    };
  }
}
