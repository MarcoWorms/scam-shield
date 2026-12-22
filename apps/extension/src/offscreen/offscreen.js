import { ScamShieldEngine } from "@scamshield/core";

const engine = new ScamShieldEngine({
  modelsBaseUrl: chrome.runtime.getURL("models/"),
  wasmPaths: chrome.runtime.getURL("ort/"),
});

const readyPromise = engine.init();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== "offscreen") return false;

  (async () => {
    await readyPromise;
    if (message.type === "GET_STATUS") {
      sendResponse({ ok: true, status: engine.getStatus() });
      return;
    }
    if (message.type === "ANALYZE_TEXT") {
      const result = await engine.analyzeText(message.text || "");
      sendResponse({ ok: true, result });
      return;
    }
    sendResponse({ ok: false, error: "Unknown offscreen action" });
  })().catch((err) => {
    sendResponse({ ok: false, error: err.message });
  });

  return true;
});
