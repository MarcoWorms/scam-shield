import React, { useEffect, useRef } from "react";

export default function WaveformPreview({ samples, timeline = [] }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !samples || samples.length === 0) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const bars = 96;
    const step = Math.max(1, Math.floor(samples.length / bars));
    const barW = width / bars;
    const mid = height / 2;

    for (let i = 0; i < bars; i++) {
      let peak = 0;
      const start = i * step;
      const end = Math.min(samples.length, start + step);
      for (let j = start; j < end; j++) {
        const v = Math.abs(samples[j]);
        if (v > peak) peak = v;
      }

      const ratio = i / bars;
      const matchingWin = timeline.find((w, idx) => {
        const wStart = idx / Math.max(1, timeline.length);
        const wEnd = (idx + 1) / Math.max(1, timeline.length);
        return ratio >= wStart && ratio <= wEnd;
      });
      const flagged =
        matchingWin && typeof matchingWin.probability === "number" && matchingWin.probability >= 0.56;

      ctx.fillStyle = flagged ? "#c81e1e" : "#0f5c4d";
      const barH = Math.max(4, peak * (height - 10));
      ctx.beginPath();
      ctx.roundRect(i * barW + 1, mid - barH / 2, Math.max(2, barW - 2), barH, 3);
      ctx.fill();
    }
  }, [samples, timeline]);

  if (!samples || samples.length === 0) return null;

  return (
    <div className="waveform-wrap" aria-label="Audio waveform preview">
      <canvas ref={canvasRef} width={680} height={72} className="waveform-canvas" />
    </div>
  );
}
