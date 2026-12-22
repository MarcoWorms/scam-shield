export async function decodeAudioFileToMono(file) {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const numChannels = audioBuffer.numberOfChannels;
    const length = audioBuffer.length;
    const mono = new Float32Array(length);
    for (let ch = 0; ch < numChannels; ch++) {
      const data = audioBuffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        mono[i] += data[i] / numChannels;
      }
    }
    return {
      samples: mono,
      sampleRate: audioBuffer.sampleRate,
      durationSec: audioBuffer.duration,
    };
  } finally {
    await ctx.close();
  }
}

export function generateLocalDemoAudio(durationSec = 4.2, sampleRate = 16000) {
  const length = Math.floor(durationSec * sampleRate);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const syllableEnv = Math.max(0, Math.sin(Math.PI * 2.2 * t));
    const f0 = 155 + 22 * Math.sin(2 * Math.PI * 1.3 * t);
    const wave =
      0.24 * Math.sin(2 * Math.PI * f0 * t) +
      0.14 * Math.sin(2 * Math.PI * f0 * 2.02 * t) +
      0.07 * Math.sin(2 * Math.PI * f0 * 3.95 * t);
    samples[i] = wave * (0.25 + 0.75 * syllableEnv);
  }
  return { samples, sampleRate, durationSec };
}

export function createSpeakerphoneRecorder({ maxSeconds = 8, onLevel, onTick }) {
  let stream = null;
  let ctx = null;
  let processor = null;
  let source = null;
  let chunks = [];
  let timer = null;
  let stopped = false;

  async function start() {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true,
      },
    });
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
    source = ctx.createMediaStreamSource(stream);
    processor = ctx.createScriptProcessor(4096, 1, 1);
    chunks = [];
    stopped = false;
    const startedAt = performance.now();

    processor.onaudioprocess = (event) => {
      if (stopped) return;
      const input = event.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(input));
      let sum = 0;
      for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
      const rms = Math.sqrt(sum / input.length);
      if (onLevel) onLevel(Math.min(1, rms * 6));
      const elapsed = (performance.now() - startedAt) / 1000;
      if (onTick) onTick(Math.max(0, maxSeconds - elapsed));
    };

    source.connect(processor);
    processor.connect(ctx.destination);

    return new Promise((resolve) => {
      timer = window.setTimeout(async () => {
        const res = await stop();
        resolve(res);
      }, maxSeconds * 1000);
    });
  }

  async function stop() {
    if (stopped) return null;
    stopped = true;
    if (timer) window.clearTimeout(timer);
    if (processor) processor.disconnect();
    if (source) source.disconnect();
    if (stream) stream.getTracks().forEach((t) => t.stop());
    const sampleRate = ctx ? ctx.sampleRate : 16000;
    if (ctx) await ctx.close();

    const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    return {
      samples: merged,
      sampleRate,
      durationSec: totalLen / sampleRate,
    };
  }

  return { start, stop };
}
