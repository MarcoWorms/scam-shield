import React, { useState } from "react";
import { CheckCircle2, Download, Laptop, Smartphone } from "lucide-react";
import { detectDevicePlatform } from "../utils/deviceDetect.js";
import { getRetailCopy } from "../utils/retailCopy.js";

const PLATFORM_ORDER = ["ios", "android", "desktop"];

export default function DeviceInstallGuide({
  locale,
  installPrompt,
  isStandalone,
  compact = false,
}) {
  const [platform, setPlatform] = useState(() => detectDevicePlatform());
  const [installed, setInstalled] = useState(isStandalone);
  const retail = getRetailCopy(locale);
  const current = retail.devices[platform] || retail.devices.ios;

  async function handleInstallClick() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === "accepted") {
      setInstalled(true);
    }
  }

  return (
    <div className={compact ? "device-guide compact" : "card device-guide"}>
      {!compact && (
        <>
          <h2 className="card-heading">{retail.installHeading}</h2>
          <p className="card-sub">{retail.installSub}</p>
        </>
      )}

      <div className="device-tabs" role="tablist" aria-label="Device type">
        {PLATFORM_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={platform === id}
            className={`device-tab ${platform === id ? "active" : ""}`}
            onClick={() => setPlatform(id)}
          >
            {id === "desktop" ? <Laptop size={17} /> : <Smartphone size={17} />}
            {retail.devices[id].label}
          </button>
        ))}
      </div>

      <div className="device-body">
        <span className="pill" style={{ marginBottom: 12 }}>
          {current.badge}
        </span>

        {installed ? (
          <div className="privacy-audit-pill" style={{ marginBottom: 12 }}>
            <CheckCircle2 size={18} />
            <strong>ScamShield is installed on this device</strong>
          </div>
        ) : installPrompt && platform !== "ios" ? (
          <div style={{ marginBottom: 14 }}>
            <button type="button" className="btn btn-primary" onClick={handleInstallClick}>
              <Download size={19} />
              {locale === "pt"
                ? "Instalar App ScamShield Agora"
                : locale === "es"
                  ? "Instalar App ScamShield Ahora"
                  : "Install ScamShield App Now"}
            </button>
          </div>
        ) : null}

        <ol className="guide-steps">
          {current.steps.map((step, idx) => (
            <li key={idx}>
              <span className="step-num">{idx + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
