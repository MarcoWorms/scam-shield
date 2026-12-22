import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  HeartHandshake,
  Lock,
  Printer,
  Send,
} from "lucide-react";
import { SUPPORTED_LOCALES } from "@scamshield/core";
import QrCodeCard from "./QrCodeCard.jsx";
import { buildFamilySetupUrl } from "../utils/setupLink.js";
import { getRetailCopy } from "../utils/retailCopy.js";

export default function FamilySetupWizard({
  locale,
  initialPlan,
  onPreviewParent,
}) {
  const retail = getRetailCopy(locale);
  const w = retail.wizard;

  const [senderName, setSenderName] = useState(initialPlan?.senderName || "");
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
      senderName,
      trustedContact: trustedContact || senderName,
      trustedPhone,
      safeWord,
    }),
    [targetLocale, largeText, senderName, trustedContact, trustedPhone, safeWord]
  );

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://scamshield.a-mulher-do-padre-fun.workers.dev";

  const setupUrl = useMemo(() => buildFamilySetupUrl(origin, setupConfig), [origin, setupConfig]);
  const targetRetail = getRetailCopy(targetLocale);
  const whatsappHref = useMemo(() => {
    const msg = targetRetail.wizard.whatsappMessage(senderName || "Family", setupUrl);
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [targetRetail, senderName, setupUrl]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(setupUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      window.prompt("Copy private setup link:", setupUrl);
    }
  }

  return (
    <div className="wizard-wrap">
      <section className="card no-print">
        <span className="eyebrow-pill">
          <HeartHandshake size={15} /> {w.eyebrow}
        </span>
        <h2 className="card-heading" style={{ marginTop: 10 }}>
          {w.title}
        </h2>
        <p className="card-sub">{w.subtitle}</p>

        <div className="wizard-grid">
          <div className="wizard-fields">
            <label className="field-group">
              <span className="field-label">{w.yourNameLabel}</span>
              <input
                type="text"
                className="text-field"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={w.yourNamePh}
              />
            </label>

            <label className="field-group">
              <span className="field-label">{w.trustedContactLabel}</span>
              <input
                type="text"
                className="text-field"
                value={trustedContact}
                onChange={(e) => setTrustedContact(e.target.value)}
                placeholder={w.trustedContactPh}
              />
            </label>

            <label className="field-group">
              <span className="field-label">{w.trustedPhoneLabel}</span>
              <input
                type="tel"
                className="text-field"
                value={trustedPhone}
                onChange={(e) => setTrustedPhone(e.target.value)}
                placeholder={w.trustedPhonePh}
              />
            </label>

            <label className="field-group">
              <span className="field-label">{w.safeWordLabel}</span>
              <input
                type="text"
                className="text-field"
                value={safeWord}
                onChange={(e) => setSafeWord(e.target.value)}
                placeholder={w.safeWordPh}
              />
            </label>

            <div className="field-group">
              <span className="field-label">{w.langLabel}</span>
              <div className="lang-switcher" role="group" aria-label={w.langLabel}>
                {SUPPORTED_LOCALES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`lang-btn ${targetLocale === code ? "active" : ""}`}
                    onClick={() => setTargetLocale(code)}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={largeText}
                onChange={(e) => setLargeText(e.target.checked)}
              />
              <span>{w.largeTextToggle}</span>
            </label>

            <div className="privacy-note-box">
              <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{w.privacyNote}</span>
            </div>
          </div>

          <div className="wizard-output">
            <h3 className="wizard-step-title">{w.qrTitle}</h3>
            <p className="wizard-hint">{w.qrHint}</p>

            <div className="qr-frame">
              <QrCodeCard value={setupUrl} size={212} />
            </div>

            <div className="wizard-actions">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-full"
              >
                <Send size={18} />
                {w.whatsappBtn}
              </a>

              <button
                type="button"
                className="btn btn-secondary btn-full"
                onClick={handleCopyLink}
              >
                {copied ? <Check size={18} /> : <Copy size={18} />}
                {copied ? w.copyLinkDone : w.copyLinkBtn}
              </button>

              <div className="wizard-sub-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onPreviewParent(setupConfig)}
                >
                  <Eye size={17} />
                  {w.previewParentBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => window.print()}
                >
                  <Printer size={17} />
                  {w.printCardBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Printable 1-page large-print Fridge Safety Card */}
      <section className="fridge-card print-only-card" aria-label={targetRetail.fridgeCard.title}>
        <div className="fridge-header">
          <div>
            <h2>ScamShield · {targetRetail.fridgeCard.title}</h2>
            <p>{targetRetail.fridgeCard.subtitle}</p>
          </div>
          <QrCodeCard value={setupUrl} size={132} />
        </div>

        <div className="fridge-info-grid">
          <div className="fridge-box">
            <span className="fridge-label">{targetRetail.welcome.contactRow}</span>
            <strong className="fridge-value">
              {setupConfig.trustedContact || "_____________________"}
              {setupConfig.trustedPhone ? ` · ${setupConfig.trustedPhone}` : ""}
            </strong>
          </div>
          <div className="fridge-box">
            <span className="fridge-label">{targetRetail.welcome.safeWordRow}</span>
            <strong className="fridge-value">
              {setupConfig.safeWord || "_____________________"}
            </strong>
          </div>
        </div>

        <div className="fridge-rules">
          <h3>{targetRetail.fridgeCard.ruleTitle}</h3>
          <ol>
            {targetRetail.fridgeCard.rules.map((rule, idx) => (
              <li key={idx}>{rule}</li>
            ))}
          </ol>
        </div>

        <p className="fridge-foot">{targetRetail.fridgeCard.scanHint} {origin}</p>
      </section>
    </div>
  );
}
