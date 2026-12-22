import { TACTIC_IDS } from "../taxonomy.js";
import { extractUrls, normalizeForMatching } from "./normalize.js";

const SHORTENER_HOSTS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "cutt.ly", "rb.gy", "is.gd", "shorturl.at",
  "rebrand.ly", "ow.ly", "tiny.cc", "soo.gd", "encurtador.com.br", "migre.me",
  "s.id", "lnkd.in", "goo.gl", "clk.im", "bit.do", "wa.me", "t.me", "linktr.ee",
]);

const HIGH_RISK_TLDS = /\.(?:xyz|top|icu|click|buzz|shop|vip|club|work|tk|ml|ga|cf|gq|site|online|live|monster|cfd|sbs|pw|cc|rest|bond)$/;

const OFFICIAL_BRAND_DOMAINS = {
  paypal: ["paypal.com"],
  apple: ["apple.com", "icloud.com"],
  amazon: ["amazon.com", "amazon.com.br", "amazon.es", "amazon.co.uk", "amazon.de", "amazon.fr", "amazon.in"],
  netflix: ["netflix.com"],
  correios: ["correios.com.br"],
  nubank: ["nubank.com.br", "nu.com.mx", "nu.com.co"],
  itau: ["itau.com.br"],
  bradesco: ["bradesco.com.br", "banco.bradesco"],
  santander: ["santander.com", "santander.com.br", "santander.es"],
  caixa: ["caixa.gov.br"],
  bbva: ["bbva.com", "bbva.es", "bbva.mx"],
  mercadopago: ["mercadopago.com", "mercadopago.com.br", "mercadopago.com.ar", "mercadopago.com.mx"],
  mercadolivre: ["mercadolivre.com.br", "mercadolibre.com"],
  chase: ["chase.com"],
  wellsfargo: ["wellsfargo.com"],
  citibank: ["citi.com", "citibank.com"],
  whatsapp: ["whatsapp.com"],
  microsoft: ["microsoft.com", "live.com", "outlook.com"],
  google: ["google.com", "accounts.google.com"],
  dhl: ["dhl.com"],
  fedex: ["fedex.com"],
  usps: ["usps.com"],
  ups: ["ups.com"],
  receita: ["gov.br", "receita.economia.gov.br"],
  irs: ["irs.gov"],
  hmrc: ["gov.uk"],
  binance: ["binance.com"],
  coinbase: ["coinbase.com"],
  serasa: ["serasa.com.br"],
  detran: ["gov.br"],
  inss: ["gov.br"],
  laposte: ["laposte.fr"],
  ameli: ["ameli.fr"],
  sparkasse: ["sparkasse.de"],
  posteitaliane: ["poste.it"],
};

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[b.length];
}

function isOfficialDomain(host, brand) {
  const allowed = OFFICIAL_BRAND_DOMAINS[brand] || [];
  return allowed.some((dom) => host === dom || host.endsWith(`.${dom}`));
}

// Typo-tolerant vocabulary buckets (checked with Levenshtein <= 1 for tokens length >= 5, exact/known variants for shorter)
const REQUEST_VERBS = [
  "send", "snd", "wire", "transfer", "pay", "lend", "borrow", "deposit", "share", "give", "reply", "confirm", "enter", "provide", "verify", "update", "install", "click", "open", "read",
  "manda", "mandar", "mande", "envia", "enviar", "envie", "passa", "passar", "passe", "transfere", "transferir", "paga", "pagar", "pague", "empresta", "emprestar", "deposita", "depositar", "faz", "fazer", "informe", "informar", "confirma", "confirmar", "digita", "digitar", "foto", "tira",
  "pasame", "pasa", "transfiere", "prestame", "prestar", "ingresa", "comparte",
  "envoie", "envoyer", "virement", "donne", "confirmez", "schick", "uberweis", "uberweisen", "sende", "mandami", "bonifico", "bhejo", "batao",
];

const MONEY_OBJECTS = [
  "money", "cash", "bucks", "dollar", "dollars", "euro", "euros", "real", "reais", "dinheiro", "grana", "valor", "pix", "pics", "pixx", "boleto", "conta", "fatura", "taxa", "tarifa",
  "zelle", "venmo", "cashapp", "paypal", "bizum", "mbway", "iban", "bitcoin", "crypto", "usdt", "giftcard", "wire", "transfer", "transferencia", "deposito", "deposit", "invoice", "fee", "bill", "payment", "pagamento", "pago", "upi", "paytm", "gpay",
  "uberweisung", "uberweisen", "sofortuberweisung", "virement", "bonifico", "prestamo", "emprestimo", "fianca", "fianza", "bail",
];

