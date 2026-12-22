import React, { useEffect, useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  SUPPORTED_LOCALES,
  ScamShieldEngine,
  detectLocale,
  getStrings,
} from "@scamshield/core";
import HomeCheckView from "./components/HomeCheckView.jsx";
import FamilySetupWizard from "./components/FamilySetupWizard.jsx";
import ModelExplainerView from "./components/ModelExplainerView.jsx";
import ParentWelcomeView from "./components/ParentWelcomeView.jsx";
import {
  loadFamilyPlan,
  loadLocalArtifact,
  saveFamilyPlan,
  saveLocalArtifact,
} from "./utils/modelStore.js";
import { isStandaloneMode } from "./utils/deviceDetect.js";
import { parseFamilySetupHash } from "./utils/setupLink.js";
import { getSimpleCopy } from "./utils/retailCopy.js";

function resolveInitialState() {
  const setup = parseFamilySetupHash(window.location.hash);
  if (setup) return { page: "welcome", mode: "message", welcomeConfig: setup };

  const params = new URLSearchParams(window.location.search);
  const tab = params.get("tab");
  if (tab === "voice") return { page: "check", mode: "voice", welcomeConfig: null };
  if (tab === "parents" || tab === "family" || tab === "install") {
    return { page: "parents", mode: "message", welcomeConfig: null };
  }
  if (tab === "model" || tab === "ai") return { page: "model", mode: "message", welcomeConfig: null };
  return { page: "check", mode: "message", welcomeConfig: null };
}

