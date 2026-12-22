const CONTEXT_MENU_ID = "scamshield-check-selection";
let creatingOffscreen = null;

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen
      .createDocument({
        url: "offscreen.html",
        reasons: ["WORKERS"],
        justification: "Run offline ONNX scam detection locally inside the browser",
      })
      .finally(() => {
        creatingOffscreen = null;
      });
  }
  await creatingOffscreen;
}

async function queryOffscreen(payload) {
  await ensureOffscreen();
  return chrome.runtime.sendMessage({ ...payload, target: "offscreen" });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: CONTEXT_MENU_ID,
    title: "Check with ScamShield (Offline)",
    contexts: ["selection"],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_ID || !info.selectionText) return;
  const response = await queryOffscreen({ type: "ANALYZE_TEXT", text: info.selectionText });
  if (!response?.ok) return;

  await chrome.storage.local.set({
    lastSelectionCheck: {
      text: info.selectionText,
      result: response.result,
      checkedAt: Date.now(),
    },
  });

  if (tab?.id) {
    chrome.tabs.sendMessage(tab.id, {
      type: "SHOW_SELECTION_RESULT",
      text: info.selectionText,
      result: response.result,
    }).catch(() => undefined);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target === "offscreen") return false;
  if (message?.type === "ANALYZE_TEXT" || message?.type === "GET_STATUS") {
    queryOffscreen(message)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }
  return false;
});
