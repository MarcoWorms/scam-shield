import React, { useEffect, useMemo, useState } from "react";
import { Download, Lock, MessageSquareWarning, Mic, ShieldCheck } from "lucide-react";
import {
  SUPPORTED_LOCALES,
  ScamShieldEngine,
  detectLocale,
  getStrings,
} from "@scamshield/core";
import MessageChecker from "./components/MessageChecker.jsx";
import VoiceChecker from "./components/VoiceChecker.jsx";
import InstallAndPrivacy from "./components/InstallAndPrivacy.jsx";
import { loadFamilyPlan, loadLocalArtifact, saveFamilyPlan, saveLocalArtifact } from "./utils/modelStore.js";

function readInitialTab() {
  const param = new URLSearchParams(window.location.search).get("tab");
  if (param === "voice" || param === "install" || param === "message") return param;
  return "message";
}

export default function App() {
  const [locale, setLocale] = useState(() => detectLocale(navigator.language));
  const [largeText, setLargeText] = useState(() => localStorage.getItem("scamshield_large_text") === "1");
  const [tab, setTab] = useState(readInitialTab);
  const [familyPlan, setFamilyPlan] = useState(() => loadFamilyPlan());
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
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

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

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-icon" aria-hidden="true">
            <ShieldCheck size={28} />
          </div>
          <div>
            <h1 className="brand-title">{strings.brandName}</h1>
            <p className="brand-sub">{strings.tagline}</p>
          </div>
        </div>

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

      <div className="privacy-ribbon">
        <span className="privacy-left">
          <Lock size={17} />
          {strings.privacyBadge}
        </span>
        <span className="status-pills">
          {modelProgress && (
            <span className="pill">
              Caching offline {modelProgress.kind === "text" ? "Text" : "Voice"} AI ({modelProgress.percent}%)
            </span>
          )}
          <span className={`pill ${engineStatus.textNeuralReady ? "" : "soft"}`}>
            {engineStatus.textNeuralReady ? strings.pills.textAi : strings.pills.textGuard}
          </span>
          <span className={`pill ${engineStatus.audioNeuralReady ? "" : "soft"}`}>
            {engineStatus.audioNeuralReady ? strings.pills.voiceAi : strings.pills.voiceReady}
          </span>
        </span>
      </div>

      <nav className="tab-nav" aria-label="Checks">
        <button
          type="button"
          className={`tab-btn ${tab === "message" ? "active" : ""}`}
          onClick={() => setTab("message")}
        >
          <MessageSquareWarning size={20} />
          {strings.tabs.message}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "voice" ? "active" : ""}`}
          onClick={() => setTab("voice")}
        >
          <Mic size={20} />
          {strings.tabs.voice}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "install" ? "active" : ""}`}
          onClick={() => setTab("install")}
        >
          <Download size={20} />
          {strings.tabs.install}
        </button>
      </nav>

      <main>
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
        {tab === "install" && (
          <InstallAndPrivacy
            engine={engine}
            engineStatus={engineStatus}
            onEngineStatusChange={setEngineStatus}
            familyPlan={familyPlan}
            onSaveFamilyPlan={handleSaveFamilyPlan}
            installPrompt={installPrompt}
            isStandalone={isStandalone}
            strings={strings}
          />
        )}
      </main>
    </div>
  );
}
