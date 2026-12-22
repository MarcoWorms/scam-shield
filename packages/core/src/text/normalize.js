const ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g;

const CONFUSABLE_MAP = {
  "\u0430": "a", "\u0410": "A",
  "\u0435": "e", "\u0415": "E",
  "\u043E": "o", "\u041E": "O",
  "\u0440": "p", "\u0420": "P",
  "\u0441": "c", "\u0421": "C",
  "\u0443": "y", "\u0423": "Y",
  "\u0445": "x", "\u0425": "X",
  "\u0456": "i", "\u0406": "I",
  "\u03B1": "a", "\u03BF": "o",
  "\u03C1": "p", "\u03B5": "e",
  "\u0131": "i",
};

const URL_RE = /\b((?:https?:\/\/|www\.)[^\s<>()[\]"']+|\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|net|org|br|es|mx|ar|co|uk|de|fr|in|xyz|top|icu|click|site|online|vip|info|shop|live|buzz|cc|ly|gg|me|io|app|gov|bank)(?:\/[^\s<>()[\]"']*)?)/gi;

export function stripObfuscation(rawText = "") {
  let text = String(rawText).normalize("NFKC").replace(ZERO_WIDTH_RE, "");
  let mapped = "";
  for (const ch of text) {
    mapped += CONFUSABLE_MAP[ch] ?? ch;
  }
  return mapped.replace(/\s+/g, " ").trim();
}

export function foldDiacritics(text = "") {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function normalizeForMatching(rawText = "") {
  const cleaned = stripObfuscation(rawText);
  const folded = foldDiacritics(cleaned).toLowerCase();
  const deLeeted = folded
    .replace(/(?<=[a-z])0(?=[a-z])/g, "o")
    .replace(/(?<=[a-z])1(?=[a-z])/g, "i")
    .replace(/(?<=[a-z])3(?=[a-z])/g, "e")
    .replace(/(?<=[a-z])4(?=[a-z])/g, "a")
    .replace(/(?<=[a-z])5(?=[a-z])/g, "s")
    .replace(/(?<=[a-z])7(?=[a-z])/g, "t")
    .replace(/\b([a-z])\s+([a-z])\s+([a-z])(?:\s+([a-z]))?\b/g, (m, a, b, c, d) => {
      const joined = `${a}${b}${c}${d || ""}`;
      if (["pix", "otp", "pin", "cvv", "irs", "sms", "cpf", "ssn", "bank", "link", "code", "wire"].includes(joined)) {
        return joined;
      }
      return m;
    });
  return {
    cleaned,
    folded,
    searchable: deLeeted,
  };
}

export function extractUrls(text = "") {
  const cleaned = stripObfuscation(text);
  const matches = cleaned.match(URL_RE) || [];
  const results = [];
  const seen = new Set();
  for (const raw of matches) {
    const trimmed = raw.replace(/[.,!?;:)'"]+$/, "");
    if (!trimmed || seen.has(trimmed.toLowerCase())) continue;
    seen.add(trimmed.toLowerCase());
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(withProto);
      results.push({
        raw: trimmed,
        host: parsed.hostname.toLowerCase(),
        path: parsed.pathname.toLowerCase(),
        isIp: /^\d{1,3}(?:\.\d{1,3}){3}$/.test(parsed.hostname),
        isPunycode: parsed.hostname.includes("xn--"),
      });
    } catch {
      results.push({
        raw: trimmed,
        host: trimmed.toLowerCase(),
        path: "",
        isIp: false,
        isPunycode: trimmed.toLowerCase().includes("xn--"),
      });
    }
  }
  return results;
}

export function defangLinks(text = "") {
  return String(text).replace(URL_RE, (match) => {
    const safe = match.replace(/^http/i, "hxxp").replace(/\./g, "[.]");
    return `[LINK REMOVED: ${safe}]`;
  });
}
