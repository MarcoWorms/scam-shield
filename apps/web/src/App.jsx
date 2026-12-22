import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  HeartHandshake,
  Home,
  Lock,
  MessageSquareWarning,
  Mic,
  ShieldCheck,
} from "lucide-react";
import {
  SUPPORTED_LOCALES,
  ScamShieldEngine,
  detectLocale,
  getStrings,
} from "@scamshield/core";
import LandingView from "./components/LandingView.jsx";
import MessageChecker from "./components/MessageChecker.jsx";
import VoiceChecker from "./components/VoiceChecker.jsx";
import FamilySetupWizard from "./components/FamilySetupWizard.jsx";
import InstallAndPrivacy from "./components/InstallAndPrivacy.jsx";
import { loadFamilyPlan, loadLocalArtifact, saveFamilyPlan, saveLocalArtifact } from "./utils/modelStore.js";
import { isStandaloneMode } from "./utils/deviceDetect.js";
import { parseFamilySetupHash } from "./utils/setupLink.js";
import { getRetailCopy } from "./utils/retailCopy.js";

function resolveInitialState() {
  const setupFromHash = parseFamilySetupHash(window.location.hash);
  if (setupFromHash) {
    return { tab: "home", welcomeConfig: setupFromHash };
  }
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get("tab");
  if (tabParam === "voice" || tabParam === "message" || tabParam === "family" || tabParam === "home") {
    return { tab: tabParam, welcomeConfig: null };
  }
  if (tabParam === "install") {
    return { tab: "family", welcomeConfig: null };
  }
  if (params.get("shared") === "1" || isStandaloneMode()) {
    return { tab: "message", welcomeConfig: null };
  }
  return { tab: "home", welcomeConfig: null };
}

