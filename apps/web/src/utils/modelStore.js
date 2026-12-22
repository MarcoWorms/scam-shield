const DB_NAME = "scamshield-models-v1";
const STORE_NAME = "artifacts";

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalArtifact(key, payload) {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(payload, key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadLocalArtifact(key) {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteLocalArtifact(key) {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

const FAMILY_PLAN_KEY = "scamshield_family_plan_v1";

export function loadFamilyPlan() {
  try {
    const raw = localStorage.getItem(FAMILY_PLAN_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      senderName: parsed.senderName || "",
      trustedContact: parsed.trustedContact || "",
      trustedPhone: parsed.trustedPhone || "",
      safeWord: parsed.safeWord || "",
    };
  } catch {
    return { senderName: "", trustedContact: "", trustedPhone: "", safeWord: "" };
  }
}

export function saveFamilyPlan(plan) {
  try {
    localStorage.setItem(FAMILY_PLAN_KEY, JSON.stringify(plan));
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}
