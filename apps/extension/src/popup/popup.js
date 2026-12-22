import { VERDICTS, detectLocale, getStrings } from "@scamshield/core";

const locale = detectLocale(navigator.language);
const strings = getStrings(locale);

const msgEl = document.getElementById("msg");
const checkBtn = document.getElementById("check");
const resultEl = document.getElementById("result");
const inlineToggle = document.getElementById("inlineToggle");
const metaEl = document.getElementById("engineMeta");

function renderResult(result) {
  const verdictCopy = strings.verdicts[result.verdict] || strings.verdicts[VERDICTS.UNCERTAIN];
  const tactics = (result.activeTactics || [])
    .map((t) => `<li><strong>${strings.tactics[t.id]?.label || t.id}</strong></li>`)
    .join("");
  const actions = verdictCopy.actions.map((step) => `<li>${step}</li>`).join("");

  resultEl.className = `result show ${result.verdict}`;
  resultEl.innerHTML = `
    <h3>${verdictCopy.title}</h3>
    <p style="margin:0 0 6px;">${verdictCopy.summary}</p>
    ${tactics ? `<ul>${tactics}</ul>` : ""}
    <ol style="margin:6px 0 0;padding-left:18px;font-weight:600;">${actions}</ol>
  `;
}

checkBtn.addEventListener("click", async () => {
  const text = msgEl.value.trim();
  if (!text) return;
  checkBtn.disabled = true;
  try {
    const res = await chrome.runtime.sendMessage({ type: "ANALYZE_TEXT", text });
    if (res?.ok) renderResult(res.result);
  } finally {
    checkBtn.disabled = false;
  }
});

chrome.storage.local.get(["inlineGuardEnabled", "lastSelectionCheck"], (data) => {
  inlineToggle.checked = data.inlineGuardEnabled !== false;
  if (data.lastSelectionCheck?.text && Date.now() - data.lastSelectionCheck.checkedAt < 60000) {
    msgEl.value = data.lastSelectionCheck.text;
    renderResult(data.lastSelectionCheck.result);
  }
});

inlineToggle.addEventListener("change", () => {
  chrome.storage.local.set({ inlineGuardEnabled: inlineToggle.checked });
});

chrome.runtime.sendMessage({ type: "GET_STATUS" }).then((res) => {
  if (!res?.ok) {
    metaEl.textContent = "Offline guardrails active";
    return;
  }
  const s = res.status;
  metaEl.textContent = s.textNeuralReady
    ? `Offline AI Model active (${s.textModelName})`
    : "Instant multilingual guardrails active (drop ONNX model in models/ to enable full AI)";
}).catch(() => {
  metaEl.textContent = "Offline guardrails active";
});
