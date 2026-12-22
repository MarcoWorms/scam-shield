import { VERDICTS, detectLocale, getStrings } from "@scamshield/core";

const locale = detectLocale(navigator.language);
const strings = getStrings(locale);
const scannedNodes = new WeakSet();
let inlineEnabled = true;

chrome.storage.local.get(["inlineGuardEnabled"], (data) => {
  inlineEnabled = data.inlineGuardEnabled !== false;
  if (inlineEnabled) scanVisibleMessages();
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.inlineGuardEnabled) {
    inlineEnabled = changes.inlineGuardEnabled.newValue !== false;
  }
});

function getCandidateSelectors() {
  const host = window.location.hostname;
  if (host.includes("whatsapp.com")) {
    return ["div.message-in span.selectable-text", "[data-pre-plain-text] span.selectable-text"];
  }
  if (host.includes("mail.google.com")) {
    return ["div.a3s.aiL"];
  }
  if (host.includes("outlook.")) {
    return ["[aria-label='Message body']", "div.ReadingPaneContents"];
  }
  return [];
}

function showExplanationModal(result) {
  const existing = document.getElementById("scamshield-overlay");
  if (existing) existing.remove();

  const verdictCopy = strings.verdicts[result.verdict] || strings.verdicts[VERDICTS.UNCERTAIN];
  const overlay = document.createElement("div");
  overlay.id = "scamshield-overlay";
  Object.assign(overlay.style, {
    position: "fixed",
    right: "20px",
    bottom: "20px",
    zIndex: "2147483647",
    maxWidth: "380px",
    background: result.verdict === VERDICTS.LIKELY_SCAM ? "#FEF3F2" : "#FFFAEB",
    color: "#16221F",
    border: `2px solid ${result.verdict === VERDICTS.LIKELY_SCAM ? "#C81E1E" : "#C25E0A"}`,
    borderRadius: "16px",
    padding: "16px",
    boxShadow: "0 14px 36px rgba(0,0,0,0.18)",
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif",
    fontSize: "14px",
    lineHeight: "1.45",
  });

  const header = document.createElement("div");
  Object.assign(header.style, {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "10px",
  });
  const titleEl = document.createElement("strong");
  titleEl.style.fontSize = "15px";
  titleEl.textContent = `ScamShield · ${verdictCopy.title}`;
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "×";
  Object.assign(closeBtn.style, {
    border: "none",
    background: "transparent",
    fontSize: "18px",
    cursor: "pointer",
    lineHeight: "1",
  });
  closeBtn.addEventListener("click", () => overlay.remove());
  header.append(titleEl, closeBtn);
  overlay.appendChild(header);

  const summaryEl = document.createElement("p");
  summaryEl.style.margin = "6px 0 8px";
  summaryEl.textContent = verdictCopy.summary;
  overlay.appendChild(summaryEl);

  if (result.activeTactics?.length) {
    const ul = document.createElement("ul");
    ul.style.margin = "0 0 8px";
    ul.style.paddingLeft = "18px";
    for (const t of result.activeTactics) {
      const li = document.createElement("li");
      const strong = document.createElement("strong");
      strong.textContent = strings.tactics[t.id]?.label || t.id;
      li.appendChild(strong);
      ul.appendChild(li);
    }
    overlay.appendChild(ul);
  }

  const ol = document.createElement("ol");
  ol.style.margin = "0";
  ol.style.paddingLeft = "18px";
  ol.style.fontWeight = "600";
  for (const step of verdictCopy.actions) {
    const li = document.createElement("li");
    li.textContent = step;
    ol.appendChild(li);
  }
  overlay.appendChild(ol);

  const foot = document.createElement("div");
  foot.style.marginTop = "8px";
  foot.style.fontSize = "11px";
  foot.style.color = "#4B5C57";
  foot.textContent = strings.privacyBadge;
  overlay.appendChild(foot);

  document.body.appendChild(overlay);
}

function attachBadge(node, result) {
  if (node.dataset.scamshieldBadged === "1") return;
  node.dataset.scamshieldBadged = "1";

  const btn = document.createElement("button");
  btn.type = "button";
  const isHigh = result.verdict === VERDICTS.LIKELY_SCAM;
  btn.textContent = isHigh ? "ScamShield: Likely Scam — Tap for tips" : "ScamShield: Be Careful — Check";
  Object.assign(btn.style, {
    display: "inline-block",
    marginTop: "6px",
    padding: "4px 10px",
    borderRadius: "999px",
    border: `1.5px solid ${isHigh ? "#C81E1E" : "#C25E0A"}`,
    background: isHigh ? "#FEF3F2" : "#FFFAEB",
    color: isHigh ? "#991B1B" : "#8A4305",
    fontSize: "12px",
    fontWeight: "700",
    cursor: "pointer",
  });
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    showExplanationModal(result);
  });
  node.insertAdjacentElement("afterend", btn);
}

async function inspectNode(node) {
  if (!inlineEnabled || scannedNodes.has(node)) return;
  const text = (node.innerText || node.textContent || "").trim();
  if (text.length < 24) return;
  scannedNodes.add(node);

  try {
    const res = await chrome.runtime.sendMessage({ type: "ANALYZE_TEXT", text: text.slice(0, 2500) });
    if (
      res?.ok &&
      (res.result.verdict === VERDICTS.LIKELY_SCAM || res.result.verdict === VERDICTS.CAUTION)
    ) {
      attachBadge(node, res.result);
    }
  } catch {
    // Extension reloaded or context unavailable.
  }
}

function scanVisibleMessages() {
  if (!inlineEnabled) return;
  const selectors = getCandidateSelectors();
  for (const selector of selectors) {
    document.querySelectorAll(selector).forEach((node) => {
      inspectNode(node);
    });
  }
}

let scanTimer = null;
const observer = new MutationObserver(() => {
  if (!inlineEnabled) return;
  if (scanTimer) window.clearTimeout(scanTimer);
  scanTimer = window.setTimeout(scanVisibleMessages, 450);
});

if (document.body) {
  observer.observe(document.body, { childList: true, subtree: true });
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "SHOW_SELECTION_RESULT" && msg.result) {
    showExplanationModal(msg.result);
  }
});
