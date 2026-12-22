import React, { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  ExternalLink,
  Lock,
  Mic,
  Trash2,
  Upload,
} from "lucide-react";
import { deleteLocalArtifact, saveLocalArtifact } from "../utils/modelStore.js";
import { getSimpleCopy } from "../utils/retailCopy.js";

function countExternalRequests() {
  if (typeof performance === "undefined" || !performance.getEntriesByType) return 0;
  const origin = window.location.origin;
  let ext = 0;
  for (const entry of performance.getEntriesByType("resource") || []) {
    try {
      if (new URL(entry.name).origin !== origin) ext += 1;
    } catch {
      // Ignore non-URL entries.
    }
  }
  return ext;
}

export default function ModelExplainerView({
  engine,
  engineStatus,
  onEngineStatusChange,
  locale,
}) {
  const copy = getSimpleCopy(locale);
  const m = copy.model;
  const [devOpen, setDevOpen] = useState(false);
  const [modelMsg, setModelMsg] = useState("");
  const textInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const externalCount = useMemo(() => countExternalRequests(), []);

  async function handleLoadText(e) {
    const files = Array.from(e.target.files || []);
    const onnx = files.find((f) => f.name.endsWith(".onnx"));
    const tok = files.find((f) => f.name.endsWith(".json"));
    if (!onnx || !tok) {
      setModelMsg("Select both text_scam_int8.onnx and text_tokenizer.json.");
      return;
    }
    try {
      const [buf, tokStr] = await Promise.all([onnx.arrayBuffer(), tok.text()]);
      const bytes = new Uint8Array(buf);
      const tokJson = JSON.parse(tokStr);
      const next = await engine.loadTextModelFromBuffers(bytes, tokJson, { name: onnx.name });
      await saveLocalArtifact("text_model", { name: onnx.name, bytes, tokenizer: tokJson });
      onEngineStatusChange(next);
      setModelMsg(`Loaded ${onnx.name} into IndexedDB.`);
    } catch (err) {
      setModelMsg(err.message);
    }
  }

  async function handleLoadAudio(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const next = await engine.loadAudioModelFromBuffer(bytes, { name: file.name });
      await saveLocalArtifact("audio_model", { name: file.name, bytes });
      onEngineStatusChange(next);
      setModelMsg(`Loaded ${file.name} into IndexedDB.`);
    } catch (err) {
      setModelMsg(err.message);
    }
  }

  async function handleResetCache() {
    await Promise.all([
      deleteLocalArtifact("text_model"),
      deleteLocalArtifact("audio_model"),
      deleteLocalArtifact("bundled_text_model"),
      deleteLocalArtifact("bundled_audio_model"),
    ]);
    window.location.reload();
  }

  return (
    <div className="page-stack">
      <section className="page-intro">
        <h1 className="page-title">{m.title}</h1>
        <p className="page-sub">{m.subtitle}</p>
      </section>

      <section className="clean-panel">
        <div className="pipeline-row">
          {m.pipeline.map((step, idx) => (
            <React.Fragment key={step}>
              <div className="pipeline-node">{step}</div>
              {idx < m.pipeline.length - 1 && <ArrowRight size={18} className="pipeline-arrow" />}
            </React.Fragment>
          ))}
        </div>
        <p className="pipeline-note">
          <Lock size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
          {m.pipelineNote}
        </p>
      </section>

      <section className="clean-panel">
        <h2 className="panel-title">
          <Cpu size={20} color="#0F5C4D" /> {m.textTitle}
        </h2>
        <p className="panel-body">{m.textDesc}</p>
        <div className="stat-grid">
          {m.textMetrics.map((item) => (
            <div key={item.label} className="stat-box">
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="clean-panel">
        <h2 className="panel-title">
          <Mic size={20} color="#0F5C4D" /> {m.voiceTitle}
        </h2>
        <p className="panel-body">{m.voiceDesc}</p>

        <h3 className="sub-label">{m.voiceChannelsTitle}</h3>
        <div className="bar-list">
          {m.voiceChannels.map((ch) => (
            <div key={ch.label} className="bar-row">
              <div className="bar-meta">
                <span>{ch.label}</span>
                <strong>
                  {ch.f1.toFixed(1)}% F1 <small>({ch.eer})</small>
                </strong>
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${ch.f1}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="clean-panel">
        <h2 className="panel-title">{m.limitsTitle}</h2>
        <ul className="clean-list">
          {m.limits.map((lim) => (
            <li key={lim}>{lim}</li>
          ))}
        </ul>

        <div className="oss-links">
          <a
            href="https://github.com/MarcoWorms/scam-shield"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
          >
            <ExternalLink size={16} /> {m.githubBtn}
          </a>
          <a
            href="https://github.com/MarcoWorms/scam-shield/releases/tag/v0.3.0"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
          >
            <Download size={16} /> {m.weightsBtn}
          </a>
        </div>
      </section>

      <section className="clean-panel">
        <button
          type="button"
          className="advanced-toggle-btn"
          aria-expanded={devOpen}
          onClick={() => setDevOpen((v) => !v)}
        >
          <span>{m.advancedLabel}</span>
          {devOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {devOpen && (
          <div className="advanced-panel">
            <div className="audit-line">
              <CheckCircle2 size={16} color="#065f46" />
              <span>
                {externalCount === 0 ? m.auditOk : `${externalCount} external request(s)`}
              </span>
            </div>

            <div className="dev-meta">
              <div>
                Text: <strong>{engineStatus.textNeuralReady ? engineStatus.textModelName : "Guardrails"}</strong>
              </div>
              <div>
                Voice: <strong>{engineStatus.audioNeuralReady ? engineStatus.audioModelName : "Signal ready"}</strong>
              </div>
            </div>

            <div className="oss-links">
              <button type="button" className="btn btn-secondary" onClick={() => textInputRef.current?.click()}>
                <Upload size={15} /> Load Text ONNX
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => audioInputRef.current?.click()}>
                <Upload size={15} /> Load Voice ONNX
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleResetCache}>
                <Trash2 size={15} /> Reset cached models
              </button>
            </div>
            <input ref={textInputRef} type="file" multiple accept=".onnx,.json" hidden onChange={handleLoadText} />
            <input ref={audioInputRef} type="file" accept=".onnx" hidden onChange={handleLoadAudio} />
            {modelMsg && <p className="muted-sm" style={{ marginTop: 10 }}>{modelMsg}</p>}
          </div>
        )}
      </section>
    </div>
  );
}
