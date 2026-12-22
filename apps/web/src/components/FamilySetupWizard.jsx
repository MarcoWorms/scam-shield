import React, { useMemo, useState } from "react";
import { Check, Copy, Eye, Printer, Send } from "lucide-react";
import { SUPPORTED_LOCALES } from "@scamshield/core";
import QrCodeCard from "./QrCodeCard.jsx";
import DeviceInstallGuide from "./DeviceInstallGuide.jsx";
import { buildFamilySetupUrl } from "../utils/setupLink.js";
import { getSimpleCopy } from "../utils/retailCopy.js";

export default function FamilySetupWizard({
  locale,
  initialPlan,
  installPrompt,
  isStandalone,
  onSavePlan,
  onPreviewParent,
}) {
  const p = getSimpleCopy(locale).parents;
  const [trustedContact, setTrustedContact] = useState(initialPlan?.trustedContact || "");
  const [trustedPhone, setTrustedPhone] = useState(initialPlan?.trustedPhone || "");
  const [safeWord, setSafeWord] = useState(initialPlan?.safeWord || "");
  const [targetLocale, setTargetLocale] = useState(locale);
  const [largeText, setLargeText] = useState(true);
  const [copied, setCopied] = useState(false);

  const setupConfig = useMemo(
    () => ({
      locale: targetLocale,
      largeText,
      senderName: trustedContact.split("(")[0].trim(),
      trustedContact,
      trustedPhone,
      safeWord,
    }),
    [targetLocale, largeText, trustedContact, trustedPhone, safeWord]
  );

  const basePath = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  const siteBase =
    typeof window !== "undefined"
      ? `${window.location.origin}${basePath}`
      : "https://worms.io/scamshield";

  const setupUrl = useMemo(() => buildFamilySetupUrl(siteBase, setupConfig), [siteBase, setupConfig]);
  const targetCopy = getSimpleCopy(targetLocale).parents;
  const whatsappHref = useMemo(() => {
    const msg = targetCopy.whatsappMsg(setupConfig.senderName || "Family", setupUrl);
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [targetCopy, setupConfig.senderName, setupUrl]);

  function syncLocal(nextContact, nextPhone, nextWord) {
    onSavePlan({
      senderName: nextContact.split("(")[0].trim(),
      trustedContact: nextContact,
      trustedPhone: nextPhone,
      safeWord: nextWord,
    });
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(setupUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copy link:", setupUrl);
    }
  }

  return (
    <div className="page-stack">
      <section className="page-intro no-print">
        <h1 className="page-title">{p.title}</h1>
        <p className="page-sub">{p.subtitle}</p>
      </section>

      <section className="clean-panel no-print">
        <div className="wizard-grid">
          <div className="wizard-fields">
            <label className="field-group">
              <span className="field-label">{p.contactLabel}</span>
              <input
                type="text"
                className="text-field"
                value={trustedContact}
                onChange={(e) => {
                  setTrustedContact(e.target.value);
                  syncLocal(e.target.value, trustedPhone, safeWord);
                }}
                placeholder={p.contactPh}
              />
            </label>

            <label className="field-group">
              <span className="field-label">{p.phoneLabel}</span>
              <input
                type="tel"
                className="text-field"
                value={trustedPhone}
                onChange={(e) => {
                  setTrustedPhone(e.target.value);
                  syncLocal(trustedContact, e.target.value, safeWord);
                }}
                placeholder={p.phonePh}
              />
            </label>

            <label className="field-group">
              <span className="field-label">{p.safeWordLabel}</span>
              <input
                type="text"
                className="text-field"
                value={safeWord}
                onChange={(e) => {
                  setSafeWord(e.target.value);
                  syncLocal(trustedContact, trustedPhone, e.target.value);
                }}
                placeholder={p.safeWordPh}
              />
            </label>

            <div className="wizard-inline-opts">
              <div className="segmented" role="group" aria-label={p.langLabel}>
                {SUPPORTED_LOCALES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`seg-btn ${targetLocale === code ? "active" : ""}`}
                    onClick={() => setTargetLocale(code)}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={largeText}
                  onChange={(e) => setLargeText(e.target.checked)}
                />
                <span>{p.largeText}</span>
              </label>
            </div>
          </div>

          <div className="wizard-qr-col">
            <p className="qr-caption">{p.qrTitle}</p>
            <div className="qr-frame">
              <QrCodeCard value={setupUrl} size={196} />
            </div>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-full"
            >
              <Send size={17} /> {p.whatsappBtn}
            </a>

            <div className="demo-links" style={{ justifyContent: "center", marginTop: 12 }}>
              <button type="button" className="text-link-btn" onClick={handleCopy}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? p.copied : p.copyLink}
              </button>
              <span className="sep">·</span>
              <button
                type="button"
                className="text-link-btn"
                onClick={() => onPreviewParent(setupConfig)}
              >
                <Eye size={14} /> {p.previewBtn}
              </button>
              <span className="sep">·</span>
              <button type="button" className="text-link-btn" onClick={() => window.print()}>
                <Printer size={14} /> {p.printBtn}
              </button>
            </div>
          </div>
        </div>
      </section>

      <DeviceInstallGuide
        locale={locale}
        installPrompt={installPrompt}
        isStandalone={isStandalone}
      />

      <section className="fridge-card print-only-card">
        <div className="fridge-header">
          <div>
            <h2>ScamShield · {targetCopy.fridgeTitle}</h2>
          </div>
          <QrCodeCard value={setupUrl} size={128} />
        </div>
        <div className="fridge-info-grid">
          <div className="fridge-box">
            <span className="fridge-label">{targetCopy.contactLabel}</span>
            <strong className="fridge-value">
              {setupConfig.trustedContact || "_____________________"}
              {setupConfig.trustedPhone ? ` · ${setupConfig.trustedPhone}` : ""}
            </strong>
          </div>
          <div className="fridge-box">
            <span className="fridge-label">{targetCopy.safeWordLabel}</span>
            <strong className="fridge-value">
              {setupConfig.safeWord || "_____________________"}
            </strong>
          </div>
        </div>
        <ol className="fridge-rules">
          {targetCopy.fridgeRules.map((rule, i) => (
            <li key={i}>{rule}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}
