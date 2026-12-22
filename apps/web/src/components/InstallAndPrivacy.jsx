import React, { useRef, useState } from "react";
import { CheckCircle2, Cpu, Download, Lock, Puzzle, Smartphone, Upload } from "lucide-react";

export default function InstallAndPrivacy({
  engine,
  engineStatus,
  onEngineStatusChange,
  installPrompt,
  isStandalone,
  strings,
}) {
  const [installDone, setInstallDone] = useState(isStandalone);
  const [modelMsg, setModelMsg] = useState("");
  const textModelInput = useRef(null);
  const audioModelInput = useRef(null);

  async function handleInstallPwa() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === "accepted") {
      setInstallDone(true);
    }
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
      setModelMsg("Loading local text ONNX model into WebAssembly...");
      const [buf, tokText] = await Promise.all([onnxFile.arrayBuffer(), tokFile.text()]);
      const nextStatus = await engine.loadTextModelFromBuffers(
        new Uint8Array(buf),
        JSON.parse(tokText),
        { name: onnxFile.name }
      );
      onEngineStatusChange(nextStatus);
      setModelMsg(`Loaded ${onnxFile.name} locally! Neural text scam detector is now active.`);
    } catch (err) {
      setModelMsg(`Failed to load text ONNX model: ${err.message}`);
    }
  }

  async function handleLoadAudioFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setModelMsg("Loading local VoiceGuard ONNX model into WebAssembly...");
      const buf = await file.arrayBuffer();
      const nextStatus = await engine.loadAudioModelFromBuffer(new Uint8Array(buf), {
        name: file.name,
      });
      onEngineStatusChange(nextStatus);
      setModelMsg(`Loaded ${file.name} locally! Neural voice-cloning detector is now active.`);
    } catch (err) {
      setModelMsg(`Failed to load audio ONNX model: ${err.message}`);
    }
  }

  return (
    <div className="install-grid">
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
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => textModelInput.current?.click()}
          >
            <Upload size={17} /> {strings.install.loadTextBtn}
          </button>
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
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => audioModelInput.current?.click()}
          >
            <Upload size={17} /> {strings.install.loadAudioBtn}
          </button>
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
        <p className="card-sub" style={{ marginBottom: 0 }}>
          {strings.install.privacyDesc}
        </p>
      </section>
    </div>
  );
}