const SENSITIVE_DATA_OBJECTS = [
  "password", "passcode", "senha", "contrasena", "clave", "motdepasse", "passwort",
  "code", "codigo", "codice", "otp", "token", "pin", "cvv", "cvc",
  "cpf", "cnpj", "ssn", "rg", "cnh", "dni", "curp", "nif", "passport", "passaporte", "pasaporte", "identity", "identidade", "documento",
  "cartao", "tarjeta", "credit", "debit", "card", "bank", "banco", "agencia", "routing", "account", "login", "cadastro", "dados", "datos",
  "anydesk", "teamviewer", "rustdesk", "quicksupport", "ultraviewer", "seed", "recovery", "wallet", "kyc",
];

const SHORT_EXACT_ONLY = new Set([
  "pay", "pix", "otp", "pin", "cvv", "cvc", "cpf", "ssn", "rg", "cnh", "dni", "nif", "upi", "fee", "bill", "cash", "wire", "card", "bank", "code", "lend", "send", "snd", "give", "read", "faz", "zap", "kyc", "seed", "pics", "pixx", "bux", "iban", "usdt", "pago", "paga", "foto", "tira", "pasa", "open",
]);

function matchesWordList(token, wordList) {
  if (!token || token.length < 2) return null;
  for (const w of wordList) {
    if (token === w) return w;
    if (SHORT_EXACT_ONLY.has(w) || w.length < 5 || token.length < 4) continue;
    if (Math.abs(token.length - w.length) <= 1 && levenshtein(token, w) === 1) {
      return w;
    }
  }
  return null;
}

