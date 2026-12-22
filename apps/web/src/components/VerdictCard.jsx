import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  ShieldAlert,
} from "lucide-react";
import { ENGINE_MODES, VERDICTS, formatFamilySafeSummary } from "@scamshield/core";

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

export default function VerdictCard({ result, rawText = "", strings, locale }) {
  const [copied, setCopied] = useState(false);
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
        <div>
          <h2 className="verdict-title">{displayTitle}</h2>
          <p className="verdict-summary">{summary}</p>
        </div>
      </div>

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
