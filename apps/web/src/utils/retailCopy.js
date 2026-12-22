export const RETAIL_COPY = {
  en: {
    navHome: "Overview & Setup",
    navChecker: "Open Checker",
    navFamily: "Set Up for Mom / Dad",
    shieldStatusReady: "Offline Shield Ready",
    shieldStatusLoading: (pct) => `Preparing offline protection (${pct}%)`,
    shieldStatusBasic: "Instant Shield Active",
    heroEyebrow: "Free forever · No account · Works in airplane mode",
    heroTitle: "Protect yourself — and your parents — from text scams & AI voice clones.",
    heroSubtitle:
      "Paste any suspicious WhatsApp, SMS, or email, or check a voice note and speakerphone call. Everything runs privately inside your phone — nothing is ever uploaded.",
    heroPrimaryCta: "Check a Message or Voice Now",
    heroSecondaryCta: "Set Up for Mom or Dad (2-Min Guide)",
    tryNowHeading: "See how it works in 5 seconds",
    tryNowSub: "Tap a realistic scam below to see the calm plain-language warning your family gets:",
    featuresHeading: "Built for everyday people, not tech experts",
    features: [
      {
        title: "Spots panic & impersonation traps",
        desc: "Catches fake 'Hi Mom, new number' emergencies, bank code tricks, Pix/wire demands, and disguised lookalike links across 7+ languages.",
      },
      {
        title: "Checks WhatsApp voice notes & calls",
        desc: "Drop any voice message or hold your phone near a speakerphone call to check for AI voice cloning — even over noisy phone lines.",
      },
      {
        title: "100% private — nothing leaves your phone",
        desc: "No sign-up, no tracking, no monthly fees, and no cloud servers. Once opened, it even works completely offline.",
      },
    ],
    installHeading: "Add ScamShield to your phone in 30 seconds",
    installSub: "No app store password needed. Choose the device you're holding:",
    devices: {
      ios: {
        label: "iPhone / iPad",
        badge: "Best in Safari",
        steps: [
          "Open this page in Safari (the blue compass icon).",
          "Tap the Share button (the square with an up arrow) at the bottom of your screen.",
          "Scroll down and tap 'Add to Home Screen', then tap 'Add'.",
          "That's it! Tap the green ScamShield icon anytime — even without internet.",
        ],
      },
      android: {
        label: "Android Phone",
        badge: "Works with WhatsApp Share",
        steps: [
          "Tap the 'Install ScamShield App' button below (or open Chrome's ⋮ menu → 'Install app').",
          "Tap 'Install' to place the green ScamShield icon on your Home Screen.",
          "Bonus: In WhatsApp, long-press any suspicious message or voice note → Share → ScamShield!",
        ],
      },
      desktop: {
        label: "Computer (Mac / Windows)",
        badge: "Chrome, Edge, or Brave",
        steps: [
          "Click 'Install ScamShield App' below (or the install icon in your browser's address bar) to keep it on your desktop.",
          "Or bookmark this page and check any suspicious email, SMS, or voice note anytime.",
          "Want automatic warnings inside WhatsApp Web and Gmail? Expand the browser extension guide below.",
        ],
      },
    },
    wizard: {
      eyebrow: "2-Minute Family Setup",
      title: "Set up ScamShield for your Mom, Dad, or Grandparent",
      subtitle:
        "Create a personalized, 100% private setup link and QR code. When they scan or tap it, their phone automatically saves your contact, your Family Safe Word, and Large Text mode — with zero accounts.",
      privacyNote:
        "Privacy guarantee: Names, phone numbers, and safe words stay strictly inside the link's #fragment and your parent's phone. Zero data is ever sent to any server.",
      yourNameLabel: "Your name (so they see who set this up)",
      yourNamePh: "e.g. Marco",
      trustedContactLabel: "Who should they call first to verify?",
      trustedContactPh: "e.g. Marco (Son) or Maria (Daughter)",
      trustedPhoneLabel: "Phone number for the 1-tap 'Call to Confirm' button (optional)",
      trustedPhonePh: "e.g. +1 555 019 2834",
      safeWordLabel: "Your secret Family Safe Word or Question",
      safeWordPh: "e.g. Sunflower (or: What was our first dog's name?)",
      langLabel: "Parent's preferred language",
      largeTextToggle: "Turn on Extra-Large Easy-to-Read Text automatically",
      qrTitle: "Step 2: Scan with their phone camera — or send on WhatsApp",
      qrHint: "Point their iPhone or Android camera at this code, or tap below to send the private link.",
      whatsappBtn: "Send Setup Link via WhatsApp",
      copyLinkBtn: "Copy Private Setup Link",
      copyLinkDone: "Private Setup Link Copied!",
      previewParentBtn: "Preview What Mom/Dad Will See",
      printCardBtn: "Print Fridge Safety Card",
      whatsappMessage: (sender, url) =>
        `Hi! I set up ScamShield for you — a free, private offline tool to check suspicious WhatsApp messages, links, or voice notes before replying or sending money. Tap this link to add it to your Home Screen: ${url}`,
    },
    welcome: {
      badge: "Personal Family Shield",
      titleNamed: (sender) => `${sender} set up ScamShield to help keep you safe`,
      titleGeneric: "Your personal ScamShield is ready",
      subtitle:
        "Everything is already configured on your device — free, private, and works without internet.",
      savedTitle: "Already saved privately on this device:",
      contactRow: "Call first to verify:",
      safeWordRow: "Your secret Family Safe Word:",
      step1Title: "1. Add the ScamShield icon to your Home Screen",
      step2Title: "2. Try one 10-second practice check together",
      step2Sub:
        "Tap below to test a fake scam message right now so you know exactly what a warning looks like.",
      practiceBtn: "Run 10-Second Practice Scam Check",
      openCheckerBtn: "Go Straight to ScamShield Checker",
    },
    callContactBtn: (name) => `Call ${name} to Confirm`,
    fridgeCard: {
      title: "Family Scam Safety Card",
      subtitle: "Put this on your fridge or near your phone",
      ruleTitle: "3 Golden Rules Before Sending Money or Codes",
      rules: [
        "STOP & BREATHE — Scammers create panic so you won't think. Real banks and real family always let you hang up and call back.",
        "CALL BACK ON A SAVED NUMBER — Never trust a 'new number' or panicked voice. Hang up and call them back yourself.",
        "NEVER SHARE 6-DIGIT CODES — Nobody legitimate ever needs your SMS code, password, or remote-control app.",
      ],
      scanHint: "Scan with your phone camera anytime to check a suspicious message or voice note offline:",
    },
    advancedToggle: "Advanced & Privacy Details (For Tech Helpers)",
  },
  pt: {
    navHome: "Início e Guia",
    navChecker: "Abrir Verificador",
    navFamily: "Configurar para Mãe / Pai",
    shieldStatusReady: "Proteção Offline Pronta",
    shieldStatusLoading: (pct) => `Preparando proteção offline (${pct}%)`,
    shieldStatusBasic: "Proteção Instantânea Ativa",
    heroEyebrow: "Gratuito para sempre · Sem cadastro · Funciona em modo avião",
    heroTitle: "Proteja você — e seus pais — contra golpes no WhatsApp e vozes clonadas por IA.",
    heroSubtitle:
      "Cole qualquer mensagem suspeita de WhatsApp, SMS ou e-mail, ou verifique um áudio e ligação no viva-voz. Tudo roda de forma privada dentro do celular — nada é enviado para servidores.",
    heroPrimaryCta: "Checar Mensagem ou Áudio Agora",
    heroSecondaryCta: "Configurar para Mãe ou Pai (2 min)",
    tryNowHeading: "Veja como funciona em 5 segundos",
    tryNowSub: "Toque em um golpe simulado abaixo para ver o alerta claro que sua família recebe:",
    featuresHeading: "Feito para pessoas comuns, sem termos técnicos",
    features: [
      {
        title: "Identifica golpes de pressa e número novo",
        desc: "Detecta o golpe do 'Oi mãe, troquei de número', falsas centrais de banco, pedidos urgentes de Pix, códigos SMS e links disfarçados em 7+ idiomas.",
      },
      {
        title: "Verifica áudios do WhatsApp e ligações",
        desc: "Envie um áudio recebido ou aproxime a ligação no viva-voz para checar sinais de voz clonada por IA — mesmo com compressão de celular.",
      },
      {
        title: "100% privado — nada sai do aparelho",
        desc: "Sem conta, sem login, sem mensalidade e sem nuvem. Depois de aberto, funciona até sem internet.",
      },
    ],
    installHeading: "Coloque o ScamShield no celular em 30 segundos",
    installSub: "Não precisa de senha da loja de aplicativos. Escolha o aparelho:",
    devices: {
      ios: {
        label: "iPhone / iPad",
        badge: "Usar no Safari",
        steps: [
          "Abra esta página no Safari (ícone da bússola azul).",
          "Toque no botão Compartilhar (quadrado com seta para cima) na parte de baixo da tela.",
          "Role para baixo, toque em 'Adicionar à Tela de Início' e depois em 'Adicionar'.",
          "Pronto! Toque no ícone verde do ScamShield sempre que receber algo suspeito.",
        ],
      },
      android: {
        label: "Celular Android",
        badge: "Funciona com Compartilhar do WhatsApp",
        steps: [
          "Toque no botão 'Instalar App ScamShield' abaixo (ou no menu ⋮ do Chrome → 'Instalar app').",
          "Toque em 'Instalar' para colocar o ícone verde na Tela Inicial.",
          "Dica de ouro: no WhatsApp, segure o dedo numa mensagem ou áudio suspeito → Compartilhar → ScamShield!",
        ],
      },
      desktop: {
        label: "Computador (Mac / Windows)",
        badge: "Chrome, Edge ou Brave",
        steps: [
          "Clique em 'Instalar App ScamShield' abaixo (ou no ícone de instalar na barra de endereço) para deixar no computador.",
          "Ou salve nos favoritos para checar e-mails, mensagens e áudios suspeitos a qualquer hora.",
          "Quer alertas automáticos dentro do WhatsApp Web e Gmail? Abra a opção avançada de extensão abaixo.",
        ],
      },
    },
    wizard: {
      eyebrow: "Configuração Familiar em 2 Minutos",
      title: "Configure o ScamShield para sua Mãe, Pai ou Avós",
      subtitle:
        "Crie um link e QR Code 100% privados. Quando eles apontarem a câmera ou tocarem no link, o celular já salva seu contato, a Palavra-Chave da Família e a letra grande automaticamente — sem cadastro.",
      privacyNote:
        "Garantia de privacidade: nomes, telefone e palavra-chave ficam apenas no trecho #privado do link e no celular do seu familiar. Nada passa por servidor.",
      yourNameLabel: "Seu nome (para eles saberem quem configurou)",
      yourNamePh: "ex: Marco",
      trustedContactLabel: "Para quem eles devem ligar primeiro para confirmar?",
      trustedContactPh: "ex: Marco (Filho) ou Maria (Filha)",
      trustedPhoneLabel: "Telefone para o botão de 1 toque 'Ligar para Confirmar' (opcional)",
      trustedPhonePh: "ex: +55 11 99999-8888",
      safeWordLabel: "Palavra-Chave ou Pergunta Secreta da Família",
      safeWordPh: "ex: Girassol (ou: Nome do nosso primeiro cachorro)",
      langLabel: "Idioma preferido do seu familiar",
      largeTextToggle: "Ativar Letra Grande (mais fácil de ler) automaticamente",
      qrTitle: "Passo 2: Aponte a câmera do celular deles — ou envie no WhatsApp",
      qrHint: "Use a câmera do iPhone/Android deles neste QR Code, ou toque abaixo para mandar no WhatsApp.",
      whatsappBtn: "Enviar Link de Instalação pelo WhatsApp",
      copyLinkBtn: "Copiar Link Privado",
      copyLinkDone: "Link Privado Copiado!",
      previewParentBtn: "Ver Como Vai Aparecer Para Eles",
      printCardBtn: "Imprimir Cartão de Geladeira",
      whatsappMessage: (sender, url) =>
        `Oi! Configurei o ScamShield para você — um app gratuito e 100% offline para checar mensagens, links e áudios suspeitos no WhatsApp antes de responder ou fazer Pix. Toque neste link para colocar na Tela Inicial: ${url}`,
    },
    welcome: {
      badge: "Proteção Familiar Configurada",
      titleNamed: (sender) => `${sender} configurou o ScamShield para proteger você`,
      titleGeneric: "Seu ScamShield pessoal está pronto",
      subtitle:
        "Tudo já foi salvo só neste aparelho — gratuito, privado e funciona até sem internet.",
      savedTitle: "Já salvo com segurança neste aparelho:",
      contactRow: "Ligar primeiro para confirmar:",
      safeWordRow: "Palavra-Chave Secreta da Família:",
      step1Title: "1. Coloque o ícone do ScamShield na Tela Inicial",
      step2Title: "2. Faça um teste rápido de 10 segundos",
      step2Sub:
        "Toque abaixo para testar um golpe simulado agora e ver exatamente como o alerta aparece.",
      practiceBtn: "Fazer Teste Rápido de 10 Segundos",
      openCheckerBtn: "Ir Direto Para o Verificador",
    },
    callContactBtn: (name) => `Ligar para ${name} e Confirmar`,
    fridgeCard: {
      title: "Cartão Familiar Contra Golpes",
      subtitle: "Coloque na geladeira ou perto do telefone",
      ruleTitle: "3 Regras de Ouro Antes de Fazer Pix ou Passar Códigos",
      rules: [
        "PARE E RESPIRE — Golpistas criam pânico para você não pensar. Bancos e familiares de verdade sempre deixam desligar e ligar de volta.",
        "LIGUE NO NÚMERO ANTIGO — Nunca confie em 'número novo' ou voz desesperada. Desligue e ligue para o número salvo.",
        "NUNCA PASSE CÓDIGO DE 6 DÍGITOS — Ninguém de confiança pede código SMS, senha ou aplicativo de acesso remoto.",
      ],
      scanHint: "Aponte a câmera do celular a qualquer momento para checar uma mensagem ou áudio offline:",
    },
    advancedToggle: "Detalhes Técnicos e Privacidade (Para Quem Ajuda)",
  },
  es: {
    navHome: "Inicio y Guía",
    navChecker: "Abrir Detector",
    navFamily: "Configurar para Mamá / Papá",
    shieldStatusReady: "Escudo Offline Listo",
    shieldStatusLoading: (pct) => `Preparando protección offline (${pct}%)`,
    shieldStatusBasic: "Escudo Instantáneo Activo",
    heroEyebrow: "Gratis para siempre · Sin cuenta · Funciona en modo avión",
    heroTitle: "Protégete — y protege a tus padres — de estafas por WhatsApp y voces clonadas por IA.",
    heroSubtitle:
      "Pega cualquier mensaje sospechoso de WhatsApp, SMS o correo, o revisa una nota de voz o llamada en altavoz. Todo funciona en privado dentro de tu teléfono.",
    heroPrimaryCta: "Revisar Mensaje o Voz Ahora",
    heroSecondaryCta: "Configurar para Mamá o Papá (2 min)",
    tryNowHeading: "Mira cómo funciona en 5 segundos",
    tryNowSub: "Toca una estafa de prueba abajo para ver la alerta clara que recibe tu familia:",
    featuresHeading: "Pensado para personas reales, sin jerga técnica",
    features: [
      {
        title: "Detecta trampas de urgencia y número nuevo",
        desc: "Identifica mensajes falsos de 'Hola mamá, cambié de número', bancos falsos, códigos SMS y enlaces disfrazados en 7+ idiomas.",
      },
      {
        title: "Revisa notas de voz de WhatsApp y llamadas",
        desc: "Sube cualquier nota de voz o acerca la llamada en altavoz para detectar señales de voz clonada por IA.",
      },
      {
        title: "100% privado — nada sale de tu teléfono",
        desc: "Sin registro, sin rastreo y sin servidores en la nube. Una vez abierto, funciona incluso sin internet.",
      },
    ],
    installHeading: "Pon ScamShield en tu teléfono en 30 segundos",
    installSub: "Sin contraseña de tienda de apps. Elige tu dispositivo:",
    devices: {
      ios: {
        label: "iPhone / iPad",
        badge: "Usar en Safari",
        steps: [
          "Abre esta página en Safari (el ícono de brújula azul).",
          "Toca el botón Compartir (cuadrado con flecha hacia arriba) abajo en la pantalla.",
          "Desliza y toca 'Agregar a pantalla de inicio', luego 'Agregar'.",
          "¡Listo! Toca el ícono verde de ScamShield cuando recibas algo sospechoso.",
        ],
      },
      android: {
        label: "Teléfono Android",
        badge: "Compatible con Compartir en WhatsApp",
        steps: [
          "Toca el botón 'Instalar App ScamShield' abajo (o menú ⋮ de Chrome → 'Instalar app').",
          "Toca 'Instalar' para poner el ícono verde en la pantalla de inicio.",
          "Extra: en WhatsApp, mantén presionado un mensaje o audio sospechoso → Compartir → ScamShield.",
        ],
      },
      desktop: {
        label: "Computadora (Mac / Windows)",
        badge: "Chrome, Edge o Brave",
        steps: [
          "Haz clic en 'Instalar App ScamShield' abajo (o el ícono de instalar en la barra de direcciones).",
          "O guárdalo en marcadores para revisar correos y audios sospechosos cuando lo necesites.",
          "¿Quieres alertas dentro de WhatsApp Web y Gmail? Abre las opciones avanzadas abajo.",
        ],
      },
    },
    wizard: {
      eyebrow: "Configuración Familiar en 2 Minutos",
      title: "Configura ScamShield para tu Mamá, Papá o Abuelos",
      subtitle:
        "Crea un enlace y código QR 100% privados. Al escanearlo o tocarlo, su teléfono guarda automáticamente tu contacto, la Palabra Clave Familiar y letra grande — sin crear cuentas.",
      privacyNote:
        "Garantía de privacidad: nombres, teléfono y palabra clave quedan solo en el #fragmento privado del enlace y en su dispositivo. Nunca se envían a servidores.",
      yourNameLabel: "Tu nombre (para que sepan quién lo configuró)",
      yourNamePh: "ej: Marco",
      trustedContactLabel: "¿A quién deben llamar primero para confirmar?",
      trustedContactPh: "ej: Marco (Hijo) o María (Hija)",
      trustedPhoneLabel: "Teléfono para el botón de 1 toque 'Llamar para Confirmar' (opcional)",
      trustedPhonePh: "ej: +34 600 123 456",
      safeWordLabel: "Palabra Clave o Pregunta Secreta Familiar",
      safeWordPh: "ej: Girasol (o: Nombre de nuestra primera mascota)",
      langLabel: "Idioma preferido",
      largeTextToggle: "Activar Texto Grande automáticamente",
      qrTitle: "Paso 2: Escanea con su cámara — o envíalo por WhatsApp",
      qrHint: "Apunta la cámara de su iPhone o Android a este QR, o toca abajo para compartir por WhatsApp.",
      whatsappBtn: "Enviar Enlace por WhatsApp",
      copyLinkBtn: "Copiar Enlace Privado",
      copyLinkDone: "¡Enlace Privado Copiado!",
      previewParentBtn: "Ver Cómo Lo Verán Ellos",
      printCardBtn: "Imprimir Tarjeta para la Nevera",
      whatsappMessage: (sender, url) =>
        `¡Hola! Te configuré ScamShield — una herramienta gratis y 100% offline para revisar mensajes, enlaces o notas de voz sospechosas antes de responder o transferir dinero. Toca este enlace para agregarlo a tu inicio: ${url}`,
    },
    welcome: {
      badge: "Escudo Familiar Personal",
      titleNamed: (sender) => `${sender} configuró ScamShield para cuidarte`,
      titleGeneric: "Tu ScamShield personal está listo",
      subtitle:
        "Todo quedó guardado solo en tu dispositivo — gratis, privado y funciona sin internet.",
      savedTitle: "Guardado de forma segura en este dispositivo:",
      contactRow: "Llamar primero para confirmar:",
      safeWordRow: "Tu Palabra Clave Familiar:",
      step1Title: "1. Agrega el ícono de ScamShield a tu pantalla de inicio",
      step2Title: "2. Haz una prueba rápida de 10 segundos",
      step2Sub:
        "Toca abajo para probar un mensaje falso ahora y ver cómo se ve una alerta real.",
      practiceBtn: "Hacer Prueba Rápida de 10 Segundos",
      openCheckerBtn: "Ir Directo al Detector",
    },
    callContactBtn: (name) => `Llamar a ${name} para Confirmar`,
    fridgeCard: {
      title: "Tarjeta Familiar Contra Estafas",
      subtitle: "Pégala en la nevera o junto al teléfono",
      ruleTitle: "3 Reglas de Oro Antes de Enviar Dinero o Códigos",
      rules: [
        "DETENTE Y RESPIRA — Los estafadores crean pánico para que no pienses. Los bancos y familiares reales siempre dejan colgar y devolver la llamada.",
        "DEVUELVE LA LLAMADA AL NÚMERO GUARDADO — Nunca confíes en un 'número nuevo' ni en una voz desesperada.",
        "NUNCA COMPARTAS CÓDIGOS DE 6 DÍGITOS — Nadie legítimo pide tu código SMS, contraseña o app de control remoto.",
      ],
      scanHint: "Escanea con tu cámara en cualquier momento para revisar un mensaje o audio sin internet:",
    },
    advancedToggle: "Detalles Técnicos y Privacidad (Para Ayudantes)",
  },
};

export function getRetailCopy(locale = "en") {
  return RETAIL_COPY[locale] || RETAIL_COPY.en;
}