export default function App() {
  const initial = useMemo(() => resolveInitialState(), []);
  const [locale, setLocale] = useState(() => initial.welcomeConfig?.locale || detectLocale(navigator.language));
  const [largeText, setLargeText] = useState(
    () =>
      initial.welcomeConfig?.largeText ??
      localStorage.getItem("scamshield_large_text") === "1"
  );
  const [tab, setTab] = useState(initial.tab);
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

  const engine = useMemo(
    () =>
      new ScamShieldEngine({
        modelsBaseUrl: "/models/",
        wasmPaths: "/ort/",
        cacheHooks: {
          load: loadLocalArtifact,
          save: saveLocalArtifact,
        },
        onProgress: (prog) => {
          setModelProgress(prog.percent >= 100 ? null : prog);
        },
      }),
    []
  );

  const strings = getStrings(locale);
  const retail = getRetailCopy(locale);
  const standalone = isStandaloneMode();

  // Persist incoming #setup=... family profile locally and strip hash from address bar for privacy
  useEffect(() => {
    if (!initial.welcomeConfig) return;
    saveFamilyPlan({
      senderName: initial.welcomeConfig.senderName,
      trustedContact: initial.welcomeConfig.trustedContact,
      trustedPhone: initial.welcomeConfig.trustedPhone,
      safeWord: initial.welcomeConfig.safeWord,
    });
    if (window.location.hash.includes("setup=")) {
      window.history.replaceState({}, "", "/");
    }
  }, [initial.welcomeConfig]);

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
            // Keep guardrails active if saved artifact is incompatible.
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
            // Keep signal inspector active.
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
      const audioRes = await shareCache.match("/__shared_audio__");
      if (audioRes) {
        const blob = await audioRes.blob();
        const name = decodeURIComponent(audioRes.headers.get("X-File-Name") || "shared-voice.ogg");
        setSharedAudioFile(new File([blob], name, { type: blob.type || "audio/ogg" }));
        setTab("voice");
        await shareCache.delete("/__shared_audio__");
      }
      const textRes = await shareCache.match("/__shared_text__");
      if (textRes) {
        const data = await textRes.json();
        if (data?.text) {
          setSharedText(data.text);
          if (!audioRes) setTab("message");
        }
        await shareCache.delete("/__shared_text__");
      }
      window.history.replaceState({}, "", "/");
    })();
  }, []);

  function handleSaveFamilyPlan(nextPlan) {
    setFamilyPlan(nextPlan);
    saveFamilyPlan(nextPlan);
  }

  function handlePreviewParent(config) {
    setWelcomeConfig(config);
    if (config.locale) setLocale(config.locale);
    setLargeText(Boolean(config.largeText));
    handleSaveFamilyPlan({
      senderName: config.senderName,
      trustedContact: config.trustedContact,
      trustedPhone: config.trustedPhone,
      safeWord: config.safeWord,
    });
    setTab("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const shieldReady = engineStatus.textNeuralReady && engineStatus.audioNeuralReady;

  return (
    <div className="app-shell">
      <header className="topbar no-print">
        <button
          type="button"
          className="brand-lockup brand-button"
          onClick={() => {
            setWelcomeConfig(null);
            setTab("home");
          }}
        >
          <div className="brand-icon" aria-hidden="true">
            <ShieldCheck size={28} />
          </div>
          <div style={{ textAlign: "left" }}>
            <h1 className="brand-title">{strings.brandName}</h1>
            <p className="brand-sub">{strings.tagline}</p>
          </div>
        </button>

        <div className="header-controls">
          <button
            type="button"
            className={`a11y-btn ${largeText ? "active" : ""}`}
            aria-pressed={largeText}
            title={strings.largeTextLabel}
            onClick={() => setLargeText((v) => !v)}
          >
            Aa+
          </button>
          <div className="lang-switcher" role="group" aria-label="Language">
            {SUPPORTED_LOCALES.map((code) => (
              <button
                key={code}
                type="button"
                className={`lang-btn ${locale === code ? "active" : ""}`}
                onClick={() => setLocale(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="privacy-ribbon no-print">
        <span className="privacy-left">
          <Lock size={17} />
          {strings.privacyBadge}
        </span>
        <span className="status-pills">
          {modelProgress ? (
            <span className="pill">{retail.shieldStatusLoading(modelProgress.percent)}</span>
          ) : shieldReady ? (
            <span className="pill">
              <CheckCircle2 size={14} /> {retail.shieldStatusReady}
            </span>
          ) : (
            <span className="pill soft">{retail.shieldStatusBasic}</span>
          )}
        </span>
      </div>

      <nav className="tab-nav tab-nav-4 no-print" aria-label="Navigation">
        <button
          type="button"
          className={`tab-btn ${tab === "home" ? "active" : ""}`}
          onClick={() => setTab("home")}
        >
          <Home size={19} />
          {retail.navHome}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "message" ? "active" : ""}`}
          onClick={() => setTab("message")}
        >
          <MessageSquareWarning size={19} />
          {strings.tabs.message}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "voice" ? "active" : ""}`}
          onClick={() => setTab("voice")}
        >
          <Mic size={19} />
          {strings.tabs.voice}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "family" ? "active" : ""}`}
          onClick={() => setTab("family")}
        >
          <HeartHandshake size={19} />
          {retail.navFamily}
        </button>
      </nav>

      <main>
        {tab === "home" && (
          <LandingView
            engine={engine}
            strings={strings}
            locale={locale}
            familyPlan={familyPlan}
            welcomeConfig={welcomeConfig}
            installPrompt={installPrompt}
            isStandalone={standalone}
            onOpenChecker={(target) => setTab(target || "message")}
            onOpenFamilyWizard={() => setTab("family")}
          />
        )}
        {tab === "message" && (
          <MessageChecker
            engine={engine}
            strings={strings}
            locale={locale}
            familyPlan={familyPlan}
            incomingText={sharedText}
          />
        )}
        {tab === "voice" && (
          <VoiceChecker
            engine={engine}
            strings={strings}
            locale={locale}
            familyPlan={familyPlan}
            incomingAudioFile={sharedAudioFile}
          />
        )}
        {tab === "family" && (
          <>
            <FamilySetupWizard
              locale={locale}
              initialPlan={familyPlan}
              onPreviewParent={handlePreviewParent}
            />
            <InstallAndPrivacy
              engine={engine}
              engineStatus={engineStatus}
              onEngineStatusChange={setEngineStatus}
              familyPlan={familyPlan}
              onSaveFamilyPlan={handleSaveFamilyPlan}
              strings={strings}
              locale={locale}
            />
          </>
        )}
      </main>
    </div>
  );
}
