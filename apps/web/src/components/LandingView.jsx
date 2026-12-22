import React, { useState } from "react";
import {
  ArrowRight,
  HeartHandshake,
  Lock,
  MessageSquareWarning,
  Mic,
  PhoneCall,
  Play,
  ShieldCheck,
} from "lucide-react";
import VerdictCard from "./VerdictCard.jsx";
import DeviceInstallGuide from "./DeviceInstallGuide.jsx";
import { getRetailCopy } from "../utils/retailCopy.js";
import { sanitizeTelHref } from "../utils/setupLink.js";

export default function LandingView({
  engine,
  strings,
  locale,
  familyPlan,
  welcomeConfig,
  installPrompt,
  isStandalone,
  onOpenChecker,
  onOpenFamilyWizard,
}) {
  const retail = getRetailCopy(locale);
  const [demoText, setDemoText] = useState("");
  const [demoResult, setDemoResult] = useState(null);

  async function runDemo(text) {
    setDemoText(text);
    const res = await engine.analyzeText(text);
    setDemoResult(res);
  }

  if (welcomeConfig) {
    const telHref = sanitizeTelHref(welcomeConfig.trustedPhone);
    const title = welcomeConfig.senderName
      ? retail.welcome.titleNamed(welcomeConfig.senderName)
      : retail.welcome.titleGeneric;

    return (
      <div className="welcome-wrap">
        <section className="card hero-card">
          <span className="eyebrow-pill">
            <HeartHandshake size={16} /> {retail.welcome.badge}
          </span>
          <h2 className="hero-title" style={{ marginTop: 12 }}>
            {title}
          </h2>
          <p className="hero-sub">{retail.welcome.subtitle}</p>

          {(welcomeConfig.trustedContact || welcomeConfig.safeWord) && (
            <div className="welcome-saved-card">
              <strong>{retail.welcome.savedTitle}</strong>
              {welcomeConfig.trustedContact && (
                <div>
                  {retail.welcome.contactRow} <strong>{welcomeConfig.trustedContact}</strong>
                  {welcomeConfig.trustedPhone ? ` (${welcomeConfig.trustedPhone})` : ""}
                </div>
              )}
              {welcomeConfig.safeWord && (
                <div>
                  {retail.welcome.safeWordRow} <strong>{welcomeConfig.safeWord}</strong>
                </div>
              )}
              {telHref && (
                <a href={telHref} className="btn btn-primary" style={{ marginTop: 8, width: "fit-content" }}>
                  <PhoneCall size={18} />
                  {retail.callContactBtn(welcomeConfig.trustedContact || welcomeConfig.trustedPhone)}
                </a>
              )}
            </div>
          )}

          <div style={{ marginTop: 20 }}>
            <h3 className="welcome-step-heading">{retail.welcome.step1Title}</h3>
            <DeviceInstallGuide
              locale={locale}
              installPrompt={installPrompt}
              isStandalone={isStandalone}
              compact
            />
          </div>

          <div className="welcome-practice">
            <h3 className="welcome-step-heading">{retail.welcome.step2Title}</h3>
            <p className="card-sub" style={{ marginBottom: 12 }}>
              {retail.welcome.step2Sub}
            </p>
            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => runDemo(strings.message.examples[0].text)}
              >
                <Play size={18} />
                {retail.welcome.practiceBtn}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => onOpenChecker("message")}>
                {retail.welcome.openCheckerBtn}
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </section>

        {demoResult && (
          <VerdictCard
            result={demoResult}
            rawText={demoText}
            familyPlan={familyPlan}
            strings={strings}
            locale={locale}
          />
        )}
      </div>
    );
  }

  const featureIcons = [MessageSquareWarning, Mic, Lock];

  return (
    <div className="landing-wrap">
      <section className="card hero-card">
        <span className="eyebrow-pill">
          <ShieldCheck size={16} /> {retail.heroEyebrow}
        </span>
        <h2 className="hero-title">{retail.heroTitle}</h2>
        <p className="hero-sub">{retail.heroSubtitle}</p>

        <div className="hero-ctas">
          <button
            type="button"
            className="btn btn-primary btn-hero"
            onClick={() => onOpenChecker("message")}
          >
            <ShieldCheck size={21} />
            {retail.heroPrimaryCta}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-hero"
            onClick={onOpenFamilyWizard}
          >
            <HeartHandshake size={21} />
            {retail.heroSecondaryCta}
          </button>
        </div>
      </section>

      <section className="card">
        <h2 className="card-heading">{retail.tryNowHeading}</h2>
        <p className="card-sub">{retail.tryNowSub}</p>
        <div className="examples-grid">
          {strings.message.examples.map((ex) => (
            <button
              key={ex.label}
              type="button"
              className="example-chip"
              onClick={() => runDemo(ex.text)}
            >
              {ex.label}
            </button>
          ))}
        </div>
      </section>

      {demoResult && (
        <VerdictCard
          result={demoResult}
          rawText={demoText}
          familyPlan={familyPlan}
          strings={strings}
          locale={locale}
        />
      )}

      <section className="card">
        <h2 className="card-heading">{retail.featuresHeading}</h2>
        <div className="features-grid">
          {retail.features.map((feat, idx) => {
            const Icon = featureIcons[idx] || ShieldCheck;
            return (
              <div key={feat.title} className="feature-item">
                <div className="feature-icon">
                  <Icon size={22} />
                </div>
                <h3>{feat.title}</h3>
                <p>{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <DeviceInstallGuide
        locale={locale}
        installPrompt={installPrompt}
        isStandalone={isStandalone}
      />
    </div>
  );
}
