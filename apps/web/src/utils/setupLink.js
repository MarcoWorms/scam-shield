/**
 * Encodes/decodes a Family Setup profile strictly inside the URL hash (#setup=...).
 * Hash fragments are never transmitted to servers by browsers, keeping family names,
 * phone numbers, and safe words 100% private.
 */

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64) {
  const padded = b64.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function buildFamilySetupUrl(origin, config) {
  const payload = {
    v: 1,
    l: config.locale || "en",
    lt: config.largeText ? 1 : 0,
    s: String(config.senderName || "").trim().slice(0, 48),
    c: String(config.trustedContact || "").trim().slice(0, 64),
    p: String(config.trustedPhone || "").trim().slice(0, 32),
    w: String(config.safeWord || "").trim().slice(0, 64),
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  return `${origin}/#setup=${encoded}`;
}

export function parseFamilySetupHash(hash = "") {
  const raw = String(hash || "");
  const idx = raw.indexOf("setup=");
  if (idx === -1) return null;
  const token = raw.slice(idx + 6).split("&")[0];
  if (!token || token.length > 1024) return null;
  try {
    const data = JSON.parse(fromBase64Url(token));
    if (!data || typeof data !== "object") return null;
    return {
      locale: ["en", "pt", "es"].includes(data.l) ? data.l : null,
      largeText: Boolean(data.lt),
      senderName: String(data.s || "").trim().slice(0, 48),
      trustedContact: String(data.c || "").trim().slice(0, 64),
      trustedPhone: String(data.p || "").trim().slice(0, 32),
      safeWord: String(data.w || "").trim().slice(0, 64),
    };
  } catch {
    return null;
  }
}

export function sanitizeTelHref(phone = "") {
  const cleaned = String(phone || "").replace(/[^\d+]/g, "");
  return cleaned.length >= 6 ? `tel:${cleaned}` : "";
}
