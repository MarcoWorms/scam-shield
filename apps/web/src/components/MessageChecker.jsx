import React, { useEffect, useState } from "react";
import { ClipboardPaste, Eraser, ShieldCheck } from "lucide-react";
import VerdictCard from "./VerdictCard.jsx";

export default function MessageChecker({ engine, strings, locale, familyPlan, incomingText = "" }) {
  const [text, setText] = useState(incomingText);
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (incomingText) {
      setText(incomingText);
      runCheck(incomingText);
    }
  }, [incomingText]);

  async function runCheck(targetText = text) {
    const trimmed = String(targetText || "").trim();
    if (!trimmed) {
      setResult(null);
      return;
    }
    setChecking(true);
    try {
      const res = await engine.analyzeText(trimmed);
      setResult(res);
    } finally {
      setChecking(false);
    }
  }

  async function handlePaste() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setText(clip);
        await runCheck(clip);
      }
    } catch {
      const area = document.getElementById("scamshield-message-input");
      if (area) area.focus();
    }
  }

  function handleClear() {
    setText("");
    setResult(null);
  }

  return (
    <div>
      <section className="card">
        <h2 className="card-heading">{strings.message.heading}</h2>
        <p className="card-sub">{strings.message.sub}</p>

        <div className="action-row">
          <button type="button" className="btn btn-secondary" onClick={handlePaste}>
            <ClipboardPaste size={20} />
            {strings.message.pasteBtn}
          </button>
          {text && (
            <button type="button" className="btn btn-secondary" onClick={handleClear}>
              <Eraser size={20} />
              {strings.message.clearBtn}
            </button>
          )}
        </div>

        <textarea
          id="scamshield-message-input"
          className="message-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={strings.message.placeholder}
          aria-label={strings.message.heading}
        />

        <button
          type="button"
          className="btn btn-primary btn-full"
          disabled={!text.trim() || checking}
          onClick={() => runCheck(text)}
        >
          <ShieldCheck size={22} />
          {strings.message.checkBtn}
        </button>

        <div className="examples-wrap">
          <p className="examples-label">{strings.message.tryExamples}</p>
          <div className="examples-grid">
            {strings.message.examples.map((ex) => (
              <button
                key={ex.label}
                type="button"
                className="example-chip"
                onClick={() => {
                  setText(ex.text);
                  runCheck(ex.text);
                }}
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <VerdictCard result={result} rawText={text} familyPlan={familyPlan} strings={strings} locale={locale} />
    </div>
  );
}