export default function App() {
  const initial = useMemo(() => resolveInitialState(), []);
  const [locale, setLocale] = useState(
    () => initial.welcomeConfig?.locale || detectLocale(navigator.language)
  );
  const [largeText, setLargeText] = useState(
    () =>
      initial.welcomeConfig?.largeText ??
      localStorage.getItem("scamshield_large_text") === "1"
  );
  const [page, setPage] = useState(initial.page);
  const [checkMode, setCheckMode] = useState(initial.mode);
  const [welcomeConfig, setWelcomeConfig] = useState(initial.welcomeConfig);
  const [familyPlan, setFamilyPlan] = useState(() => {
    const existing = loadFamilyPlan();
    if (initial.welcomeConfig) {
      return {
        senderName: initial.welcomeConfig.senderName || existing.senderName,
        trustedContact: initial.welcomeConfig.trustedContact || existing.trustedContact,
        trustedPhone: initial.welcomeConfig.trustedPhone || existing.trustedPhone,
        safeWord: initial.welcomeConfig.safeWord || existing.safeWord,
      };
    }
    return existing;
  });
  const [engineStatus, setEngineStatus] = useState({
    textNeuralReady: false,
    audioNeuralReady: false,
    textModelName: null,
    audioModelName: null,
  });
  const [modelProgress, setModelProgress] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [sharedText, setSharedText] = useState("");
  const [sharedAudioFile, setSharedAudioFile] = useState(null);

  const baseUrl = import.meta.env.BASE_URL || "/";
  const engine = useMemo(
    () =>
      new ScamShieldEngine({
        modelsBaseUrl: `${baseUrl}models/`,
        wasmPaths: `${baseUrl}ort/`,
        cacheHooks: {
          load: loadLocalArtifact,
          save: saveLocalArtifact,
        },
        onProgress: (prog) => {
          setModelProgress(prog.percent >= 100 ? null : prog);
        },
      }),
    [baseUrl]
  );

  const strings = getStrings(locale);
  const copy = getSimpleCopy(locale);
  const standalone = isStandaloneMode();

  useEffect(() => {
    if (!initial.welcomeConfig) return;
    saveFamilyPlan({
      senderName: initial.welcomeConfig.senderName,
      trustedContact: initial.welcomeConfig.trustedContact,
      trustedPhone: initial.welcomeConfig.trustedPhone,
      safeWord: initial.welcomeConfig.safeWord,
    });
    if (window.location.hash.includes("setup=")) {
      window.history.replaceState({}, "", baseUrl);
    }
  }, [initial.welcomeConfig, baseUrl]);

  useEffect(() => {
    document.documentElement.classList.toggle("large-text", largeText);
    try {
      localStorage.setItem("scamshield_large_text", largeText ? "1" : "0");
    } catch {
      // Ignore storage errors.
    }
  }, [largeText]);

  useEffect(() => {
    let active = true;
    (async () => {
      let status = await engine.init();
      if (!status.textNeuralReady) {
        const savedText = await loadLocalArtifact("text_model").catch(() => null);
        if (savedText?.bytes && savedText?.tokenizer) {
          try {
            status = await engine.loadTextModelFromBuffers(
              new Uint8Array(savedText.bytes),
              savedText.tokenizer,
              { name: savedText.name || "local-text.onnx" }
            );
          } catch {
            // Keep guardrails active.
          }
        }
      }
      if (!status.audioNeuralReady) {
        const savedAudio = await loadLocalArtifact("audio_model").catch(() => null);
        if (savedAudio?.bytes) {
          try {
            status = await engine.loadAudioModelFromBuffer(new Uint8Array(savedAudio.bytes), {
              name: savedAudio.name || "local-voiceguard.onnx",
            });
          } catch {
            // Keep signal ready.
          }
        }
      }
      if (active) setEngineStatus(status);
    })();
    return () => {
      active = false;
    };
  }, [engine]);

  useEffect(() => {
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("shared") !== "1" || !("caches" in window)) return;
    (async () => {
      const shareCache = await caches.open("scamshield-share-v1");
      const audioRes = await shareCache.match(`${baseUrl}__shared_audio__`);
      if (audioRes) {
        const blob = await audioRes.blob();
        const name = decodeURIComponent(audioRes.headers.get("X-File-Name") || "shared-voice.ogg");
        setSharedAudioFile(new File([blob], name, { type: blob.type || "audio/ogg" }));
        setCheckMode("voice");
        setPage("check");
        await shareCache.delete(`${baseUrl}__shared_audio__`);
      }
      const textRes = await shareCache.match(`${baseUrl}__shared_text__`);
      if (textRes) {
        const data = await textRes.json();
        if (data?.text) {
          setSharedText(data.text);
          if (!audioRes) {
            setCheckMode("message");
            setPage("check");
          }
        }
        await shareCache.delete(`${baseUrl}__shared_text__`);
      }
      window.history.replaceState({}, "", baseUrl);
    })();
  }, [baseUrl]);

  function handleSavePlan(nextPlan) {
    setFamilyPlan(nextPlan);
    saveFamilyPlan(nextPlan);
  }

  function handlePreviewParent(config) {
    setWelcomeConfig(config);
    if (config.locale) setLocale(config.locale);
    setLargeText(Boolean(config.largeText));
    handleSavePlan({
      senderName: config.senderName,
      trustedContact: config.trustedContact,
      trustedPhone: config.trustedPhone,
      safeWord: config.safeWord,
    });
    setPage("welcome");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const shieldReady = engineStatus.textNeuralReady && engineStatus.audioNeuralReady;
  const shieldStatusText = modelProgress
    ? copy.home.shieldLoading(modelProgress.percent)
    : shieldReady
      ? copy.home.shieldReady
      : copy.home.shieldInstant;

  return (
    <div className="app-shell">
      <header className="minimal-nav no-print">
        <button
          type="button"
          className="nav-brand"
          onClick={() => {
            setWelcomeConfig(null);
            setPage("check");
          }}
        >
          <span className="nav-logo" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <span>ScamShield</span>
        </button>

        <nav className="nav-links" aria-label="Main">
          <button
            type="button"
            className={`nav-link ${page === "check" ? "active" : ""}`}
            onClick={() => setPage("check")}
          >
            {copy.nav.check}
          </button>
          <button
            type="button"
            className={`nav-link ${page === "parents" || page === "welcome" ? "active" : ""}`}
            onClick={() => {
              setWelcomeConfig(null);
              setPage("parents");
            }}
          >
            {copy.nav.parents}
          </button>
          <button
            type="button"
            className={`nav-link ${page === "model" ? "active" : ""}`}
            onClick={() => setPage("model")}
          >
            {copy.nav.model}
          </button>
        </nav>

        <div className="nav-right">
          <select
            className="lang-select"
            aria-label="Language"
            value={locale}
            onChange={(e) => setLocale(e.target.value)}
          >
            {SUPPORTED_LOCALES.map((code) => (
              <option key={code} value={code}>
                {code.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
      </header>

      <main className="main-wrap">
        {page === "check" && (
          <HomeCheckView
            engine={engine}
            strings={strings}
            locale={locale}
            familyPlan={familyPlan}
            initialMode={checkMode}
            incomingText={sharedText}
            incomingAudioFile={sharedAudioFile}
            shieldStatusText={shieldStatusText}
            shieldReady={shieldReady}
            onNavigate={(next) => {
              setPage(next);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {page === "parents" && (
          <FamilySetupWizard
            locale={locale}
            initialPlan={familyPlan}
            installPrompt={installPrompt}
            isStandalone={standalone}
            onSavePlan={handleSavePlan}
            onPreviewParent={handlePreviewParent}
          />
        )}

        {page === "welcome" && (
          <ParentWelcomeView
            engine={engine}
            strings={strings}
            locale={locale}
            welcomeConfig={welcomeConfig}
            familyPlan={familyPlan}
            installPrompt={installPrompt}
            isStandalone={standalone}
            onDone={() => {
              setWelcomeConfig(null);
              setPage("check");
            }}
          />
        )}

        {page === "model" && (
          <ModelExplainerView
            engine={engine}
            engineStatus={engineStatus}
            onEngineStatusChange={setEngineStatus}
            locale={locale}
          />
        )}
      </main>
    </div>
  );
}
