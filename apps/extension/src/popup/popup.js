import { VERDICTS, detectLocale, formatFamilySafeSummary, getStrings } from "@scamshield/core";

const locale = detectLocale(navigator.language);
const strings = getStrings(locale);

const msgEl = document.getElementById("msg");
const checkBtn = document.getElementById("check");
const voiceLink = document.getElementById("voiceLink");
const inlineLabel = document.getElementById("inlineLabel");
const resultEl = document.getElementById("result");
const inlineToggle = document.getElementById("inlineToggle");
const metaEl = document.getElementById("engineMeta");

msgEl.placeholder = strings.message.placeholder;
checkBtn.textContent = strings.message.checkBtn;
voiceLink.textContent = strings.tabs.voice;
inlineLabel.textContent =
  locale === "pt"
    ? "Proteção inline (WhatsApp Web e Gmail)"
    : locale === "es"
      ? "Protección en WhatsApp Web y Gmail"
      : "Inline guard (WhatsApp Web & Gmail)";

function renderResult(result, rawText) {
  const verdictCopy = strings.verdicts[result.verdict] || strings.verdicts[VERDICTS.UNCERTAIN];
  resultEl.className = `result show ${result.verdict}`;
  resultEl.replaceChildren();

  const h3 = document.createElement("h3");
  h3.textContent = verdictCopy.title;
  resultEl.appendChild(h3);

  const p = document.createElement("p");
  p.style.margin = "0 0 6px";
  p.textContent = verdictCopy.summary;
  resultEl.appendChild(p);

  if (result.activeTactics?.length) {
    const ul = document.createElement("ul");
    for (const t of result.activeTactics) {
      const li = document.createElement("li");
      const strong = document.createElement("strong");
      strong.textContent = strings.tactics[t.id]?.label || t.id;
      li.appendChild(strong);
      ul.appendChild(li);
    }
    resultEl.appendChild(ul);
  }

  const ol = document.createElement("ol");
  ol.style.fontWeight = "600";
  for (const step of verdictCopy.actions) {
    const li = document.createElement("li");
    li.textContent = step;
    ol.appendChild(li);
  }
  resultEl.appendChild(ol);

  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = "copy-btn";
  copyBtn.textContent = strings.shareFamilyBtn;
  copyBtn.addEventListener("click", async () => {
    const summary = formatFamilySafeSummary(rawText, result, locale);
    await navigator.clipboard.writeText(summary).catch(() => undefined);
    copyBtn.textContent = strings.shareFamilyCopied;
    window.setTimeout(() => {
      copyBtn.textContent = strings.shareFamilyBtn;
    }, 2200);
  });
  resultEl.appendChild(copyBtn);
}

checkBtn.addEventListener("click", async () => {
  const text = msgEl.value.trim();
  if (!text) return;
  checkBtn.disabled = true;
  try {
    const res = await chrome.runtime.sendMessage({ type: "ANALYZE_TEXT", text });
    if (res?.ok) renderResult(res.result, text);
  } finally {
    checkBtn.disabled = false;
  }
});

chrome.storage.local.get(["inlineGuardEnabled", "lastSelectionCheck"], (data) => {
  inlineToggle.checked = data.inlineGuardEnabled !== false;
  if (data.lastSelectionCheck?.text && Date.now() - data.lastSelectionCheck.checkedAt < 60000) {
    msgEl.value = data.lastSelectionCheck.text;
    renderResult(data.lastSelectionCheck.result, data.lastSelectionCheck.text);
  }
});

inlineToggle.addEventListener("change", () => {
  chrome.storage.local.set({ inlineGuardEnabled: inlineToggle.checked });
});

chrome.runtime
  .sendMessage({ type: "GET_STATUS" })
  .then((res) => {
    if (!res?.ok) {
      metaEl.textContent = strings.engineMode.guardrails;
      return;
    }
    const s = res.status;
    metaEl.textContent = s.textNeuralReady
      ? `${strings.engineMode.neural} (${s.textModelName})`
      : strings.engineMode.guardrails;
  })
  .catch(() => {
    metaEl.textContent = strings.engineMode.guardrails;
  });
