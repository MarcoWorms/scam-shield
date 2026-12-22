import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ClipboardPaste,
  Cpu,
  FileAudio,
  HeartHandshake,
  Mic,
  Play,
  ShieldCheck,
  Square,
  Upload,
} from "lucide-react";
import VerdictCard from "./VerdictCard.jsx";
import {
  createSpeakerphoneRecorder,
  decodeAudioFileToMono,
  generateLocalDemoAudio,
} from "../utils/audioDecode.js";
import { getSimpleCopy } from "../utils/retailCopy.js";

export default function HomeCheckView({
  engine,
  strings,
  locale,
  familyPlan,
  initialMode = "message",
  incomingText = "",
  incomingAudioFile = null,
  shieldStatusText = "",
  shieldReady = false,
  onNavigate,
}) {
  const copy = getSimpleCopy(locale);
  const h = copy.home;

  const [mode, setMode] = useState(initialMode);
  const [text, setText] = useState(incomingText);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);

  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [audioSamples, setAudioSamples] = useState(null);
  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(8);
  const [audioError, setAudioError] = useState("");

  const fileInputRef = useRef(null);
  const recorderRef = useRef(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (incomingText) {
      setMode("message");
      setText(incomingText);
      runTextCheck(incomingText);
    }
  }, [incomingText]);

  useEffect(() => {
    if (incomingAudioFile) {
      setMode("voice");
      handleAudioFile(incomingAudioFile);
    }
  }, [incomingAudioFile]);

  async function runTextCheck(target = text) {
    const trimmed = String(target || "").trim();
    if (!trimmed) {
      setResult(null);
      return;
    }
    setChecking(true);
    setAudioSamples(null);
    try {
      const res = await engine.analyzeText(trimmed);
      setResult(res);
    } finally {
      setChecking(false);
    }
  }

  async function handlePaste() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setText(clip);
        await runTextCheck(clip);
      }
    } catch {
      document.getElementById("scamshield-input")?.focus();
    }
  }

  async function runAudioCheck(samples, sr, label) {
    setAudioError("");
    setFileName(label);
    setAudioSamples(samples);
    const res = await engine.analyzeAudioSamples(samples, sr);
    setResult(res);
  }

  async function handleAudioFile(file) {
    try {
      const decoded = await decodeAudioFileToMono(file);
      await runAudioCheck(decoded.samples, decoded.sampleRate, file.name || "voice-note");
    } catch (err) {
      setAudioError(`Could not read audio (${err.message}).`);
    }
  }

  async function handleStartMic() {
    setAudioError("");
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
      if (captured?.samples?.length) {
        await runAudioCheck(captured.samples, captured.sampleRate, "Speakerphone");
      }
    } catch (err) {
      setRecording(false);
      setLevel(0);
      setAudioError(`Mic unavailable: ${err.message}`);
    }
  }

  async function handleStopMic() {
    if (!recorderRef.current) return;
    const captured = await recorderRef.current.stop();
    setRecording(false);
    setLevel(0);
    if (captured?.samples?.length) {
      await runAudioCheck(captured.samples, captured.sampleRate, "Speakerphone");
    }
  }

  async function handleDemoVoice() {
    const demo = generateLocalDemoAudio(4.2, 16000);
    await runAudioCheck(demo.samples, demo.sampleRate, "demo-4s.wav");
  }

  const scamExample = strings.message.examples[0]?.text || "";
  const safeExample = strings.message.examples[strings.message.examples.length - 1]?.text || "";

  return (
    <div className="home-stack">
      <section className="hero-minimal">
        <h1 className="hero-heading">{h.title}</h1>
        <p className="hero-lead">{h.subtitle}</p>
      </section>

      <section className="checker-card">
        <div className="checker-top">
          <div className="segmented" role="tablist" aria-label="Input type">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "message"}
              className={`seg-btn ${mode === "message" ? "active" : ""}`}
              onClick={() => {
                setMode("message");
                setResult(null);
              }}
            >
              {h.modeMessage}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "voice"}
              className={`seg-btn ${mode === "voice" ? "active" : ""}`}
              onClick={() => {
                setMode("voice");
                setResult(null);
              }}
            >
              {h.modeVoice}
            </button>
          </div>

          <span className="status-dot-label">
            <span className={`dot ${shieldReady ? "ready" : ""}`} />
            {shieldStatusText}
          </span>
        </div>

        {mode === "message" ? (
          <div>
            <textarea
              id="scamshield-input"
              className="clean-textarea"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={h.placeholder}
              aria-label={h.placeholder}
            />

            <div className="checker-actions">
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={!text.trim() || checking}
                onClick={() => runTextCheck(text)}
              >
                <ShieldCheck size={20} />
                {h.check}
              </button>
              <button type="button" className="btn btn-secondary" onClick={handlePaste}>
                <ClipboardPaste size={18} />
                {h.paste}
              </button>
            </div>

            <div className="demo-links">
              <button
                type="button"
                className="text-link-btn"
                onClick={() => {
                  setText(scamExample);
                  runTextCheck(scamExample);
                }}
              >
                {h.demoScam}
              </button>
              <span className="sep">·</span>
              <button
                type="button"
                className="text-link-btn"
                onClick={() => {
                  setText(safeExample);
                  runTextCheck(safeExample);
                }}
              >
                {h.demoSafe}
              </button>
              {text && (
                <>
                  <span className="sep">·</span>
                  <button
                    type="button"
                    className="text-link-btn"
                    onClick={() => {
                      setText("");
                      setResult(null);
                    }}
                  >
                    {h.clear}
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div className="voice-duo">
              <div
                className={`voice-tile ${dragging ? "dragging" : ""}`}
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
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleAudioFile(f);
                }}
              >
                <Upload size={24} color="#0F5C4D" />
                <strong>{h.dropVoice}</strong>
                <span className="muted-sm">{fileName || h.dropVoiceHint}</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,.ogg,.opus,.m4a,.mp3,.wav"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAudioFile(f);
                  }}
                />
              </div>

              <div className="voice-tile">
                {!recording ? (
                  <>
                    <Mic size={24} color="#0F5C4D" />
                    <button type="button" className="btn btn-primary" onClick={handleStartMic}>
                      {h.listenCall}
                    </button>
                  </>
                ) : (
                  <>
                    <strong>{h.listening(secondsLeft)}</strong>
                    <div className="meter-track">
                      <div className="meter-fill" style={{ width: `${Math.round(level * 100)}%` }} />
                    </div>
                    <button type="button" className="btn btn-danger" onClick={handleStopMic}>
                      <Square size={16} /> {h.stopCheck}
                    </button>
                  </>
                )}
              </div>
            </div>

            {audioError && <p className="error-line">{audioError}</p>}

            <div className="demo-links">
              <button type="button" className="text-link-btn" onClick={handleDemoVoice}>
                <Play size={14} /> {h.demoVoice}
              </button>
              <span className="sep">·</span>
              <span className="muted-sm">{h.voiceReminder}</span>
            </div>
          </div>
        )}
      </section>

      <VerdictCard
        result={result}
        rawText={text}
        audioSamples={audioSamples}
        familyPlan={familyPlan}
        strings={strings}
        locale={locale}
      />

      <div className="below-fold">
        <section className="info-strip">
          <div className="strip-head">
            <div>
              <h2>{h.modelStripTitle}</h2>
              <p>{h.modelStripDesc}</p>
            </div>
            <button type="button" className="ghost-btn" onClick={() => onNavigate("model")}>
              {h.modelStripBtn} <ArrowRight size={16} />
            </button>
          </div>

          <div className="model-mini-grid">
            <div className="mini-card">
              <Cpu size={18} color="#0F5C4D" />
              <strong>{h.textCardTitle}</strong>
              <span>{h.textCardStat}</span>
            </div>
            <div className="mini-card">
              <FileAudio size={18} color="#0F5C4D" />
              <strong>{h.voiceCardTitle}</strong>
              <span>{h.voiceCardStat}</span>
            </div>
          </div>
        </section>

        <section className="info-strip parent-strip">
          <div className="strip-head">
            <div>
              <h2>{h.parentStripTitle}</h2>
              <p>{h.parentStripDesc}</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate("parents")}>
              <HeartHandshake size={18} />
              {h.parentStripBtn}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
