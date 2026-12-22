import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  HeartHandshake,
  HelpCircle,
  PhoneCall,
  ShieldAlert,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  ENGINE_MODES,
  VERDICTS,
  buildHighlightedSegments,
  formatFamilySafeSummary,
} from "@scamshield/core";
import WaveformPreview from "./WaveformPreview.jsx";
import { getRetailCopy } from "../utils/retailCopy.js";
import { sanitizeTelHref } from "../utils/setupLink.js";

function getTone(verdict) {
  if (verdict === VERDICTS.LIKELY_SCAM) return "tone-red";
  if (verdict === VERDICTS.CAUTION) return "tone-amber";
  if (verdict === VERDICTS.SAFE_LOOKING) return "tone-green";
  return "tone-slate";
}

function VerdictIcon({ verdict }) {
  if (verdict === VERDICTS.LIKELY_SCAM) return <ShieldAlert size={28} />;
  if (verdict === VERDICTS.CAUTION) return <AlertTriangle size={28} />;
  if (verdict === VERDICTS.SAFE_LOOKING) return <CheckCircle2 size={28} />;
  return <HelpCircle size={28} />;
}

const SPEECH_LANG = { en: "en-US", pt: "pt-BR", es: "es-ES" };

export default function VerdictCard({
  result,
  rawText = "",
  audioSamples = null,
  familyPlan = null,
  strings,
  locale,
}) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [result]);

  if (!result) return null;

  const isAudio = result.kind === "audio";
  const verdictCopy = strings.verdicts[result.verdict] || strings.verdicts[VERDICTS.UNCERTAIN];
  const title = isAudio ? verdictCopy.audioTitle : verdictCopy.title;
  const summary =
    result.mode === ENGINE_MODES.AWAITING_AUDIO_MODEL
      ? strings.voice.awaitingModelBody
      : isAudio
        ? verdictCopy.audioSummary
        : verdictCopy.summary;

  const displayTitle =
    result.mode === ENGINE_MODES.AWAITING_AUDIO_MODEL
      ? strings.voice.awaitingModelTitle
      : title;

  const modeLabel =
    result.mode === ENGINE_MODES.NEURAL_HYBRID
      ? strings.engineMode.neural
      : result.mode === ENGINE_MODES.AWAITING_AUDIO_MODEL
        ? strings.engineMode.awaitingAudio
        : strings.engineMode.guardrails;

  const segments =
    !isAudio && rawText && result.evidence?.length > 0
      ? buildHighlightedSegments(rawText, result.evidence)
      : null;
  const hasHighlights = Boolean(segments && segments.some((s) => s.highlighted));

  const showFamilyReminder =
    result.verdict === VERDICTS.LIKELY_SCAM || result.verdict === VERDICTS.CAUTION;
  const hasFamilyPlan = Boolean(familyPlan?.trustedContact || familyPlan?.safeWord || familyPlan?.trustedPhone);
  const telHref = sanitizeTelHref(familyPlan?.trustedPhone);
  const retail = getRetailCopy(locale);
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  function handleToggleSpeech() {
    if (!canSpeak) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const spokenText = [displayTitle, summary, ...verdictCopy.actions].join(". ");
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = SPEECH_LANG[locale] || "en-US";
    utterance.rate = 0.94;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  async function handleCopyFamily() {
    const safeSummary = formatFamilySafeSummary(rawText, result, locale);
    try {
      await navigator.clipboard.writeText(safeSummary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      window.prompt("Copy safe summary:", safeSummary);
    }
  }

  return (
    <section className={`verdict-card ${getTone(result.verdict)}`} aria-live="polite">
      <div className="verdict-header">
        <div className="verdict-icon">
          <VerdictIcon verdict={result.verdict} />
        </div>
        <div style={{ flex: 1 }}>
          <h2 className="verdict-title">{displayTitle}</h2>
          <p className="verdict-summary">{summary}</p>
        </div>
        {canSpeak && (
          <button
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={handleToggleSpeech}
          >
            {speaking ? <VolumeX size={18} /> : <Volume2 size={18} />}
            {speaking ? strings.stopReadingBtn : strings.readAloudBtn}
          </button>
        )}
      </div>

      {hasHighlights && (
        <div className="section-block">
          <h3 className="section-title">{strings.highlightedPreview}</h3>
          <p className="highlight-box">
            {segments.map((seg, idx) =>
              seg.highlighted ? (
                <mark
                  key={idx}
                  className={`highlight-mark ${seg.hard ? "hard" : "soft"}`}
                  title={strings.tactics[seg.tactic]?.label || seg.tactic || ""}
                >
                  {seg.text}
                </mark>
              ) : (
                <React.Fragment key={idx}>{seg.text}</React.Fragment>
              )
            )}
          </p>
        </div>
      )}

      {!isAudio && result.activeTactics?.length > 0 && (
        <div className="section-block">
          <h3 className="section-title">{strings.whyFlagged}</h3>
          <div className="tactic-list">
            {result.activeTactics.map((item) => {
              const info = strings.tactics[item.id];
              return (
                <div key={item.id} className="tactic-item">
                  <span className="tactic-name">{info?.label || item.id}</span>
                  <span className="tactic-desc">{info?.desc}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isAudio && audioSamples && (
        <div className="section-block">
          <WaveformPreview samples={audioSamples} timeline={result.timeline || []} />
        </div>
      )}

      {isAudio && result.quality?.warnings?.length > 0 && (
        <div className="section-block">
          <ul className="action-steps">
            {result.quality.warnings.map((w) => (
              <li key={w}>{strings.voice.warnings[w] || w}</li>
            ))}
          </ul>
        </div>
      )}

      {isAudio && result.timeline?.length > 0 && (
        <div className="section-block">
          <h3 className="section-title">{strings.voice.timelineTitle}</h3>
          <div className="timeline-grid">
            {result.timeline.map((win) => {
              const flagged = typeof win.probability === "number" && win.probability >= 0.56;
              return (
                <div
                  key={win.index}
                  className={`timeline-cell ${!win.voiced ? "quiet" : flagged ? "flagged" : ""}`}
                >
                  <strong>
                    {win.startSec.toFixed(1)}s–{win.endSec.toFixed(1)}s
                  </strong>
                  <div>
                    {!win.voiced
                      ? "Quiet"
                      : typeof win.probability === "number"
                        ? `${Math.round(win.probability * 100)}% synthetic`
                        : "Voiced ✓"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="section-block">
        <h3 className="section-title">{strings.whatToDo}</h3>
        <ol className="action-steps">
          {verdictCopy.actions.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </div>

      {showFamilyReminder && (
        <div className="family-plan-banner">
          <HeartHandshake size={22} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <strong>{strings.familyPlanTitle}</strong>
            {hasFamilyPlan ? (
              <div style={{ marginTop: 6, display: "grid", gap: 6 }}>
                {familyPlan.trustedContact && (
                  <div>
                    {retail.welcome.contactRow} <strong>{familyPlan.trustedContact}</strong>
                  </div>
                )}
                {familyPlan.safeWord && (
                  <div>
                    {retail.welcome.safeWordRow} <strong>{familyPlan.safeWord}</strong>
                  </div>
                )}
                {telHref && (
                  <a href={telHref} className="btn btn-primary call-cta-btn">
                    <PhoneCall size={18} />
                    {retail.callContactBtn(familyPlan.trustedContact || familyPlan.trustedPhone)}
                  </a>
                )}
              </div>
            ) : (
              <div style={{ marginTop: 2, fontSize: "0.92rem" }}>{strings.familyPlanEmpty}</div>
            )}
          </div>
        </div>
      )}

      <div className="verdict-footer">
        <span>
          {modeLabel}
          {typeof result.latencyMs === "number" ? ` · ${result.latencyMs} ms local` : ""}
        </span>
        {!isAudio && (
          <button type="button" className="btn btn-secondary" onClick={handleCopyFamily}>
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? strings.shareFamilyCopied : strings.shareFamilyBtn}
          </button>
        )}
      </div>
    </section>
  );
}