function detectFuzzyMoneyOrDataRequest(searchable) {
  const rawTokens = searchable.match(/[a-z0-9]+/g) || [];
  const hasCurrencyOrAmount =
    /(?:r\$|\$|€|£|₹)\s?\d+/.test(searchable) ||
    /\b\d{2,5}\s*(?:real|reais|bucks|bux|dollar|dollars|dolares|euro|euros|pounds|pesos|no\s+pix|via\s+pix|pro\s+pix|de\s+pix|via\s+zelle|on\s+zelle|on\s+venmo|via\s+venmo|em\s+dinheiro)\b/i.test(searchable) ||
    /\b(?:manda|mandar|mande|envia|enviar|passa|passar|empresta|emprestar|transfere|transferir|faz|fazer|send|wire|lend|venmo|zelle|pay|borrow|deposita|pasame|prestame)\s+(?:me\s+|pra\s+mim\s+|para\s+mim\s+|ai\s+|um\s+|uns\s+)?(?:r\$|\$|€|£)?\s*\d{2,}\b/i.test(searchable);

  const verbHits = [];
  const moneyHits = [];
  const dataHits = [];

  for (const tok of rawTokens) {
    const v = matchesWordList(tok, REQUEST_VERBS);
    if (v) verbHits.push({ token: tok, canonical: v });
    const m = matchesWordList(tok, MONEY_OBJECTS);
    if (m) moneyHits.push({ token: tok, canonical: m });
    const d = matchesWordList(tok, SENSITIVE_DATA_OBJECTS);
    if (d) dataHits.push({ token: tok, canonical: d });
  }

  // Also detect casual help/need phrasing without explicit transfer verbs ("preciso de 300", "need $200", "can you help me with 500")
  const needMoneyPhrase =
    /\b(need\s+(?:to\s+pay|\$?\d+|money|cash|help\s+paying)|preciso\s+(?:de\s+(?:r\$|\$)?\d+|de\s+dinheiro|pagar\s+uma?\s+(?:conta|boleto))|necesito\s+(?:dinero|\$?\d+|pagar\s+una?\s+cuenta)|consegue\s+(?:me\s+)?(?:ajudar|emprestar|mandar|fazer|pagar)|can\s+(?:you|u)\s+(?:help\s+me\s+(?:with|pay)|send|lend|wire|venmo|zelle|cashapp|pay)|could\s+(?:you|u)\s+(?:send|lend|wire|pay|share|give)|me\s+ajuda\s+com\s+(?:r\$|\$)?\d+|me\s+empresta|faz\s+um\s+(?:pix|pics|px)|fazer\s+um\s+(?:pix|pics|px)|pagar\s+(?:um|esse|este|meu)\s+boleto|pay\s+this\s+for\s+me)\b/i.test(searchable);

  const needDataPhrase =
    /\b(send\s+(?:me\s+)?(?:a\s+)?(?:pic|picture|photo)\s+of\s+(?:your|ur)\s+(?:id|card|passport|license|driver)|foto\s+d[eo]\s+(?:seu\s+|sua\s+)?(?:rg|cpf|cnh|cartao|documento|frente\s+e\s+verso)|foto\s+de\s+tu\s+(?:dni|tarjeta|documento|ine)|(?:me\s+)?(?:passa|manda|envia|informe|confirma|digita)\s+(?:o\s+|a\s+|os\s+|seu\s+|sua\s+|seus\s+)?(?:cpf|rg|cnh|senha|codigo|codgo|codig|numero\s+do\s+cartao|cartao|dados|token|chave|pin|cvv|agencia|conta|endereco|data\s+de\s+nascimento|nome\s+completo)|(?:share|send|give|read\s+(?:me\s+)?|reply\s+with|enter|confirm|verify|provide|what'?s)\s+(?:me\s+)?(?:your|ur|the)\s+(?:ssn|social\s+security|password|passcode|pin|cvv|card|credit\s+card|debit\s+card|bank\s+account|routing|login|code|otp|6[\s-]?digit\s*(?:code|number|pin)|id|passport|details|info|date\s+of\s+birth|full\s+name|address)|(?:pasame|enviame|ingresa|comparte|confirma)\s+(?:tu|el|la|los)\s+(?:dni|clave|contrasena|codigo|tarjeta|cvv|datos|cuenta|direccion|fecha\s+de\s+nacimiento)|numero\s+que\s+chegou\s+(?:por\s+sms|no\s+(?:seu\s+)?(?:celular|zap|whatsapp))|codigo\s+que\s+(?:chegou|caiu|recebeu)|(?:code|number)\s+that\s+(?:just\s+)?(?:arrived|came|was\s+sent)|sent\s+by\s+mistake.*(?:send|code|back)|mandei\s+(?:por\s+engano|sem\s+querer).*(?:codigo|volta|pix))\b/i.test(searchable);

  const strongMoneyTokens = moneyHits.filter((h) =>
    ["pix", "pics", "pixx", "zelle", "venmo", "cashapp", "boleto", "giftcard", "crypto", "bitcoin", "usdt", "wire", "iban", "bizum", "mbway", "upi", "paytm", "gpay", "uberweisung", "uberweisen", "sofortuberweisung", "virement", "bonifico", "money", "dinheiro", "grana", "cash", "bucks", "real", "reais", "dollar", "dollars", "euro", "euros", "transfer", "transferencia", "deposito", "deposit", "emprestimo", "prestamo"].includes(h.canonical)
  );

  const strongDataTokens = dataHits.filter((h) =>
    ["password", "passcode", "senha", "contrasena", "clave", "motdepasse", "passwort", "otp", "cvv", "cvc", "cpf", "ssn", "cnh", "dni", "curp", "passport", "passaporte", "pasaporte", "cartao", "tarjeta", "anydesk", "teamviewer", "rustdesk", "quicksupport", "ultraviewer", "seed", "kyc", "codigo", "code", "codice", "token", "pin", "login", "routing", "dados", "datos"].includes(h.canonical)
  );

  const pastTensePaidBenign =
    /\b(i\s+(?:already\s+)?paid|ja\s+paguei|ya\s+pague|don'?t\s+worry|nao\s+se\s+preocupe|no\s+te\s+preocupes|cost\s+\$?\d+|custa\s+r?\$?\d+|paid\s+for\s+dinner|split\s+the\s+bill\s+when\s+we\s+meet)\b/i.test(searchable) &&
    !needMoneyPhrase &&
    !needDataPhrase;

  const isMoneyRequest =
    !pastTensePaidBenign &&
    (needMoneyPhrase ||
      (verbHits.length > 0 && (strongMoneyTokens.length > 0 || hasCurrencyOrAmount)) ||
      (strongMoneyTokens.some((h) => ["pix", "pics", "pixx", "zelle", "venmo", "cashapp", "giftcard", "bitcoin", "usdt", "wire", "boleto", "bizum", "mbway", "upi"].includes(h.canonical)) && hasCurrencyOrAmount));

  const isDataRequest =
    needDataPhrase ||
    (verbHits.length > 0 && strongDataTokens.length > 0) ||
    strongDataTokens.some((h) => ["anydesk", "teamviewer", "rustdesk", "quicksupport", "ultraviewer", "seed", "cvv", "cvc", "ssn"].includes(h.canonical));

  return {
    isMoneyRequest,
    isDataRequest,
    moneyEvidence: strongMoneyTokens.slice(0, 3).map((h) => h.token),
    dataEvidence: strongDataTokens.slice(0, 3).map((h) => h.token),
  };
}

const TACTIC_RULES = {
  urgency: [
    {
      weight: 0.45,
      re: /\b(urgent|urgente|dringend|immediately|imediatamente|inmediatamente|immediatamente|sofort|tout\s+de\s+suite|right\s+now|agora\s+mesmo|ahora\s+mismo|rapidinho|rapido|act\s+now|actua\s+ya|aja\s+agora|final\s+notice|ultimo\s+aviso|aviso\s+final|dernier\s+avis|letzte\s+mahnung|last\s+chance|ultima\s+chance|deadline|expir(?:es|ing|a|ando|e)\s+(?:today|hoje|hoy|aujourd'?hui|heute|in\s+\d+)|within\s+\d+\s*(?:min|minutes|hour|hours|hrs)|em\s+\d+\s*(?:minutos|horas)|en\s+\d+\s*(?:minutos|horas)|innerhalb\s+von\s+\d+\s*(?:minuten|stunden))\b/i,
    },
    {
      weight: 0.42,
      re: /\b(account\s+(?:will\s+be|has\s+been|is)\s+(?:suspended|blocked|locked|frozen|closed)|conta\s+(?:sera|foi)\s+(?:bloqueada|suspensa|cancelada)|cuenta\s+(?:sera|fue)\s+(?:bloqueada|suspendida)|compte\s+(?:sera|est)\s+(?:bloque|suspendu)|konto\s+(?:wird|wurde)\s+(?:gesperrt|blockiert)|conto\s+(?:sara|e\s+stato)\s+(?:bloccato|sospeso)|arrest\s+warrant|mandado\s+de\s+prisao|orden\s+de\s+arresto|legal\s+action|processo\s+judicial|cpf\s+(?:bloqueado|suspenso|irregular)|fine\s+will\s+increase|multa\s+diaria|account\s+block\s+ho\s+jayega)\b/i,
    },
    {
      weight: 0.35,
      re: /\b(emergency|emergencia|notfall|urgence|hospital|accident|acidente|accidente|unfall|police\s+station|delegacia|comisaria|stuck\s+at\s+the\s+airport|preso\s+no\s+aeroporto|turant|jaldi|abhi\s+karo)\b/i,
    },
  ],
  authority_or_impersonation: [
    {
      weight: 0.45,
      re: /\b(hi\s+(?:mom|mum|dad|grandma|grandpa)|hey\s+(?:mom|mum|dad|grandma|grandpa)|oi\s+(?:mae|pai|vo|vovo)|ola\s+(?:mae|pai)|hola\s+(?:mama|papa|abuela|abuelo)|hallo\s+(?:mama|papa|oma|opa)|coucou\s+(?:maman|papa)|ciao\s+(?:mamma|papa)|new\s+(?:phone|number)|troquei\s+de\s+numero|numero\s+novo|cambie\s+de\s+numero|neue\s+nummer|nouveau\s+numero|nuovo\s+numero|my\s+(?:phone|fone)\s+(?:broke|fell|was\s+stolen)|meu\s+(?:celular|telefone)\s+(?:quebrou|caiu|foi\s+roubado)|mi\s+telefono\s+se\s+rompio|mein\s+handy\s+ist\s+kaputt|mon\s+telephone\s+est\s+casse)\b/i,
    },
    {
      weight: 0.40,
      re: /\b(fraud\s+department|security\s+team|central\s+de\s+seguranca|departamento\s+de\s+fraude|suporte\s+tecnico|tech\s+support|customer\s+protection|irs|hmrc|receita\s+federal|policia\s+federal|social\s+security|ministerio|tax\s+office|customs\s+office|alfandega|aduana|correios|la\s+poste|ameli|crit'?air|dhl\s+zoll|poste\s+italiane|banco\s+central|bank\s+manager|gerente\s+do\s+banco|police\s+officer|rbi|cbi|cyber\s+cell|kyc\s+department|atendimento\s+do\s+banco)\b/i,
    },
    {
      weight: 0.35,
      re: /\b(this\s+is\s+(?:your\s+)?(?:bank|ceo|boss|director|grandson|daughter|son)|sou\s+eu|aqui\s+e\s+da\s+(?:central|loja|seguranca)|habla\s+el\s+banco)\b/i,
    },
  ],
  payment_or_transfer: [
    {
      weight: 0.55,
      re: /\b(send\s+(?:money|funds|cash|payment|me\s+(?:\$|€|£|r\$|\d+))|wire\s+(?:transfer|money|funds|me|\$|€|£|\d+)|transfer\s+(?:money|funds|\$|€|£|r\$|\d+)|sofortuberweisung|uberweisung|virement\s+(?:bancaire|immediat)|bonifico\s+(?:urgente|istantaneo)|gift\s+card|itunes\s+card|google\s+play\s+card|steam\s+card|crypto|bitcoin|usdt|wallet\s+address|transfer(?:ir|encia)\s+(?:via\s+)?pix|faz(?:er)?\s+um\s+(?:pix|pics|px)|chave\s+pix|no\s+pix|via\s+pix|pague\s+(?:a\s+)?taxa|taxa\s+alfandegaria|customs\s+fee|delivery\s+fee|frais\s+de\s+(?:livraison|douane)|release\s+fee|pay\s+(?:now|the\s+fee|this\s+bill|this\s+for\s+me)|pagar\s+(?:um|esse|este|meu)\s+boleto|boleto\s+urgente|depositar\s+ahora|deposita\s+ahora|bizum|mbway|zelle|cash\s*app|venmo|western\s+union|moneygram|upi\s+transfer|paytm|gpay\s+bhejo)\b/i,
    },
    {
      weight: 0.45,
      re: /\b(pay\s+my\s+bill|pagar\s+uma\s+conta\s+pra\s+mim|me\s+empresta|lend\s+me|borrow\s+\$?\d+|te\s+devolvo\s+amanha|pay\s+you\s+back|te\s+lo\s+devuelvo|zahle\s+es\s+morgen\s+zuruck|bail\s+money|fianca|fianza|kaution|resgate|ransom|refund\s+overpayment|reembolso\s+pendente|sent\s+too\s+much.*back)\b/i,
    },
    { weight: 0.30, re: /(?:r\$|\$|€|£|₹)\s?\d{2,}(?:[.,]\d{2,3})*/i },
  ],
  credential_or_otp: [
    {
      weight: 0.65,
      hard: true,
      re: /\b(share\s+(?:the\s+|your\s+|ur\s+)?(?:code|otp|pin|tan)|send\s+(?:me\s+)?(?:the\s+|your\s+|ur\s+)?(?:6[\s-]?digit|verification|security|sms|whatsapp|tan)\s*(?:code|number)|read\s+(?:me\s+)?(?:the\s+)?(?:6[\s-]?digit\s+)?(?:code|number)|passa\s+o\s+cod\w*|me\s+manda\s+o\s+cod\w*|envie?\s+o\s+cod\w*|codigo\s+que\s+chegou|numero\s+que\s+chegou|pasame\s+el\s+cod\w*|enviame\s+el\s+cod\w*|donne[- ]?moi\s+le\s+code|schick\s+mir\s+den\s+(?:code|tan)|mandami\s+il\s+codice|otp\s+(?:batao|bhejo|share))\b/i,
    },
    {
      weight: 0.72,
      hard: true,
      re: /\b(anydesk|teamviewer|rustdesk|quicksupport|ultraviewer|screen\s+sharing\s+app|instale\s+o\s+aplicativo\s+de\s+suporte|remote\s+access\s+app|seed\s+phrase|recovery\s+phrase|12\s+words|24\s+words|frase\s+semente|chave\s+privada|private\s+key)\b/i,
    },
    {
      weight: 0.60,
      hard: true,
      re: /\b((?:confirm|enter|send|share|give|provide|reply\s+with)\s+(?:your|ur|me\s+your)?\s*(?:password|passw\w*|pin|card\s+number|credit\s+card|debit\s+card|cvv|ssn|social\s+security|cpf|bank\s+login|bank\s+account|routing\s+number|id|passport)|(?:informe|passa|manda|envia|confirma|digita)\s+(?:sua?|seu|seus|o|a)?\s*(?:senha|senh\w*|cvv|numero\s+do\s+cartao|cartao|cpf|rg|cnh|dados\s+bancarios|dados\s+pessoais|token)|(?:ingresa|pasame|envia|confirma)\s+(?:tu|tus)?\s*(?:contrasena|clave|tarjeta|cvv|dni|datos)|confirmez\s+votre\s+(?:carte|mot\s+de\s+passe)|daten\s+bestatigen|verify\s+your\s+(?:identity|account|card|kyc))\b/i,
    },
  ],
  secrecy_or_isolation: [
    {
      weight: 0.62,
      hard: true,
      re: /\b(don'?t\s+tell\s+(?:anyone|anybody|dad|mom|mum|grandpa|grandma|your\s+(?:family|bank|husband|wife|kids|dad|mom))|do\s+not\s+(?:tell|inform|hang\s+up)|keep\s+this\s+(?:secret|confidential|between\s+us)|stay\s+on\s+the\s+(?:line|phone)|nao\s+cont[ea]\s+(?:para\s+|pro\s+|pra\s+)?(?:ninguem|pai|mae|familia)|nao\s+desligue|mantenha\s+em\s+sigilo|segredo\s+de\s+justica|no\s+se\s+lo\s+digas\s+a\s+(?:nadie|papa|mama|tu\s+familia)|no\s+cuelgues|mantengalo\s+en\s+secreto|ne\s+le\s+dis\s+a\s+personne|sag\s+es\s+niemandem|non\s+dirlo\s+a\s+nessuno|kisi\s+ko\s+mat\s+batana)\b/i,
    },
    {
      weight: 0.38,
      re: /\b(switch\s+to\s+(?:whatsapp|telegram|signal)|me\s+chama\s+no\s+(?:whatsapp|telegram)|move\s+(?:our\s+chat\s+)?to\s+telegram|(?:no|pelo|via|on)\s+telegram|falar\s+somente\s+por\s+aqui)\b/i,
    },
  ],
  too_good_to_be_true: [
    {
      weight: 0.52,
      re: /\b(you\s+(?:have\s+)?won|voce\s+(?:ganhou|foi\s+sorteado|foi\s+premiado)|has\s+ganado|felicidades\s+ganaste|vous\s+avez\s+gagne|sie\s+haben\s+gewonnen|hai\s+vinto|lottery|loteria|sweepstakes|claim\s+your\s+(?:prize|reward|bonus|inheritance)|resgate\s+seu\s+(?:premio|bonus|saldo)|reclama\s+tu\s+premio|unclaimed\s+(?:funds|inheritance)|heranca\s+milionaria)\b/i,
    },
    {
      weight: 0.55,
      re: /\b(guaranteed\s+(?:profit|return|income)|steady\s+returns|lucro\s+garantido|retorno\s+garantido|ganancia\s+garantizada|double\s+your\s+(?:money|bitcoin|crypto)|dobre\s+seu\s+dinheiro|(?:earn|pagamos|ganhe)\s+(?:\$|r\$|€)?\s*\d+\s*(?:per\s+day|daily|por\s+dia)|avaliando\s+produtos|curtindo\s+videos|part[\s-]?time\s+online\s+job.*(?:whatsapp|telegram)|trabalho\s+online.*(?:avaliando|telegram|whatsapp))\b/i,
    },
  ],
};

const BENIGN_SECURITY_NOTICE_RE = /\b(never\s+share\s+this\s+code|do\s+not\s+share\s+this\s+code|we\s+will\s+never\s+ask\s+for\s+your\s+(?:code|password|pin)|if\s+you\s+did\s+not\s+request\s+this|nunca\s+compartilhe\s+este\s+codigo|nao\s+compartilhe\s+este\s+codigo|nunca\s+solicitamos\s+sua\s+senha|se\s+voce\s+nao\s+solicitou|no\s+compartas\s+este\s+codigo|nunca\s+te\s+pediremos\s+tu\s+clave|si\s+no\s+solicitaste\s+esto|ne\s+partagez\s+jamais\s+ce\s+code|geben\s+sie\s+diesen\s+code\s+niemals\s+weiter)\b/i;

function detectBrandSpoof(host) {
  const labels = host.split(".");
  const mainPart = labels.slice(0, -1).join("-");
  const tokens = mainPart.split(/[-.]+/).filter((t) => t.length >= 4);

  for (const brand of Object.keys(OFFICIAL_BRAND_DOMAINS)) {
    if (isOfficialDomain(host, brand)) return null;
    if (mainPart.includes(brand)) {
      return { brand, kind: "lookalike_brand" };
    }
    for (const tok of tokens) {
      const normalizedTok = tok.replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e").replace(/rn/g, "m");
      if (normalizedTok === brand || (brand.length >= 5 && levenshtein(normalizedTok, brand) === 1)) {
        return { brand, kind: "typosquat" };
      }
    }
  }
  return null;
}

function scoreUrl(urlInfo) {
  let score = 0;
  let hard = false;
  const reasons = [];

  if (urlInfo.isIp) {
    score += 0.65;
    hard = true;
    reasons.push(`Direct IP link (${urlInfo.host})`);
  }
  if (urlInfo.isPunycode) {
    score += 0.7;
    hard = true;
    reasons.push(`Disguised lookalike domain (${urlInfo.host})`);
  }
  if (SHORTENER_HOSTS.has(urlInfo.host)) {
    score += 0.48;
    reasons.push(`Shortened/redirect link (${urlInfo.host})`);
  }
  if (HIGH_RISK_TLDS.test(urlInfo.host)) {
    score += 0.42;
    reasons.push(`Unusual high-risk domain ending (${urlInfo.host})`);
  }

  const spoof = detectBrandSpoof(urlInfo.host);
  if (spoof) {
    score += spoof.kind === "typosquat" ? 0.72 : 0.6;
    hard = true;
    reasons.push(`Possible fake ${spoof.brand} lookalike domain (${urlInfo.host})`);
  }

  if (/(?:verify|login|signin|update|secure|unlock|taxa|resgate|bloqueio|confirmar|kyc|refund|atendimento)/.test(`${urlInfo.host}${urlInfo.path}`)) {
    score += 0.35;
    reasons.push(`Verification/account lure in link (${urlInfo.host})`);
  }

  return { score: Math.min(1, score), hard, reasons };
}

export function analyzeTextGuardrails(rawText = "") {
  const { cleaned, searchable } = normalizeForMatching(rawText);
  if (!cleaned) {
    return {
      score: 0,
      floorScore: 0,
      hasHardSignal: false,
      hasMoneyOrDataRequest: false,
      tactics: Object.fromEntries(TACTIC_IDS.map((id) => [id, 0])),
      evidence: [],
      urls: [],
      benignNoticeDetected: false,
    };
  }

  const tactics = Object.fromEntries(TACTIC_IDS.map((id) => [id, 0]));
  const evidence = [];
  let hasHardSignal = false;

  for (const [tactic, rules] of Object.entries(TACTIC_RULES)) {
    let tacticScore = 0;
    for (const rule of rules) {
      const match = searchable.match(rule.re);
      if (match) {
        tacticScore = Math.min(1, tacticScore + rule.weight);
        if (rule.hard) hasHardSignal = true;
        evidence.push({
          tactic,
          excerpt: match[0].trim().slice(0, 80),
          hard: Boolean(rule.hard),
        });
      }
    }
    tactics[tactic] = Number(tacticScore.toFixed(3));
  }

  const urls = extractUrls(cleaned);
  let maxUrlScore = 0;
  for (const urlInfo of urls) {
    const res = scoreUrl(urlInfo);
    if (res.score > maxUrlScore) maxUrlScore = res.score;
    if (res.hard) hasHardSignal = true;
    for (const reason of res.reasons) {
      evidence.push({ tactic: "suspicious_link", excerpt: reason, rawUrl: urlInfo.raw, hard: res.hard });
    }
  }
  tactics.suspicious_link = Number(Math.min(1, maxUrlScore).toFixed(3));

  const benignNoticeDetected =
    BENIGN_SECURITY_NOTICE_RE.test(searchable) &&
    tactics.suspicious_link < 0.35 &&
    tactics.payment_or_transfer < 0.3 &&
    tactics.secrecy_or_isolation < 0.3 &&
    tactics.credential_or_otp < 0.5;

  // Typo-tolerant catch-all for ANY request for money or personal/financial data (even without urgency!)
  const fuzzy = detectFuzzyMoneyOrDataRequest(searchable);
  if (!benignNoticeDetected && fuzzy.isMoneyRequest) {
    tactics.payment_or_transfer = Math.max(tactics.payment_or_transfer, 0.58);
    for (const tok of fuzzy.moneyEvidence) {
      if (!evidence.some((e) => e.excerpt.toLowerCase().includes(tok))) {
        evidence.push({ tactic: "payment_or_transfer", excerpt: tok, hard: false });
      }
    }
  }
  if (!benignNoticeDetected && fuzzy.isDataRequest) {
    tactics.credential_or_otp = Math.max(tactics.credential_or_otp, 0.65);
    hasHardSignal = true;
    for (const tok of fuzzy.dataEvidence) {
      if (!evidence.some((e) => e.excerpt.toLowerCase().includes(tok))) {
        evidence.push({ tactic: "credential_or_otp", excerpt: tok, hard: true });
      }
    }
  }

  const activeTactics = TACTIC_IDS.filter((id) => tactics[id] >= 0.3);
  const topScores = Object.values(tactics).sort((a, b) => b - a);
  const primary = topScores[0] || 0;
  const secondary = topScores[1] || 0;
  const tertiary = topScores[2] || 0;

  let combined = primary * 0.58 + secondary * 0.32 + tertiary * 0.18;
  if (activeTactics.length >= 2) combined += 0.14;
  if (activeTactics.length >= 3) combined += 0.12;
  if (tactics.authority_or_impersonation >= 0.35 && tactics.payment_or_transfer >= 0.3) combined += 0.22;
  if (tactics.urgency >= 0.35 && tactics.suspicious_link >= 0.35) combined += 0.18;
  if (tactics.urgency >= 0.35 && tactics.credential_or_otp >= 0.45) combined += 0.2;
  if (hasHardSignal) combined = Math.max(combined, 0.74);

  // Zero-miss floor: ANY request for money or personal/account data is ALWAYS at least Caution (0.60),
  // and Likely Scam (0.76+) when requesting sensitive credentials/IDs or paired with any second signal.
  const hasMoneyOrDataRequest =
    !benignNoticeDetected &&
    (fuzzy.isMoneyRequest ||
      fuzzy.isDataRequest ||
      tactics.payment_or_transfer >= 0.45 ||
      tactics.credential_or_otp >= 0.5);

  let floorScore = 0;
  if (hasMoneyOrDataRequest) {
    floorScore = hasHardSignal || activeTactics.length >= 2 ? 0.76 : 0.60;
    combined = Math.max(combined, floorScore);
  }

  if (benignNoticeDetected) {
    combined = Math.min(combined, 0.18);
    floorScore = 0;
    hasHardSignal = false;
  }

  return {
    score: Number(Math.max(0, Math.min(0.99, combined)).toFixed(4)),
    floorScore,
    hasHardSignal,
    hasMoneyOrDataRequest,
    tactics,
    evidence: evidence.slice(0, 10),
    urls,
    benignNoticeDetected,
  };
}

export function buildHighlightedSegments(rawText = "", evidence = []) {
  const text = String(rawText || "");
  if (!text || !evidence?.length) {
    return [{ text, highlighted: false, hard: false, tactic: null }];
  }

  const folded = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const spans = [];

  for (const item of evidence) {
    const needle = String(item.rawUrl || item.excerpt || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (needle.length < 3) continue;
    const idx = folded.indexOf(needle);
    if (idx !== -1) {
      spans.push({
        start: idx,
        end: Math.min(text.length, idx + needle.length),
        hard: Boolean(item.hard),
        tactic: item.tactic,
      });
    }
  }

  if (spans.length === 0) {
    return [{ text, highlighted: false, hard: false, tactic: null }];
  }

  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged = [];
  for (const sp of spans) {
    const last = merged[merged.length - 1];
    if (last && sp.start <= last.end) {
      last.end = Math.max(last.end, sp.end);
      last.hard = last.hard || sp.hard;
    } else {
      merged.push({ ...sp });
    }
  }

  const segments = [];
  let cursor = 0;
  for (const sp of merged) {
    if (sp.start > cursor) {
      segments.push({ text: text.slice(cursor, sp.start), highlighted: false, hard: false, tactic: null });
    }
    segments.push({
      text: text.slice(sp.start, sp.end),
      highlighted: true,
      hard: sp.hard,
      tactic: sp.tactic,
    });
    cursor = sp.end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlighted: false, hard: false, tactic: null });
  }
  return segments;
}
