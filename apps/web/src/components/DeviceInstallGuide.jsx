import React, { useState } from "react";
import { CheckCircle2, Download } from "lucide-react";
import { detectDevicePlatform } from "../utils/deviceDetect.js";
import { getSimpleCopy } from "../utils/retailCopy.js";

const PLATFORMS = ["ios", "android", "desktop"];

export default function DeviceInstallGuide({ locale, installPrompt, isStandalone }) {
  const [platform, setPlatform] = useState(() => detectDevicePlatform());
  const [installed, setInstalled] = useState(isStandalone);
  const p = getSimpleCopy(locale).parents;
  const current = p.devices[platform] || p.devices.ios;

  async function handleInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res?.outcome === "accepted") setInstalled(true);
  }

  return (
    <section className="clean-panel no-print">
      <div className="strip-head" style={{ marginBottom: 14 }}>
        <h2 className="panel-title" style={{ margin: 0 }}>{p.installTitle}</h2>
        <div className="segmented" role="tablist">
          {PLATFORMS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={platform === id}
              className={`seg-btn ${platform === id ? "active" : ""}`}
              onClick={() => setPlatform(id)}
            >
              {p.devices[id].label}
            </button>
          ))}
        </div>
      </div>

      {installed ? (
        <p className="audit-line" style={{ marginBottom: 12 }}>
          <CheckCircle2 size={16} color="#065f46" /> {p.installedBadge}
        </p>
      ) : installPrompt && platform !== "ios" ? (
        <button type="button" className="btn btn-primary" style={{ marginBottom: 14 }} onClick={handleInstall}>
          <Download size={17} /> {p.installAppBtn}
        </button>
      ) : null}

      <ol className="simple-steps">
        {current.steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
    </section>
  );
}
