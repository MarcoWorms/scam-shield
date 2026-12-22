import React, { useEffect, useRef, useState } from "react";
import { FileAudio, Mic, PlayCircle, Square, Upload } from "lucide-react";
import VerdictCard from "./VerdictCard.jsx";
import {
  createSpeakerphoneRecorder,
  decodeAudioFileToMono,
  generateLocalDemoAudio,
} from "../utils/audioDecode.js";

export default function VoiceChecker({
  engine,
  strings,
  locale,
  familyPlan,
  incomingAudioFile = null,
}) {
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(8);
  const [error, setError] = useState("");
  const [samples, setSamples] = useState(null);
  const [result, setResult] = useState(null);
  const recorderRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (incomingAudioFile) {
      handleAudioFile(incomingAudioFile);
    }
  }, [incomingAudioFile]);

  async function runAudioAnalysis(monoSamples, sampleRate, label) {
    setFileName(label);
    setSamples(monoSamples);
    const res = await engine.analyzeAudioSamples(monoSamples, sampleRate);
    setResult(res);
  }

  async function handleAudioFile(file) {
    setError("");
    try {
      const decoded = await decodeAudioFileToMono(file);
      await runAudioAnalysis(decoded.samples, decoded.sampleRate, file.name || "voice-note");
    } catch (err) {
      setError(`Could not decode audio file locally (${err.message}). Try .wav, .mp3, .m4a, or .ogg.`);
    }
  }

  async function handleDemoClip() {
    setError("");
    const demo = generateLocalDemoAudio(4.2, 16000);
    await runAudioAnalysis(demo.samples, demo.sampleRate, "local-demo-4s.wav");
  }

  async function handleStartMic() {
    setError("");
    setRecording(true);
    setSecondsLeft(8);
    const recorder = createSpeakerphoneRecorder({
      maxSeconds: 8,
      onLevel: setLevel,
      onTick: (left) => setSecondsLeft(Math.ceil(left)),
    });
    recorderRef.current = recorder;

    try {
      const captured = await recorder.start();
      setRecording(false);
      setLevel(0);
      if (captured && captured.samples.length > 0) {
        await runAudioAnalysis(captured.samples, captured.sampleRate, "Speakerphone capture");
      }
    } catch (err) {
      setRecording(false);
      setLevel(0);
      setError(`Microphone unavailable: ${err.message}`);
    }
  }

  async function handleStopMic() {
    if (!recorderRef.current) return;
    const captured = await recorderRef.current.stop();
    setRecording(false);
    setLevel(0);
    if (captured && captured.samples.length > 0) {
      await runAudioAnalysis(captured.samples, captured.sampleRate, "Speakerphone capture");
    }
  }

  return (
    <div>
      <section className="card">
        <h2 className="card-heading">{strings.voice.heading}</h2>
        <p className="card-sub">{strings.voice.sub}</p>

        <div className="voice-grid">
          <div
            className={`dropzone ${dragging ? "dragging" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleAudioFile(file);
            }}
          >
            <Upload size={30} color="#0F5C4D" />
            <strong>{strings.voice.dropTitle}</strong>
            <span style={{ fontSize: "0.88rem", color: "#4b5c57" }}>{strings.voice.dropSub}</span>
            {fileName && (
              <span className="pill" style={{ marginTop: 6 }}>
                <FileAudio size={14} /> {fileName}
              </span>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.ogg,.opus,.m4a,.mp3,.wav"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleAudioFile(file);
              }}
            />
          </div>

          <div className="mic-panel">
            {!recording ? (
              <>
                <Mic size={30} color="#0F5C4D" />
                <button type="button" className="btn btn-primary" onClick={handleStartMic}>
                  <Mic size={20} />
                  {strings.voice.micStart}
                </button>
              </>
            ) : (
              <>
                <strong>
                  {strings.voice.micListening} ({secondsLeft}s)
                </strong>
                <div className="meter-track" aria-label="Audio input level">
                  <div className="meter-fill" style={{ width: `${Math.round(level * 100)}%` }} />
                </div>
                <button type="button" className="btn btn-danger" onClick={handleStopMic}>
                  <Square size={18} />
                  {strings.voice.micStop}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="examples-wrap" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="example-chip" onClick={handleDemoClip}>
            <PlayCircle size={15} style={{ verticalAlign: "-3px", marginRight: 6 }} />
            {strings.tryVoiceSampleBtn}
          </button>
        </div>

        {error && (
          <p style={{ color: "#991b1b", fontWeight: 700, marginTop: 14 }}>{error}</p>
        )}

        <div className="reminder-note">{strings.voice.alwaysRemember}</div>
      </section>

      <VerdictCard
        result={result}
        audioSamples={samples}
        familyPlan={familyPlan}
        strings={strings}
        locale={locale}
      />
    </div>
  );
}
