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

const TACTIC_RULES = {
  urgency: [
    {
      weight: 0.45,
      re: /\b(urgent|urgente|dringend|immediately|imediatamente|inmediatamente|immediatamente|sofort|tout\s+de\s+suite|right\s+now|agora\s+mesmo|ahora\s+mismo|act\s+now|actua\s+ya|aja\s+agora|final\s+notice|ultimo\s+aviso|aviso\s+final|dernier\s+avis|letzte\s+mahnung|last\s+chance|ultima\s+chance|deadline|expir(?:es|ing|a|ando|e)\s+(?:today|hoje|hoy|aujourd'?hui|heute|in\s+\d+)|within\s+\d+\s*(?:min|minutes|hour|hours|hrs)|em\s+\d+\s*(?:minutos|horas)|en\s+\d+\s*(?:minutos|horas)|innerhalb\s+von\s+\d+\s*(?:minuten|stunden))\b/i,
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
      re: /\b(hi\s+(?:mom|mum|dad|grandma|grandpa)|oi\s+(?:mae|pai|vo|vovo)|hola\s+(?:mama|papa|abuela|abuelo)|hallo\s+(?:mama|papa|oma|opa)|coucou\s+(?:maman|papa)|ciao\s+(?:mamma|papa)|new\s+(?:phone|number)|troquei\s+de\s+numero|numero\s+novo|cambie\s+de\s+numero|neue\s+nummer|nouveau\s+numero|nuovo\s+numero|my\s+phone\s+(?:broke|fell|was\s+stolen)|meu\s+celular\s+(?:quebrou|caiu|foi\s+roubado)|mi\s+telefono\s+se\s+rompio|mein\s+handy\s+ist\s+kaputt|mon\s+telephone\s+est\s+casse)\b/i,
    },
    {
      weight: 0.40,
      re: /\b(fraud\s+department|security\s+team|central\s+de\s+seguranca|departamento\s+de\s+fraude|suporte\s+tecnico|tech\s+support|customer\s+protection|irs|hmrc|receita\s+federal|policia\s+federal|social\s+security|ministerio|tax\s+office|customs\s+office|alfandega|aduana|correios|la\s+poste|ameli|crit'?air|dhl\s+zoll|poste\s+italiane|banco\s+central|bank\s+manager|gerente\s+do\s+banco|police\s+officer|rbi|cbi|cyber\s+cell|kyc\s+department)\b/i,
    },
    {
      weight: 0.35,
      re: /\b(this\s+is\s+(?:your\s+)?(?:bank|ceo|boss|director|grandson|daughter|son)|sou\s+eu|aqui\s+e\s+da\s+central|habla\s+el\s+banco)\b/i,
    },
  ],
  payment_or_transfer: [
    {
      weight: 0.50,
      re: /\b(send\s+(?:money|funds|cash|payment|me\s+(?:\$|€|£|r\$|\d+))|wire\s+(?:transfer|money|funds|me|\$|€|£|\d+)|transfer\s+(?:money|funds|\$|€|£|r\$|\d+)|sofortuberweisung|uberweisung|virement\s+(?:bancaire|immediat)|bonifico\s+(?:urgente|istantaneo)|gift\s+card|itunes\s+card|google\s+play\s+card|steam\s+card|crypto|bitcoin|usdt|wallet\s+address|transfer(?:ir|encia)\s+(?:via\s+)?pix|faz(?:er)?\s+um\s+pix|chave\s+pix|pague\s+(?:a\s+)?taxa|taxa\s+alfandegaria|customs\s+fee|delivery\s+fee|frais\s+de\s+(?:livraison|douane)|release\s+fee|pay\s+(?:now|the\s+fee|this\s+bill)|boleto\s+urgente|depositar\s+ahora|deposita\s+ahora|bizum|zelle|cash\s*app|venmo|western\s+union|moneygram|upi\s+transfer|paytm|gpay\s+bhejo)\b/i,
    },
    {
      weight: 0.38,
      re: /\b(pay\s+my\s+bill|pagar\s+uma\s+conta\s+pra\s+mim|te\s+devolvo\s+amanha|pay\s+you\s+back\s+tomorrow|te\s+lo\s+devuelvo\s+manana|zahle\s+es\s+morgen\s+zuruck|bail\s+money|fianca|fianza|kaution|resgate|ransom|refund\s+overpayment|reembolso\s+pendente)\b/i,
    },
    { weight: 0.30, re: /(?:r\$|\$|€|£|₹)\s?\d{2,}(?:[.,]\d{2,3})*/i },
  ],
  credential_or_otp: [
    {
      weight: 0.65,
      hard: true,
      re: /\b(share\s+(?:the\s+|your\s+)?(?:code|otp|pin|tan)|send\s+(?:me\s+)?(?:the\s+|your\s+)?(?:6[\s-]?digit|verification|security|sms|whatsapp|tan)\s*code|read\s+(?:me\s+)?the\s+code|passa\s+o\s+codigo|me\s+manda\s+o\s+codigo|envie\s+o\s+codigo|codigo\s+de\s+(?:6\s+digitos|verificacao|seguranca)\s+(?:por\s+favor|aqui|para\s+mim)|pasame\s+el\s+codigo|enviame\s+el\s+codigo|donne[- ]?moi\s+le\s+code|schick\s+mir\s+den\s+(?:code|tan)|mandami\s+il\s+codice|otp\s+(?:batao|bhejo|share))\b/i,
    },
    {
      weight: 0.72,
      hard: true,
      re: /\b(anydesk|teamviewer|rustdesk|quicksupport|ultraviewer|screen\s+sharing\s+app|instale\s+o\s+aplicativo\s+de\s+suporte|remote\s+access\s+app|seed\s+phrase|recovery\s+phrase|12\s+words|24\s+words|frase\s+semente|chave\s+privada|private\s+key)\b/i,
    },
    {
      weight: 0.55,
      hard: true,
      re: /\b(confirm\s+(?:your\s+)?(?:password|pin|card\s+number|cvv|ssn|cpf|bank\s+login)|enter\s+your\s+(?:password|pin|card|bank\s+details)|informe\s+(?:sua\s+)?(?:senha|cvv|numero\s+do\s+cartao|token)|ingresa\s+tu\s+(?:contrasena|clave|tarjeta|cvv)|confirmez\s+votre\s+(?:carte|mot\s+de\s+passe)|daten\s+bestatigen|verify\s+your\s+(?:identity|account|card|kyc)\s+(?:now|here|immediately))\b/i,
    },
  ],
  secrecy_or_isolation: [
    {
      weight: 0.62,
      hard: true,
      re: /\b(don'?t\s+tell\s+(?:anyone|anybody|dad|mom|mum|grandpa|grandma|your\s+(?:family|bank|husband|wife|kids|dad|mom))|do\s+not\s+(?:tell|inform|hang\s+up)|keep\s+this\s+(?:secret|confidential|between\s+us)|stay\s+on\s+the\s+(?:line|phone)|nao\s+cont[ea]\s+(?:para\s+|pro\s+|pra\s+)?(?:ninguem|pai|mae|familia)|nao\s+desligue|mantenha\s+em\s+sigilo|segredo\s+de\s+justica|no\s+se\s+lo\s+digas\s+a\s+(?:nadie|papa|mama|tu\s+familia)|no\s+cuelgues|mantengalo\s+en\s+secreto|ne\s+le\s+dis\s+a\s+personne|sag\s+es\s+niemandem|non\s+dirlo\s+a\s+nessuno|kisi\s+ko\s+mat\s+batana)\b/i,
    },
    {
      weight: 0.35,
      re: /\b(switch\s+to\s+(?:whatsapp|telegram|signal)|me\s+chama\s+no\s+(?:whatsapp|telegram)|move\s+our\s+chat\s+to\s+telegram|falar\s+somente\s+por\s+aqui)\b/i,
    },
  ],
  too_good_to_be_true: [
    {
      weight: 0.52,
      re: /\b(you\s+(?:have\s+)?won|voce\s+(?:ganhou|foi\s+sorteado|foi\s+premiado)|has\s+ganado|felicidades\s+ganaste|vous\s+avez\s+gagne|sie\s+haben\s+gewonnen|hai\s+vinto|lottery|loteria|sweepstakes|claim\s+your\s+(?:prize|reward|bonus|inheritance)|resgate\s+seu\s+(?:premio|bonus|saldo)|reclama\s+tu\s+premio|unclaimed\s+(?:funds|inheritance)|heranca\s+milionaria)\b/i,
    },
    {
      weight: 0.48,
      re: /\b(guaranteed\s+(?:profit|return|income)|lucro\s+garantido|retorno\s+garantido|ganancia\s+garantizada|double\s+your\s+(?:money|bitcoin|crypto)|dobre\s+seu\s+dinheiro|earn\s+(?:\$|r\$|€)?\d+\s*(?:per\s+day|daily|por\s+dia)\s+(?:from\s+home|liking\s+videos|curtindo\s+videos)|part[\s-]?time\s+online\s+job.*whatsapp|trabalho\s+online.*avaliando|ganhe\s+dinheiro\s+curtindo)\b/i,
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
      hasHardSignal: false,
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

  const activeTactics = TACTIC_IDS.filter((id) => tactics[id] >= 0.3);
  const topScores = Object.values(tactics).sort((a, b) => b - a);
  const primary = topScores[0] || 0;
  const secondary = topScores[1] || 0;
  const tertiary = topScores[2] || 0;

  let combined = primary * 0.58 + secondary * 0.32 + tertiary * 0.18;
  if (activeTactics.length >= 2) combined += 0.12;
  if (activeTactics.length >= 3) combined += 0.12;
  if (tactics.authority_or_impersonation >= 0.35 && tactics.payment_or_transfer >= 0.3) combined += 0.18;
  if (tactics.urgency >= 0.35 && tactics.suspicious_link >= 0.35) combined += 0.18;
  if (tactics.urgency >= 0.35 && tactics.credential_or_otp >= 0.45) combined += 0.2;
  if (hasHardSignal) combined = Math.max(combined, 0.72);

  const benignNoticeDetected =
    BENIGN_SECURITY_NOTICE_RE.test(searchable) &&
    tactics.suspicious_link < 0.35 &&
    tactics.payment_or_transfer < 0.3 &&
    tactics.secrecy_or_isolation < 0.3 &&
    tactics.credential_or_otp < 0.5;

  if (benignNoticeDetected) {
    combined = Math.min(combined, 0.18);
    hasHardSignal = false;
  }

  return {
    score: Number(Math.max(0, Math.min(0.99, combined)).toFixed(4)),
    hasHardSignal,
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
