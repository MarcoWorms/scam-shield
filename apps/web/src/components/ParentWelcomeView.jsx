import React, { useState } from "react";
import { ArrowRight, PhoneCall, Play } from "lucide-react";
import DeviceInstallGuide from "./DeviceInstallGuide.jsx";
import VerdictCard from "./VerdictCard.jsx";
import { getSimpleCopy } from "../utils/retailCopy.js";
import { sanitizeTelHref } from "../utils/setupLink.js";

export default function ParentWelcomeView({
  engine,
  strings,
  locale,
  welcomeConfig,
  familyPlan,
  installPrompt,
  isStandalone,
  onDone,
}) {
  const copy = getSimpleCopy(locale);
  const p = copy.parents;
  const [practiceText, setPracticeText] = useState("");
  const [practiceResult, setPracticeResult] = useState(null);
  const telHref = sanitizeTelHref(welcomeConfig?.trustedPhone);

  async function runPractice() {
    const sample = strings.message.examples[0]?.text || "";
    setPracticeText(sample);
    const res = await engine.analyzeText(sample);
    setPracticeResult(res);
  }

  return (
    <div className="page-stack">
      <section className="page-intro">
        <h1 className="page-title">{p.welcomeTitle(welcomeConfig?.senderName)}</h1>
        <p className="page-sub">{p.welcomeSub}</p>

        {(welcomeConfig?.trustedContact || welcomeConfig?.safeWord || telHref) && (
          <div className="welcome-summary-strip">
            {telHref && (
              <a href={telHref} className="btn btn-primary">
                <PhoneCall size={17} />
                {copy.verdict.callBtn(welcomeConfig.trustedContact || welcomeConfig.trustedPhone)}
              </a>
            )}
            {welcomeConfig?.safeWord && (
              <span className="safe-word-chip">
                {copy.verdict.safeWordPrefix} <strong>{welcomeConfig.safeWord}</strong>
              </span>
            )}
          </div>
        )}
      </section>

      <DeviceInstallGuide
        locale={locale}
        installPrompt={installPrompt}
        isStandalone={isStandalone}
      />

      <section className="clean-panel" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" className="btn btn-primary" onClick={runPractice}>
          <Play size={17} /> {p.welcomePractice}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onDone}>
          {p.welcomeOpen} <ArrowRight size={17} />
        </button>
      </section>

      <VerdictCard
        result={practiceResult}
        rawText={practiceText}
        familyPlan={familyPlan}
        strings={strings}
        locale={locale}
      />
    </div>
  );
}
