import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Cpu,
  Download,
  HeartHandshake,
  Lock,
  Puzzle,
  Smartphone,
  Trash2,
  Upload,
} from "lucide-react";
import { deleteLocalArtifact, saveLocalArtifact } from "../utils/modelStore.js";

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
  installPrompt,
  isStandalone,
  strings,
}) {
  const [installDone, setInstallDone] = useState(isStandalone);
  const [modelMsg, setModelMsg] = useState("");
  const [trustedContact, setTrustedContact] = useState(familyPlan?.trustedContact || "");
  const [safeWord, setSafeWord] = useState(familyPlan?.safeWord || "");
  const [planSaved, setPlanSaved] = useState(false);

  const textModelInput = useRef(null);
  const audioModelInput = useRef(null);
  const externalCount = useMemo(() => auditExternalRequests(), []);

  async function handleInstallPwa() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === "accepted") {
      setInstallDone(true);
    }
  }

  function handleSaveFamily(e) {
    e.preventDefault();
    onSaveFamilyPlan({
      trustedContact: trustedContact.trim(),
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
    window.location.reload();
  }

  return (
    <div className="install-grid">
      <section className="card">
        <h2 className="card-heading">
          <HeartHandshake size={22} style={{ verticalAlign: "-4px", marginRight: 8 }} />
          {strings.install.familySetupTitle}
        </h2>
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
        <h2 className="card-heading">{strings.install.heading}</h2>

        <div className="model-status-row" style={{ marginTop: 14 }}>
          <div>
            <strong>
              <Smartphone size={18} style={{ verticalAlign: "-3px", marginRight: 6 }} />
              {strings.install.pwaTitle}
            </strong>
            <p className="card-sub" style={{ margin: "4px 0 0", fontSize: "0.94rem" }}>
              {strings.install.pwaDesc}
            </p>
          </div>
          {installDone ? (
            <span className="pill">
              <CheckCircle2 size={15} /> {strings.install.pwaInstalled}
            </span>
          ) : installPrompt ? (
            <button type="button" className="btn btn-primary" onClick={handleInstallPwa}>
              <Download size={18} /> {strings.install.pwaBtn}
            </button>
          ) : (
            <p style={{ margin: "6px 0 0", fontSize: "0.88rem", color: "#4b5c57" }}>
              {strings.install.pwaManual}
            </p>
          )}
        </div>

        <div className="model-status-row">
          <div>
            <strong>
              <Puzzle size={18} style={{ verticalAlign: "-3px", marginRight: 6 }} />
              {strings.install.extTitle}
            </strong>
            <p className="card-sub" style={{ margin: "4px 0 0", fontSize: "0.94rem" }}>
              {strings.install.extDesc}
            </p>
            <p style={{ margin: "8px 0 0", fontSize: "0.88rem", color: "#4b5c57" }}>
              {strings.install.extSteps}
            </p>
          </div>
        </div>
      </section>

      <section className="card">
        <h3 className="card-heading" style={{ fontSize: "1.14rem" }}>
          <Cpu size={20} style={{ verticalAlign: "-4px", marginRight: 8 }} />
          {strings.install.modelsTitle}
        </h3>
        <p className="card-sub">{strings.install.modelsDesc}</p>

        <div className="model-status-row">
          <div>
            <strong>{strings.install.textModelLabel}</strong>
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
            <strong>{strings.install.audioModelLabel}</strong>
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

        {modelMsg && <p style={{ fontWeight: 700, color: "#0F5C4D", marginTop: 10 }}>{modelMsg}</p>}
      </section>

      <section className="card">
        <h3 className="card-heading" style={{ fontSize: "1.14rem" }}>
          <Lock size={20} style={{ verticalAlign: "-4px", marginRight: 8 }} />
          {strings.install.privacyTitle}
        </h3>
        <p className="card-sub">{strings.install.privacyDesc}</p>
        <div className="privacy-audit-pill">
          <CheckCircle2 size={17} />
          <span>
            <strong>{strings.install.privacyProofPrefix}</strong>{" "}
            {externalCount === 0
              ? strings.install.privacyProofZero
              : `${externalCount} external resource(s)`}
          </span>
        </div>
      </section>
    </div>
  );
}
