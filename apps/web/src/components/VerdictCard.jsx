import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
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
import { getSimpleCopy } from "../utils/retailCopy.js";
import { sanitizeTelHref } from "../utils/setupLink.js";

function getTone(verdict) {
  if (verdict === VERDICTS.LIKELY_SCAM) return "tone-red";
  if (verdict === VERDICTS.CAUTION) return "tone-amber";
  if (verdict === VERDICTS.SAFE_LOOKING) return "tone-green";
  return "tone-slate";
}

function VerdictIcon({ verdict }) {
  if (verdict === VERDICTS.LIKELY_SCAM) return <ShieldAlert size={24} />;
  if (verdict === VERDICTS.CAUTION) return <AlertTriangle size={24} />;
  if (verdict === VERDICTS.SAFE_LOOKING) return <CheckCircle2 size={24} />;
  return <HelpCircle size={24} />;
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

  const copy = getSimpleCopy(locale);
  const isAudio = result.kind === "audio";
  const verdictCopy = strings.verdicts[result.verdict] || strings.verdicts[VERDICTS.UNCERTAIN];
  const title =
    result.mode === ENGINE_MODES.AWAITING_AUDIO_MODEL
      ? strings.voice.awaitingModelTitle
      : isAudio
        ? verdictCopy.audioTitle
        : verdictCopy.title;

  const segments =
    !isAudio && rawText && result.evidence?.length > 0
      ? buildHighlightedSegments(rawText, result.evidence)
      : null;
  const hasHighlights = Boolean(segments && segments.some((s) => s.highlighted));

  const isWarning = result.verdict === VERDICTS.LIKELY_SCAM || result.verdict === VERDICTS.CAUTION;
  const telHref = sanitizeTelHref(familyPlan?.trustedPhone);
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  function handleToggleSpeech() {
    if (!canSpeak) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const spoken = [title, verdictCopy.actions[0], verdictCopy.actions[2]].filter(Boolean).join(". ");
    const utterance = new SpeechSynthesisUtterance(spoken);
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
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      window.prompt("Copy safe summary:", safeSummary);
    }
  }

  return (
    <section className={`verdict-card ${getTone(result.verdict)}`} aria-live="polite">
      <div className="verdict-top">
        <div className="verdict-title-row">
          <div className="verdict-icon">
            <VerdictIcon verdict={result.verdict} />
          </div>
          <h2 className="verdict-title">{title}</h2>
        </div>

        {canSpeak && (
          <button type="button" className="ghost-btn" onClick={handleToggleSpeech}>
            {speaking ? <VolumeX size={17} /> : <Volume2 size={17} />}
            {speaking ? copy.verdict.stopReading : copy.verdict.readAloud}
          </button>
        )}
      </div>

      {hasHighlights && (
        <p className="highlight-box">
          {segments.map((seg, idx) =>
            seg.highlighted ? (
              <mark key={idx} className={`highlight-mark ${seg.hard ? "hard" : "soft"}`}>
                {seg.text}
              </mark>
            ) : (
              <React.Fragment key={idx}>{seg.text}</React.Fragment>
            )
          )}
        </p>
      )}

      {!isAudio && result.activeTactics?.length > 0 && (
        <div className="tactic-pills">
          {result.activeTactics.map((item) => (
            <span key={item.id} className="tactic-pill">
              {strings.tactics[item.id]?.label || item.id}
            </span>
          ))}
        </div>
      )}

      {isAudio && audioSamples && (
        <div className="verdict-audio-block">
          <WaveformPreview samples={audioSamples} timeline={result.timeline || []} />
          {result.timeline?.length > 0 && (
            <div className="timeline-strip">
              {result.timeline.map((win) => {
                const flagged = typeof win.probability === "number" && win.probability >= 0.56;
                return (
                  <span
                    key={win.index}
                    className={`timeline-chip ${!win.voiced ? "quiet" : flagged ? "flagged" : ""}`}
                  >
                    {win.startSec.toFixed(0)}–{win.endSec.toFixed(0)}s:{" "}
                    {!win.voiced
                      ? "Quiet"
                      : typeof win.probability === "number"
                        ? `${Math.round(win.probability * 100)}% AI`
                        : "Voice"}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      <p className="verdict-advice">
        {verdictCopy.actions[0]}
        {verdictCopy.actions[2] ? ` ${verdictCopy.actions[2]}` : ""}
      </p>

      {isWarning && (telHref || familyPlan?.safeWord) && (
        <div className="verdict-family-row">
          {telHref && (
            <a href={telHref} className="btn btn-primary">
              <PhoneCall size={18} />
              {copy.verdict.callBtn(familyPlan.trustedContact || familyPlan.trustedPhone)}
            </a>
          )}
          {familyPlan?.safeWord && (
            <span className="safe-word-chip">
              {copy.verdict.safeWordPrefix} <strong>{familyPlan.safeWord}</strong>
            </span>
          )}
        </div>
      )}

      <div className="verdict-meta">
        <span>{copy.verdict.localMs(result.latencyMs ?? 0)}</span>
        {!isAudio && (
          <button type="button" className="text-link-btn" onClick={handleCopyFamily}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? copy.verdict.copied : copy.verdict.copySafe}
          </button>
        )}
      </div>
    </section>
  );
}
