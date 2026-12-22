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

export default function App() {
  const [locale, setLocale] = useState(() => detectLocale(navigator.language));
  const [tab, setTab] = useState("message");
  const [engineStatus, setEngineStatus] = useState({
    textNeuralReady: false,
    audioNeuralReady: false,
    textModelName: null,
    audioModelName: null,
  });
  const [installPrompt, setInstallPrompt] = useState(null);
  const [sharedText, setSharedText] = useState("");
  const [sharedAudioFile, setSharedAudioFile] = useState(null);

  const engine = useMemo(
    () => new ScamShieldEngine({ modelsBaseUrl: "/models/", wasmPaths: "/ort/" }),
    []
  );

  const strings = getStrings(locale);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

  useEffect(() => {
    engine.init().then(setEngineStatus);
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
      </header>

      <div className="privacy-ribbon">
        <span className="privacy-left">
          <Lock size={17} />
          {strings.privacyBadge}
        </span>
        <span className="status-pills">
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
            incomingText={sharedText}
          />
        )}
        {tab === "voice" && (
          <VoiceChecker
            engine={engine}
            strings={strings}
            locale={locale}
            incomingAudioFile={sharedAudioFile}
          />
        )}
        {tab === "install" && (
          <InstallAndPrivacy
            engine={engine}
            engineStatus={engineStatus}
            onEngineStatusChange={setEngineStatus}
            installPrompt={installPrompt}
            isStandalone={isStandalone}
            strings={strings}
          />
        )}
      </main>
    </div>
  );
}
