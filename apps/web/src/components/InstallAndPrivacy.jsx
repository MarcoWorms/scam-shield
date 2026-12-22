import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  HeartHandshake,
  Lock,
  Puzzle,
  Trash2,
  Upload,
} from "lucide-react";
import { deleteLocalArtifact, saveLocalArtifact } from "../utils/modelStore.js";
import { getRetailCopy } from "../utils/retailCopy.js";

function auditExternalRequests() {
  if (typeof performance === "undefined" || !performance.getEntriesByType) return 0;
  const origin = window.location.origin;
  const entries = performance.getEntriesByType("resource") || [];
  let external = 0;
  for (const entry of entries) {
    try {
      const url = new URL(entry.name);
      if (url.origin !== origin) external += 1;
    } catch {
      // Ignore relative/blob entries.
    }
  }
  return external;
}

export default function InstallAndPrivacy({
  engine,
  engineStatus,
  onEngineStatusChange,
  familyPlan,
  onSaveFamilyPlan,
  strings,
  locale,
}) {
  const retail = getRetailCopy(locale);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [modelMsg, setModelMsg] = useState("");
  const [trustedContact, setTrustedContact] = useState(familyPlan?.trustedContact || "");
  const [trustedPhone, setTrustedPhone] = useState(familyPlan?.trustedPhone || "");
  const [safeWord, setSafeWord] = useState(familyPlan?.safeWord || "");
  const [planSaved, setPlanSaved] = useState(false);

  const textModelInput = useRef(null);
  const audioModelInput = useRef(null);
  const externalCount = useMemo(() => auditExternalRequests(), []);

  function handleSaveFamily(e) {
    e.preventDefault();
    onSaveFamilyPlan({
      ...familyPlan,
      trustedContact: trustedContact.trim(),
      trustedPhone: trustedPhone.trim(),
      safeWord: safeWord.trim(),
    });
    setPlanSaved(true);
    window.setTimeout(() => setPlanSaved(false), 2400);
  }

  async function handleLoadTextFiles(e) {
    const files = Array.from(e.target.files || []);
    const onnxFile = files.find((f) => f.name.endsWith(".onnx"));
    const tokFile = files.find((f) => f.name.endsWith(".json"));
    if (!onnxFile || !tokFile) {
      setModelMsg("Select both text_scam_int8.onnx and text_tokenizer.json together.");
      return;
    }
    try {
      setModelMsg("Loading and saving local text ONNX model for offline use...");
      const [buf, tokText] = await Promise.all([onnxFile.arrayBuffer(), tokFile.text()]);
      const bytes = new Uint8Array(buf);
      const tokJson = JSON.parse(tokText);
      const nextStatus = await engine.loadTextModelFromBuffers(bytes, tokJson, { name: onnxFile.name });
      await saveLocalArtifact("text_model", { name: onnxFile.name, bytes, tokenizer: tokJson });
      onEngineStatusChange(nextStatus);
      setModelMsg(`Saved ${onnxFile.name} offline in IndexedDB! Neural text detector is active.`);
    } catch (err) {
      setModelMsg(`Failed to load text ONNX model: ${err.message}`);
    }
  }

  async function handleLoadAudioFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setModelMsg("Loading and saving local VoiceGuard ONNX model for offline use...");
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const nextStatus = await engine.loadAudioModelFromBuffer(bytes, { name: file.name });
      await saveLocalArtifact("audio_model", { name: file.name, bytes });
      onEngineStatusChange(nextStatus);
      setModelMsg(`Saved ${file.name} offline in IndexedDB! Neural voice detector is active.`);
    } catch (err) {
      setModelMsg(`Failed to load audio ONNX model: ${err.message}`);
    }
  }

  async function handleRemoveModel(kind) {
    await deleteLocalArtifact(kind === "text" ? "text_model" : "audio_model");
    await deleteLocalArtifact(kind === "text" ? "bundled_text_model" : "bundled_audio_model");
    window.location.reload();
  }

  return (
    <div className="install-grid no-print">
      <section className="card">
        <h3 className="card-heading" style={{ fontSize: "1.16rem" }}>
          <HeartHandshake size={20} style={{ verticalAlign: "-4px", marginRight: 8 }} />
          {strings.install.familySetupTitle}
        </h3>
        <p className="card-sub">{strings.install.familySetupDesc}</p>
        <form onSubmit={handleSaveFamily} className="family-form">
          <input
            type="text"
            className="text-field"
            value={trustedContact}
            onChange={(e) => setTrustedContact(e.target.value)}
            placeholder={strings.install.trustedContactPlaceholder}
          />
          <input
            type="tel"
            className="text-field"
            value={trustedPhone}
            onChange={(e) => setTrustedPhone(e.target.value)}
            placeholder={retail.wizard.trustedPhonePh}
          />
          <input
            type="text"
            className="text-field"
            value={safeWord}
            onChange={(e) => setSafeWord(e.target.value)}
            placeholder={strings.install.safeWordPlaceholder}
          />
          <button type="submit" className="btn btn-primary">
            {planSaved ? <Check size={18} /> : <HeartHandshake size={18} />}
            {planSaved ? strings.install.savedLabel : strings.install.saveFamilyBtn}
          </button>
        </form>
      </section>

      <section className="card">
        <button
          type="button"
          className="advanced-toggle-btn"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((v) => !v)}
        >
          <span>
            <Lock size={18} style={{ verticalAlign: "-3px", marginRight: 8 }} />
            {retail.advancedToggle}
          </span>
          {advancedOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </button>

        {advancedOpen && (
          <div className="advanced-panel">
            <div className="privacy-audit-pill" style={{ marginBottom: 14 }}>
              <CheckCircle2 size={17} />
              <span>
                <strong>{strings.install.privacyProofPrefix}</strong>{" "}
                {externalCount === 0
                  ? strings.install.privacyProofZero
                  : `${externalCount} external resource(s)`}
              </span>
            </div>

            <div className="model-status-row">
              <div>
                <strong>
                  <Puzzle size={17} style={{ verticalAlign: "-3px", marginRight: 6 }} />
                  {strings.install.extTitle}
                </strong>
                <div style={{ fontSize: "0.88rem", color: "#4b5c57", marginTop: 4 }}>
                  {strings.install.extDesc} {strings.install.extSteps}
                </div>
              </div>
              <a
                href="https://github.com/MarcoWorms/scam-shield/releases/tag/v0.2.0"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
                style={{ textDecoration: "none" }}
              >
                Download Extension
              </a>
            </div>

            <div className="model-status-row">
              <div>
                <strong>
                  <Cpu size={17} style={{ verticalAlign: "-3px", marginRight: 6 }} />
                  {strings.install.textModelLabel}
                </strong>
                <div style={{ fontSize: "0.88rem", color: "#4b5c57" }}>
                  {engineStatus.textNeuralReady
                    ? `Active: ${engineStatus.textModelName}`
                    : strings.install.textModelWaiting}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => textModelInput.current?.click()}
                >
                  <Upload size={17} /> {strings.install.loadTextBtn}
                </button>
                {engineStatus.textNeuralReady && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleRemoveModel("text")}
                  >
                    <Trash2 size={16} /> {strings.install.removeModelBtn}
                  </button>
                )}
              </div>
              <input
                ref={textModelInput}
                type="file"
                multiple
                accept=".onnx,.json"
                hidden
                onChange={handleLoadTextFiles}
              />
            </div>

            <div className="model-status-row">
              <div>
                <strong>
                  <Cpu size={17} style={{ verticalAlign: "-3px", marginRight: 6 }} />
                  {strings.install.audioModelLabel}
                </strong>
                <div style={{ fontSize: "0.88rem", color: "#4b5c57" }}>
                  {engineStatus.audioNeuralReady
                    ? `Active: ${engineStatus.audioModelName}`
                    : strings.install.audioModelWaiting}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => audioModelInput.current?.click()}
                >
                  <Upload size={17} /> {strings.install.loadAudioBtn}
                </button>
                {engineStatus.audioNeuralReady && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleRemoveModel("audio")}
                  >
                    <Trash2 size={16} /> {strings.install.removeModelBtn}
                  </button>
                )}
              </div>
              <input
                ref={audioModelInput}
                type="file"
                accept=".onnx"
                hidden
                onChange={handleLoadAudioFile}
              />
            </div>

            {modelMsg && (
              <p style={{ fontWeight: 700, color: "#0F5C4D", marginTop: 10 }}>{modelMsg}</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
