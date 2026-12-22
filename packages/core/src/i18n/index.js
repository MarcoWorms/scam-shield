import { VERDICTS } from "../taxonomy.js";
import { defangLinks } from "../text/normalize.js";

export const SUPPORTED_LOCALES = ["en", "pt", "es"];

export const STRINGS = {
  en: {
    brandName: "ScamShield",
    tagline: "Calm, 100% offline scam & AI voice checker on your device",
    privacyBadge: "Private & Offline · Nothing leaves your device",
    tabs: {
      message: "Check a Message",
      voice: "Check Voice / Call",
      install: "Install & Privacy",
    },
    message: {
      heading: "Got a suspicious message?",
      sub: "Paste an SMS, WhatsApp, or email below. ScamShield checks for manipulation tactics right here on your device.",
      placeholder: "Paste the suspicious message here...",
      pasteBtn: "Paste from Clipboard",
      checkBtn: "Check Message",
      clearBtn: "Clear",
      tryExamples: "Try a safe demo example:",
      examples: [
        {
          label: "Fake Family Emergency (EN)",
          text: "Hi Mom, my phone broke and I'm texting from a friend's number. I have an urgent bill due in 30 minutes, please wire $650 right now and don't tell Dad yet!",
        },
        {
          label: "Fake Bank OTP + Link (PT)",
          text: "CENTRAL DE SEGURANÇA: Sua conta será bloqueada hoje! Confirme agora em http://banco-seguro-verificacao.xyz e nos envie o código de 6 dígitos recebido por SMS.",
        },
        {
          label: "Fake Package Fee (ES)",
          text: "AVISO FINAL: Su paquete está retenido en aduana. Pague la tarifa hoy en bit.ly/aduana-envio-hoy o será devuelto inmediatamente.",
        },
        {
          label: "Real Security Alert (Benign)",
          text: "Your bank verification code is 492817. We will never ask for this code by phone or message. If you did not request this, simply ignore this message.",
        },
      ],
    },
    voice: {
      heading: "Check a voice note or speakerphone call",
      sub: "Drop a WhatsApp/iMessage voice note (.ogg, .m4a, .mp3, .wav) or listen to a call on speakerphone. Audio never leaves your device.",
      dropTitle: "Choose or Drop a Voice Note",
      dropSub: "Supports WhatsApp (.ogg/.opus), iMessage (.m4a), MP3, WAV",
      micStart: "Listen to Speakerphone (8s)",
      micListening: "Listening locally... keep phone near mic",
      micStop: "Stop & Check Now",
      timelineTitle: "Voice Timeline (4-second windows)",
      awaitingModelTitle: "Audio clip inspected locally — AI Voice Model ready to attach",
      awaitingModelBody:
        "Your audio was decoded and checked for signal quality 100% offline. To activate AI voice-cloning detection, drop in voiceguard_int8.onnx trained with the included Colab G4 notebook (in the Install & Privacy tab).",
      alwaysRemember: "Important reminder: Even a real human voice can still be a scammer. Always hang up and call back on a saved number.",
      warnings: {
        too_short: "Clip is very short (under 1.5s) — longer speech gives a clearer check.",
        too_quiet: "Audio is very quiet or mostly silent — turn up speakerphone or move closer.",
        clipped: "Audio is distorted/clipping — lower speakerphone volume slightly.",
      },
    },
    verdicts: {
      [VERDICTS.LIKELY_SCAM]: {
        title: "Likely a Scam — Stop & Verify",
        audioTitle: "Likely Synthetic / Cloned Voice — Stop!",
        summary: "This shows strong warning signs commonly used by scammers to rush or trick you.",
        audioSummary: "Strong synthetic voice patterns were detected in this audio.",
        actions: [
          "Do NOT send money, buy gift cards, or tap any links.",
          "Do NOT share any 6-digit SMS codes, passwords, or install remote-access apps.",
          "Hang up or close the chat, then call the person or bank back using a number you already trust.",
        ],
      },
      [VERDICTS.CAUTION]: {
        title: "Be Careful — Double-Check First",
        audioTitle: "Possible Synthetic Voice — Double-Check",
        summary: "Some red flags appeared. Pause and verify through another channel before acting.",
        audioSummary: "Some unusual voice artifacts were detected. Verify the caller independently.",
        actions: [
          "Take a breath — real emergencies and real banks let you hang up and call back.",
          "Call the person on their regular saved phone number to confirm it is really them.",
          "Never read back a one-time security code to anyone.",
        ],
      },
      [VERDICTS.UNCERTAIN]: {
        title: "Not Certain — Ask Someone You Trust",
        audioTitle: "Audio Check Unclear — Verify Independently",
        summary: "We cannot tell for sure from this alone. When in doubt, never send money or codes.",
        audioSummary: "Audio quality or signal ambiguity prevented a confident voice verdict.",
        actions: [
          "Check with a family member or call the official number on the back of your card.",
          "If this was a voice call, ask a personal question only the real person would know.",
        ],
      },
      [VERDICTS.SAFE_LOOKING]: {
        title: "No Strong Scam Signs Found",
        audioTitle: "Voice Sounds Natural",
        summary: "No obvious manipulation tactics were found — though you should still be careful if money or personal info is involved.",
        audioSummary: "No strong AI voice-cloning patterns were found in voiced segments. Remember: human scammers also use real voices.",
        actions: [
          "Still confirm independently before transferring money or sharing private info.",
        ],
      },
    },
    tactics: {
      urgency: {
        label: "Urgency / Panic Pressure",
        desc: "Tries to rush you with deadlines, threats, or emergencies so you don't stop to think.",
      },
      authority_or_impersonation: {
        label: "Impersonation / Authority",
        desc: "Claims to be a family member with a new number, a bank, police, courier, or government office.",
      },
      payment_or_transfer: {
        label: "Money or Transfer Request",
        desc: "Asks for a transfer, Pix, wire, gift card, crypto, or urgent fee.",
      },
      credential_or_otp: {
        label: "Code, Password or Remote Access",
        desc: "Asks for a 6-digit verification code, password, card PIN, seed phrase, or remote-control app.",
      },
      suspicious_link: {
        label: "Suspicious or Disguised Link",
        desc: "Uses shortened links, unusual domains, or lookalike brand addresses.",
      },
      secrecy_or_isolation: {
        label: "Secrecy / Isolation",
        desc: "Tells you not to tell family, stay on the line, or move to another chat app.",
      },
      too_good_to_be_true: {
        label: "Too Good to Be True",
        desc: "Promises unexpected prizes, guaranteed investment profits, or effortless daily pay.",
      },
    },
    shareFamilyBtn: "Copy Safe Summary for Family",
    shareFamilyCopied: "Safe summary copied (links removed)!",
    readAloudBtn: "Read Aloud",
    stopReadingBtn: "Stop Audio",
    highlightedPreview: "Risky phrases spotted in this message",
    familyPlanTitle: "Your Family Verification Plan",
    familyPlanEmpty: "Tip: Set a Family Safe Word in Install & Privacy so you always know how to verify panicked callers.",
    largeTextLabel: "Large text",
    tryVoiceSampleBtn: "Try 4s Local Test Clip",
    whyFlagged: "Why ScamShield flagged this",
    whatToDo: "What to do right now",
    engineMode: {
      neural: "Full Offline AI Model Active",
      guardrails: "Instant Multilingual Guardrails (add Colab ONNX model for full AI)",
      awaitingAudio: "Signal Guardrails Ready (add voiceguard_int8.onnx from Colab G4)",
    },
    install: {
      heading: "Install once, stays protected offline",
      pwaTitle: "Phone & Desktop App (1-Tap Install)",
      pwaDesc: "Install ScamShield to your Home Screen. Works even in airplane mode — on Android, you can tap Share directly from WhatsApp.",
      pwaBtn: "Install ScamShield App",
      pwaInstalled: "Installed on this device",
      pwaManual: "On iPhone Safari: tap Share → Add to Home Screen. On Android/Desktop Chrome: use the browser menu → Install app.",
      extTitle: "Chrome / Edge Browser Extension",
      extDesc: "Protects WhatsApp Web, Gmail, and Outlook Web right inside the page — plus right-click any text to check locally.",
      extSteps: "Load unpacked folder apps/extension/dist in chrome://extensions (Developer Mode → Load unpacked).",
      modelsTitle: "Offline AI Models (Trained on Your Colab G4)",
      modelsDesc: "Drop exported ONNX files here to test immediately in your browser, or run npm run models:install to bundle them.",
      textModelLabel: "Multilingual Text Model",
      textModelWaiting: "Instant guardrails active — attach text_scam_int8.onnx + text_tokenizer.json",
      audioModelLabel: "VoiceGuard Audio Deepfake Model",
      audioModelWaiting: "Signal inspector ready — attach voiceguard_int8.onnx",
      loadTextBtn: "Load Text ONNX + Tokenizer",
      loadAudioBtn: "Load VoiceGuard ONNX",
      privacyTitle: "Verifiable Zero-Cloud Privacy",
      privacyDesc: "Zero analytics, zero accounts, zero API keys, and zero outbound network calls during checks.",
      privacyProofPrefix: "Live browser audit:",
      privacyProofZero: "0 external servers contacted (100% same-origin)",
      familySetupTitle: "Family Safe Word & Trusted Contact (Saved Only on This Device)",
      familySetupDesc: "If a panicked caller claims to be family, ScamShield will remind you of this right inside the warning.",
      trustedContactPlaceholder: "Trusted person to call first (e.g. Maria — daughter)",
      safeWordPlaceholder: "Family safe word or question (e.g. Name of our first dog)",
      saveFamilyBtn: "Save Locally",
      savedLabel: "Saved on this device",
      removeModelBtn: "Remove",
    },
    pills: {
      textAi: "Text: AI ONNX",
      textGuard: "Text: Guardrails",
      voiceAi: "Voice: AI ONNX",
      voiceReady: "Voice: Signal Ready",
    },
  },
  pt: {
    brandName: "ScamShield",
    tagline: "Detector de golpes e voz clonada por IA — 100% offline no seu aparelho",
    privacyBadge: "Privado e Offline · Nada sai do seu celular",
    tabs: {
      message: "Checar Mensagem",
      voice: "Checar Áudio / Ligação",
      install: "Instalar e Privacidade",
    },
    message: {
      heading: "Recebeu uma mensagem suspeita?",
      sub: "Cole aqui uma mensagem de WhatsApp, SMS ou e-mail. O ScamShield analisa sinais de golpe direto no seu aparelho.",
      placeholder: "Cole a mensagem suspeita aqui...",
      pasteBtn: "Colar da Área de Transferência",
      checkBtn: "Verificar Mensagem",
      clearBtn: "Limpar",
      tryExamples: "Testar um exemplo seguro:",
      examples: [
        {
          label: "Golpe do Novo Número (PT)",
          text: "Oi mãe, meu celular quebrou e estou usando número novo. Preciso pagar uma conta urgente agora, faz um Pix de R$ 1.250 pra mim e não conta pro pai ainda, te devolvo amanhã!",
        },
        {
          label: "Falso Banco + Código SMS (PT)",
          text: "CENTRAL DE SEGURANÇA: Sua conta será bloqueada hoje! Confirme seus dados em http://banco-seguro-verificacao.xyz e envie o código de 6 dígitos recebido por SMS.",
        },
        {
          label: "Falsa Taxa de Entrega (PT)",
          text: "CORREIOS: Seu pacote foi retido na alfândega. Pague a taxa hoje em bit.ly/taxa-correios-urgente ou será devolvido imediatamente.",
        },
        {
          label: "Aviso Real de Segurança (Seguro)",
          text: "Seu código de verificação do banco é 492817. Nunca solicitamos sua senha ou este código por telefone ou WhatsApp. Se você não solicitou, ignore esta mensagem.",
        },
      ],
    },
    voice: {
      heading: "Verificar áudio do WhatsApp ou ligação",
      sub: "Envie um áudio (.ogg, .m4a, .mp3, .wav) ou coloque a ligação no viva-voz. O som nunca sai do seu aparelho.",
      dropTitle: "Escolher ou Soltar um Áudio",
      dropSub: "Aceita áudios do WhatsApp (.ogg/.opus), iPhone (.m4a), MP3 e WAV",
      micStart: "Ouvir no Viva-Voz (8s)",
      micListening: "Ouvindo localmente... aproxime o viva-voz",
      micStop: "Parar e Verificar",
      timelineTitle: "Linha do Tempo da Voz (janelas de 4s)",
      awaitingModelTitle: "Áudio verificado localmente — falta anexar o modelo de voz IA",
      awaitingModelBody:
        "O áudio foi decodificado e checado 100% offline. Para ativar a detecção neural de voz clonada, carregue o arquivo voiceguard_int8.onnx treinado no notebook Colab G4 (na aba Instalar e Privacidade).",
      alwaysRemember: "Lembrete importante: mesmo uma voz humana real pode ser um golpista. Sempre desligue e ligue de volta no número salvo.",
      warnings: {
        too_short: "Áudio muito curto (menos de 1,5s) — trechos maiores dão um resultado melhor.",
        too_quiet: "Som muito baixo ou silencioso — aumente o viva-voz ou chegue mais perto.",
        clipped: "Áudio estourado/distorcido — abaixe um pouco o volume do viva-voz.",
      },
    },
    verdicts: {
      [VERDICTS.LIKELY_SCAM]: {
        title: "Grande Chance de Golpe — Pare e Confirme",
        audioTitle: "Possível Voz Clonada por IA — Pare!",
        summary: "Esta mensagem apresenta fortes sinais usados por golpistas para apressar ou enganar você.",
        audioSummary: "Foram detectados fortes sinais de voz sintética neste áudio.",
        actions: [
          "NÃO faça Pix, transferência nem clique em links.",
          "NÃO passe códigos de 6 dígitos, senhas nem instale aplicativos de suporte remoto.",
          "Feche a conversa e ligue para a pessoa ou para o banco usando o número oficial que você já conhece.",
        ],
      },
      [VERDICTS.CAUTION]: {
        title: "Atenção — Confirme Antes de Agir",
        audioTitle: "Sinais Suspeitos na Voz — Confirme",
        summary: "Apareceram sinais de alerta. Respire fundo e confirme por outro meio antes de fazer qualquer coisa.",
        audioSummary: "O áudio apresentou características incomuns. Confirme a identidade por outro canal.",
        actions: [
          "Não tenha pressa — bancos e familiares de verdade permitem que você desligue e ligue de volta.",
          "Ligue para o número antigo e salvo da pessoa para ter certeza.",
          "Nunca leia códigos de segurança recebidos por SMS para terceiros.",
        ],
      },
      [VERDICTS.UNCERTAIN]: {
        title: "Sem Certeza — Pergunte a Alguém de Confiança",
        audioTitle: "Resultado Inconclusivo — Confirme Por Fora",
        summary: "Não dá para ter certeza só por este conteúdo. Na dúvida, não transfira dinheiro nem passe códigos.",
        audioSummary: "A qualidade do áudio ou ruído impediu uma confirmação segura.",
        actions: [
          "Mostre para um familiar de confiança ou ligue para o número no verso do seu cartão.",
          "Se for ligação, faça uma pergunta pessoal que só a pessoa de verdade saberia responder.",
        ],
      },
      [VERDICTS.SAFE_LOOKING]: {
        title: "Sem Sinais Fortes de Golpe",
        audioTitle: "Voz Parece Natural",
        summary: "Não encontramos táticas óbvias de golpe — mas sempre confirme antes de enviar dinheiro ou dados pessoais.",
        audioSummary: "Não houve sinais fortes de clonagem por IA. Lembre-se: golpistas humanos também usam voz real.",
        actions: [
          "Continue confirmando de forma independente antes de fazer qualquer pagamento.",
        ],
      },
    },
    tactics: {
      urgency: {
        label: "Pressa ou Ameaça",
        desc: "Tenta assustar ou apressar você com prazos curtos, bloqueio de conta ou emergências.",
      },
      authority_or_impersonation: {
        label: "Falsa Identidade / Autoridade",
        desc: "Finge ser filho/familiar com número novo, banco, polícia, Correios ou governo.",
      },
      payment_or_transfer: {
        label: "Pedido de Pix ou Dinheiro",
        desc: "Pede Pix, transferência, pagamento de taxa, boleto urgente ou criptomoeda.",
      },
      credential_or_otp: {
        label: "Código SMS, Senha ou Acesso Remoto",
        desc: "Pede código de 6 dígitos, senha, dados do cartão ou instalação de app remoto (AnyDesk/TeamViewer).",
      },
      suspicious_link: {
        label: "Link Suspeito ou Disfarçado",
        desc: "Usa links encurtados, domínios estranhos ou endereços parecidos com marcas famosas.",
      },
      secrecy_or_isolation: {
        label: "Pedido de Segredo / Isolamento",
        desc: "Pede para não contar à família, não desligar a chamada ou trocar de aplicativo.",
      },
      too_good_to_be_true: {
        label: "Bom Demais Para Ser Verdade",
        desc: "Promete prêmios inesperados, lucro garantido ou trabalho fácil pagando muito por dia.",
      },
    },
    shareFamilyBtn: "Copiar Resumo Seguro para Família",
    shareFamilyCopied: "Resumo seguro copiado (links removidos)!",
    readAloudBtn: "Ouvir Alerta",
    stopReadingBtn: "Parar Voz",
    highlightedPreview: "Trechos suspeitos encontrados na mensagem",
    familyPlanTitle: "Seu Combinado de Segurança Familiar",
    familyPlanEmpty: "Dica: Cadastre uma Palavra-Chave da Família na aba Instalar e Privacidade para confirmar ligações suspeitas.",
    largeTextLabel: "Letra maior",
    tryVoiceSampleBtn: "Testar Clipe Local (4s)",
    whyFlagged: "Por que o ScamShield alertou",
    whatToDo: "O que fazer agora",
    engineMode: {
      neural: "Modelo de IA Offline Ativo",
      guardrails: "Proteção Multilíngue Instantânea (adicione o ONNX do Colab para IA completa)",
      awaitingAudio: "Verificador de Sinal Pronto (adicione voiceguard_int8.onnx do Colab G4)",
    },
    install: {
      heading: "Instale uma vez, funciona sempre offline",
      pwaTitle: "App no Celular e Computador (1 Toque)",
      pwaDesc: "Adicione o ScamShield à Tela Inicial. Funciona até em modo avião — no Android você pode compartilhar direto do WhatsApp.",
      pwaBtn: "Instalar App ScamShield",
      pwaInstalled: "Instalado neste aparelho",
      pwaManual: "No iPhone (Safari): toque em Compartilhar → Adicionar à Tela de Início. No Android/Chrome: menu → Instalar app.",
      extTitle: "Extensão para Chrome / Edge",
      extDesc: "Protege WhatsApp Web, Gmail e Outlook Web direto na página, sem enviar nada para servidores.",
      extSteps: "Carregue a pasta apps/extension/dist em chrome://extensions (Modo do desenvolvedor → Carregar sem compactação).",
      modelsTitle: "Modelos de IA Offline (Treinados no Colab G4)",
      modelsDesc: "Carregue os arquivos .onnx exportados do Colab G4 aqui para testar na hora, ou rode npm run models:install.",
      textModelLabel: "Modelo Multilíngue de Texto",
      textModelWaiting: "Proteção instantânea ativa — anexe text_scam_int8.onnx + text_tokenizer.json",
      audioModelLabel: "Modelo de Voz VoiceGuard",
      audioModelWaiting: "Inspector de áudio pronto — anexe voiceguard_int8.onnx",
      loadTextBtn: "Carregar ONNX de Texto + Tokenizer",
      loadAudioBtn: "Carregar ONNX de Voz (VoiceGuard)",
      privacyTitle: "Privacidade Zero-Nuvem Verificável",
      privacyDesc: "Sem cadastro, sem telemetria, sem chave de API e zero envios para a internet durante a checagem.",
      privacyProofPrefix: "Auditoria ao vivo do navegador:",
      privacyProofZero: "0 servidores externos contatados (100% local)",
      familySetupTitle: "Palavra-Chave da Família e Contato de Confiança (Salvo Só Aqui)",
      familySetupDesc: "Se alguém ligar em pânico fingindo ser parente, o ScamShield mostra este lembrete na hora do alerta.",
      trustedContactPlaceholder: "Quem ligar primeiro (ex: Maria — filha)",
      safeWordPlaceholder: "Palavra-chave ou pergunta secreta da família",
      saveFamilyBtn: "Salvar Neste Aparelho",
      savedLabel: "Salvo localmente",
      removeModelBtn: "Remover",
    },
    pills: {
      textAi: "Texto: IA ONNX",
      textGuard: "Texto: Proteção",
      voiceAi: "Voz: IA ONNX",
      voiceReady: "Voz: Pronto",
    },
  },
  es: {
    brandName: "ScamShield",
    tagline: "Detector de estafas y voz clonada por IA — 100% sin internet en tu dispositivo",
    privacyBadge: "Privado y Offline · Nada sale de tu dispositivo",
    tabs: {
      message: "Revisar Mensaje",
      voice: "Revisar Audio / Llamada",
      install: "Instalar y Privacidad",
    },
    message: {
      heading: "¿Recibiste un mensaje sospechoso?",
      sub: "Pega un SMS, WhatsApp o correo aquí. ScamShield detecta tácticas de engaño localmente en tu dispositivo.",
      placeholder: "Pega el mensaje sospechoso aquí...",
      pasteBtn: "Pegar del Portapapeles",
      checkBtn: "Revisar Mensaje",
      clearBtn: "Borrar",
      tryExamples: "Probar un ejemplo seguro:",
      examples: [
        {
          label: "Falsa Emergencia Familiar (ES)",
          text: "Hola mamá, mi teléfono se rompió y cambié de número. Necesito pagar una deuda urgente en 20 minutos, por favor deposita ahora y no se lo digas a papá.",
        },
        {
          label: "Falsa Aduana + Enlace (ES)",
          text: "AVISO FINAL: Su paquete está retenido en aduana. Pague la tarifa hoy en bit.ly/aduana-envio-hoy o será devuelto inmediatamente.",
        },
        {
          label: "Falso Banco + Código (EN)",
          text: "URGENT: Your bank account will be locked in 15 minutes. Verify now at http://chase-secure-check.top and share the 6-digit SMS code.",
        },
        {
          label: "Alerta Real de Seguridad (Seguro)",
          text: "Tu código de verificación es 492817. Nunca te pediremos tu clave ni este código por teléfono. Si no solicitaste esto, ignora este mensaje.",
        },
      ],
    },
    voice: {
      heading: "Revisar nota de voz o llamada",
      sub: "Sube una nota de voz (.ogg, .m4a, .mp3, .wav) o escucha en altavoz. El audio nunca sale de tu dispositivo.",
      dropTitle: "Elegir o Soltar Nota de Voz",
      dropSub: "Compatible con WhatsApp (.ogg/.opus), iMessage (.m4a), MP3 y WAV",
      micStart: "Escuchar Altavoz (8s)",
      micListening: "Escuchando localmente... acerca el altavoz",
      micStop: "Detener y Revisar",
      timelineTitle: "Línea de Tiempo (ventanas de 4s)",
      awaitingModelTitle: "Audio verificado localmente — falta adjuntar el modelo de voz IA",
      awaitingModelBody:
        "El audio se decodificó 100% sin internet. Para activar la detección neural de voz clonada, carga voiceguard_int8.onnx entrenado en Colab G4 (en Instalar y Privacidad).",
      alwaysRemember: "Recuerda: incluso una voz humana real puede ser un estafador. Cuelga y vuelve a llamar al número guardado.",
      warnings: {
        too_short: "Audio muy corto (menos de 1.5s) — un clip más largo da mejor resultado.",
        too_quiet: "Audio muy bajo o silencioso — sube el altavoz o acércalo más.",
        clipped: "Audio saturado — baja un poco el volumen del altavoz.",
      },
    },
    verdicts: {
      [VERDICTS.LIKELY_SCAM]: {
        title: "Probable Estafa — Detente y Verifica",
        audioTitle: "Posible Voz Clonada por IA — ¡Detente!",
        summary: "Muestra fuertes señales usadas por estafadores para presionarte o engañarte.",
        audioSummary: "Se detectaron fuertes patrones de voz sintética en este audio.",
        actions: [
          "NO envíes dinero, tarjetas de regalo ni toques enlaces.",
          "NO compartas códigos de 6 dígitos, contraseñas ni instales apps de acceso remoto.",
          "Cuelga o cierra el chat y llama al número oficial que ya tenías guardado.",
        ],
      },
      [VERDICTS.CAUTION]: {
        title: "Ten Cuidado — Verifica Primero",
        audioTitle: "Señales Inusuales en la Voz — Verifica",
        summary: "Aparecieron señales de alerta. Verifica por otro canal antes de actuar.",
        audioSummary: "Se detectaron artefactos inusuales en la voz. Confirma por otro medio.",
        actions: [
          "Tómate una pausa — los bancos y familiares reales te permiten colgar y devolver la llamada.",
          "Llama a la persona a su número habitual guardado.",
          "Nunca dictes un código de seguridad recibido por SMS.",
        ],
      },
      [VERDICTS.UNCERTAIN]: {
        title: "Sin Certeza — Consulta a Alguien de Confianza",
        audioTitle: "Audio Poco Claro — Verifica Por Tu Cuenta",
        summary: "No podemos confirmarlo con seguridad. Ante la duda, no envíes dinero ni códigos.",
        audioSummary: "La calidad del audio impidió un veredicto seguro.",
        actions: [
          "Pregunta a un familiar de confianza o llama al número detrás de tu tarjeta.",
          "Si es una llamada, haz una pregunta personal que solo la persona real sabría.",
        ],
      },
      [VERDICTS.SAFE_LOOKING]: {
        title: "No Se Detectaron Señales Fuertes de Estafa",
        audioTitle: "La Voz Suena Natural",
        summary: "No aparecieron tácticas evidentes de engaño, pero verifica siempre si hay dinero de por medio.",
        audioSummary: "No se detectaron patrones fuertes de clonación IA. Recuerda: los estafadores humanos también usan su voz real.",
        actions: [
          "Confirma de forma independiente antes de transferir dinero o dar datos privados.",
        ],
      },
    },
    tactics: {
      urgency: {
        label: "Urgencia o Presión",
        desc: "Busca apurarte con plazos cortos, amenazas o emergencias.",
      },
      authority_or_impersonation: {
        label: "Suplantación de Identidad",
        desc: "Finge ser un familiar con número nuevo, banco, policía, aduana o gobierno.",
      },
      payment_or_transfer: {
        label: "Solicitud de Dinero",
        desc: "Pide transferencias, pagos urgentes, tarjetas de regalo o criptomonedas.",
      },
      credential_or_otp: {
        label: "Código, Contraseña o Acceso Remoto",
        desc: "Pide códigos de 6 dígitos, contraseñas o instalar apps de control remoto.",
      },
      suspicious_link: {
        label: "Enlace Sospechoso",
        desc: "Usa enlaces acortados, dominios extraños o direcciones que imitan marcas.",
      },
      secrecy_or_isolation: {
        label: "Secreto o Aislamiento",
        desc: "Pide no avisar a la familia, no colgar o cambiar a otra app de chat.",
      },
      too_good_to_be_true: {
        label: "Demasiado Bueno Para Ser Real",
        desc: "Promete premios inesperados, ganancias garantizadas o pagos fáciles diarios.",
      },
    },
    shareFamilyBtn: "Copiar Resumen Seguro para Familia",
    shareFamilyCopied: "¡Resumen seguro copiado (enlaces desactivados)!",
    readAloudBtn: "Leer en Voz Alta",
    stopReadingBtn: "Detener Voz",
    highlightedPreview: "Frases sospechosas detectadas en el mensaje",
    familyPlanTitle: "Tu Plan de Verificación Familiar",
    familyPlanEmpty: "Consejo: Configura una Palabra Clave Familiar en Instalar y Privacidad para confirmar llamadas urgentes.",
    largeTextLabel: "Texto grande",
    tryVoiceSampleBtn: "Probar Audio Local (4s)",
    whyFlagged: "Por qué ScamShield alertó",
    whatToDo: "Qué hacer ahora",
    engineMode: {
      neural: "Modelo de IA Offline Activo",
      guardrails: "Protección Multilingüe Instantánea (agrega ONNX de Colab para IA completa)",
      awaitingAudio: "Inspector de Señal Listo (agrega voiceguard_int8.onnx de Colab G4)",
    },
    install: {
      heading: "Instálalo una vez, protege sin internet",
      pwaTitle: "App Móvil y Escritorio (1 Toque)",
      pwaDesc: "Instala ScamShield en tu pantalla de inicio. Funciona incluso en modo avión.",
      pwaBtn: "Instalar App ScamShield",
      pwaInstalled: "Instalado en este dispositivo",
      pwaManual: "En iPhone Safari: Compartir → Agregar a inicio. En Android/Chrome: menú → Instalar app.",
      extTitle: "Extensión Chrome / Edge",
      extDesc: "Protege WhatsApp Web, Gmail y Outlook Web dentro de la página sin enviar datos a la nube.",
      extSteps: "Carga la carpeta apps/extension/dist en chrome://extensions (Modo desarrollador → Cargar descomprimida).",
      modelsTitle: "Modelos de IA Offline (Entrenados en Colab G4)",
      modelsDesc: "Carga tus archivos .onnx exportados de Colab G4 aquí para probarlos al instante, o ejecuta npm run models:install.",
      textModelLabel: "Modelo Multilingüe de Texto",
      textModelWaiting: "Protección instantánea activa — adjunta text_scam_int8.onnx + text_tokenizer.json",
      audioModelLabel: "Modelo de Voz VoiceGuard",
      audioModelWaiting: "Inspector de audio listo — adjunta voiceguard_int8.onnx",
      loadTextBtn: "Cargar ONNX Texto + Tokenizer",
      loadAudioBtn: "Cargar ONNX Voz (VoiceGuard)",
      privacyTitle: "Privacidad Cero-Nube Verificable",
      privacyDesc: "Sin cuentas, sin analítica y cero solicitudes salientes durante el análisis.",
      privacyProofPrefix: "Auditoría en vivo del navegador:",
      privacyProofZero: "0 servidores externos contactados (100% local)",
      familySetupTitle: "Palabra Clave Familiar y Contacto de Confianza (Solo en Este Dispositivo)",
      familySetupDesc: "Si alguien llama en pánico fingiendo ser familiar, ScamShield te recordará esto dentro de la alerta.",
      trustedContactPlaceholder: "Persona de confianza para llamar primero (ej: María)",
      safeWordPlaceholder: "Palabra clave o pregunta secreta familiar",
      saveFamilyBtn: "Guardar Localmente",
      savedLabel: "Guardado en este dispositivo",
      removeModelBtn: "Quitar",
    },
    pills: {
      textAi: "Texto: IA ONNX",
      textGuard: "Texto: Protección",
      voiceAi: "Voz: IA ONNX",
      voiceReady: "Voz: Listo",
    },
  },
};

export function detectLocale(navLang = "") {
  const lower = String(navLang || "").toLowerCase();
  if (lower.startsWith("pt")) return "pt";
  if (lower.startsWith("es")) return "es";
  return "en";
}

export function getStrings(locale = "en") {
  return STRINGS[locale] || STRINGS.en;
}

export function formatFamilySafeSummary(rawText, result, locale = "en") {
  const s = getStrings(locale);
  const v = s.verdicts[result.verdict] || s.verdicts[VERDICTS.UNCERTAIN];
  const tactics = (result.activeTactics || [])
    .map((t) => `- ${s.tactics[t.id]?.label || t.id}`)
    .join("\n");
  const safeExcerpt = defangLinks(String(rawText || "").trim()).slice(0, 360);
  return [
    `[ScamShield Check — ${v.title}]`,
    tactics ? `${s.whyFlagged}:\n${tactics}` : "",
    safeExcerpt ? `Message excerpt (links disabled):\n"${safeExcerpt}"` : "",
    "Please help me verify this before I reply or send anything.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
