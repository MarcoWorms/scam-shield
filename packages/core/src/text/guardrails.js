import { TACTIC_IDS } from "../taxonomy.js";
import { extractUrls, normalizeForMatching } from "./normalize.js";

const SHORTENER_HOSTS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "cutt.ly", "rb.gy", "is.gd", "shorturl.at",
  "rebrand.ly", "ow.ly", "tiny.cc", "soo.gd", "encurtador.com.br", "migre.me",
  "s.id", "lnkd.in", "goo.gl", "clk.im", "bit.do", "wa.me", "t.me",
]);

const HIGH_RISK_TLDS = /\.(?:xyz|top|icu|click|buzz|shop|vip|club|work|tk|ml|ga|cf|gq|cn|ru|site|online|live|monster|cfd|sbs)$/;

const BRAND_LURE_WORDS = [
  "paypal", "apple", "icloud", "amazon", "netflix", "dhl", "fedex", "usps", "ups",
  "correios", "nubank", "itau", "bradesco", "santander", "caixa", "bbva", "banamex",
  "mercadopago", "mercadolivre", "gov", "receita", "irs", "hmrc", "socialsecurity",
  "chase", "wellsfargo", "bofa", "citibank", "whatsapp", "instagram", "meta", "microsoft",
  "google", "binance", "coinbase", "pix", "serasa", "detran", "inss", "banco",
];

const TACTIC_RULES = {
  urgency: [
    { weight: 0.45, re: /\b(urgent|urgente|immediately|imediatamente|inmediatamente|right now|agora mesmo|ahora mismo|act now|actua ya|aja agora|final notice|ultimo aviso|aviso final|last chance|ultima chance|deadline|expir(?:es|ing|a|ando)\s+(?:today|hoje|hoy|in\s+\d+)|within\s+\d+\s*(?:min|minutes|hour|hours|hrs)|em\s+\d+\s*(?:minutos|horas)|en\s+\d+\s*(?:minutos|horas))\b/i },
    { weight: 0.42, re: /\b(account\s+(?:will be|has been|is)\s+(?:suspended|blocked|locked|frozen|closed)|conta\s+(?:sera|foi)\s+(?:bloqueada|suspensa|cancelada)|cuenta\s+(?:sera|fue)\s+(?:bloqueada|suspendida)|arrest\s+warrant|mandado\s+de\s+prisao|orden\s+de\s+arresto|legal\s+action|processo\s+judicial|cpf\s+(?:bloqueado|suspenso|irregular)|fine\s+will\s+increase|multa\s+diaria)\b/i },
    { weight: 0.35, re: /\b(emergency|emergencia|hospital|accident|acidente|accidente|police\s+station|delegacia|comisaria|stuck\s+at\s+the\s+airport|preso\s+no\s+aeroporto|turant|jaldi|abhi\s+karo)\b/i },
  ],
  authority_or_impersonation: [
    { weight: 0.45, re: /\b(hi\s+(?:mom|mum|dad|grandma|grandpa)|oi\s+(?:mae|pai|vo|vovo)|hola\s+(?:mama|papa|abuela|abuelo)|new\s+(?:phone|number)|troquei\s+de\s+numero|numero\s+novo|cambie\s+de\s+numero|my\s+phone\s+(?:broke|fell|was\s+stolen)|meu\s+celular\s+(?:quebrou|caiu|foi\s+roubado)|mi\s+telefono\s+se\s+rompio)\b/i },
    { weight: 0.40, re: /\b(fraud\s+department|security\s+team|central\s+de\s+seguranca|departamento\s+de\s+fraude|suporte\s+tecnico|tech\s+support|customer\s+protection|irs|hmrc|receita\s+federal|policia\s+federal|social\s+security|ministerio|tax\s+office|customs\s+office|alfandega|aduana|correios|banco\s+central|bank\s+manager|gerente\s+do\s+banco|police\s+officer|rbi|cbi|cyber\s+cell)\b/i },
    { weight: 0.35, re: /\b(this\s+is\s+(?:your\s+)?(?:bank|ceo|boss|director|grandson|daughter|son)|sou\s+eu|aqui\s+e\s+da\s+central|habla\s+el\s+banco)\b/i },
  ],
  payment_or_transfer: [
    { weight: 0.50, re: /\b(send\s+(?:money|funds|cash|payment|me\s+(?:\$|€|£|r\$|\d+))|wire\s+(?:transfer|money|funds|me|\$|€|£|\d+)|transfer\s+(?:money|funds|\$|€|£|r\$|\d+)|gift\s+card|itunes\s+card|google\s+play\s+card|steam\s+card|crypto|bitcoin|usdt|wallet\s+address|transfer(?:ir|encia)\s+(?:via\s+)?pix|faz(?:er)?\s+um\s+pix|chave\s+pix|pague\s+(?:a\s+)?taxa|taxa\s+alfandegaria|customs\s+fee|delivery\s+fee|release\s+fee|pay\s+(?:now|the\s+fee|this\s+bill)|boleto\s+urgente|depositar\s+ahora|deposita\s+ahora|bizum|zelle|cash\s*app|venmo|western\s+union|moneygram|upi\s+transfer|paytm|gpay\s+bhejo)\b/i },
    { weight: 0.38, re: /\b(pay\s+my\s+bill|pagar\s+uma\s+conta\s+pra\s+mim|te\s+devolvo\s+amanha|pay\s+you\s+back\s+tomorrow|te\s+lo\s+devuelvo\s+manana|bail\s+money|fianca|fianza|resgate|ransom|refund\s+overpayment|reembolso\s+pendente)\b/i },
    { weight: 0.30, re: /(?:r\$|\$|€|£|₹)\s?\d{2,}(?:[.,]\d{2,3})*/i },
  ],
  credential_or_otp: [
    { weight: 0.65, hard: true, re: /\b(share\s+(?:the\s+|your\s+)?(?:code|otp|pin)|send\s+(?:me\s+)?(?:the\s+|your\s+)?(?:6[\s-]?digit|verification|security|sms|whatsapp)\s*code|read\s+(?:me\s+)?the\s+code|passa\s+o\s+codigo|me\s+manda\s+o\s+codigo|envie\s+o\s+codigo|codigo\s+de\s+(?:6\s+digitos|verificacao|seguranca)\s+(?:por\s+favor|aqui|para\s+mim)|pasame\s+el\s+codigo|enviame\s+el\s+codigo|otp\s+(?:batao|bhejo|share))\b/i },
    { weight: 0.72, hard: true, re: /\b(anydesk|teamviewer|rustdesk|quicksupport|ultraviewer|screen\s+sharing\s+app|instale\s+o\s+aplicativo\s+de\s+suporte|remote\s+access\s+app|seed\s+phrase|recovery\s+phrase|12\s+words|24\s+words|frase\s+semente|chave\s+privada|private\s+key)\b/i },
    { weight: 0.55, hard: true, re: /\b(confirm\s+(?:your\s+)?(?:password|pin|card\s+number|cvv|ssn|cpf|bank\s+login)|enter\s+your\s+(?:password|pin|card|bank\s+details)|informe\s+(?:sua\s+)?(?:senha|cvv|numero\s+do\s+cartao|token)|ingresa\s+tu\s+(?:contrasena|clave|tarjeta|cvv)|verify\s+your\s+(?:identity|account|card|kyc)\s+(?:now|here|immediately))\b/i },
  ],
  secrecy_or_isolation: [
    { weight: 0.62, hard: true, re: /\b(don'?t\s+tell\s+(?:anyone|anybody|dad|mom|mum|grandpa|grandma|your\s+(?:family|bank|husband|wife|kids|dad|mom))|do\s+not\s+(?:tell|inform|hang\s+up)|keep\s+this\s+(?:secret|confidential|between\s+us)|stay\s+on\s+the\s+(?:line|phone)|nao\s+cont[ea]\s+(?:para\s+|pro\s+|pra\s+)?(?:ninguem|pai|mae|ninguem|familia)|nao\s+desligue|mantenha\s+em\s+sigilo|segredo\s+de\s+justica|no\s+se\s+lo\s+digas\s+a\s+(?:nadie|papa|mama|tu\s+familia)|no\s+cuelgues|mantengalo\s+en\s+secreto|kisi\s+ko\s+mat\s+batana)\b/i },
    { weight: 0.35, re: /\b(switch\s+to\s+(?:whatsapp|telegram|signal)|me\s+chama\s+no\s+(?:whatsapp|telegram)|move\s+our\s+chat\s+to\s+telegram|falar\s+somente\s+por\s+aqui)\b/i },
  ],
  too_good_to_be_true: [
    { weight: 0.52, re: /\b(you\s+(?:have\s+)?won|voce\s+(?:ganhou|foi\s+sorteado|foi\s+premiado)|has\s+ganado|felicidades\s+ganaste|lottery|loteria|sweepstakes|claim\s+your\s+(?:prize|reward|bonus|inheritance)|resgate\s+seu\s+(?:premio|bonus|saldo)|reclama\s+tu\s+premio|unclaimed\s+(?:funds|inheritance)|heranca\s+milionaria)\b/i },
    { weight: 0.48, re: /\b(guaranteed\s+(?:profit|return|income)|lucro\s+garantido|retorno\s+garantido|ganancia\s+garantizada|double\s+your\s+(?:money|bitcoin|crypto)|dobre\s+seu\s+dinheiro|earn\s+(?:\$|r\$|€)?\d+\s*(?:per\s+day|daily|por\s+dia)\s+(?:from\s+home|liking\s+videos|curtindo\s+videos)|part[\s-]?time\s+online\s+job.*whatsapp|trabalho\s+online.*avaliando|ganhe\s+dinheiro\s+curtindo)\b/i },
  ],
};

const BENIGN_SECURITY_NOTICE_RE = /\b(never\s+share\s+this\s+code|do\s+not\s+share\s+this\s+code|we\s+will\s+never\s+ask\s+for\s+your\s+(?:code|password|pin)|if\s+you\s+did\s+not\s+request\s+this|nunca\s+compartilhe\s+este\s+codigo|nao\s+compartilhe\s+este\s+codigo|nunca\s+solicitamos\s+sua\s+senha|se\s+voce\s+nao\s+solicitou|no\s+compartas\s+este\s+codigo|nunca\s+te\s+pediremos\s+tu\s+clave|si\s+no\s+solicitaste\s+esto)\b/i;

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

  const hostParts = urlInfo.host.split(".");
  const mainLabel = hostParts.slice(0, -1).join(".");
  const matchedBrand = BRAND_LURE_WORDS.find((b) => mainLabel.includes(b));
  if (matchedBrand && (hostParts.length >= 4 || mainLabel.includes("-") || HIGH_RISK_TLDS.test(urlInfo.host))) {
    score += 0.55;
    hard = true;
    reasons.push(`Possible brand impersonation in link (${urlInfo.host})`);
  }

  if (/(?:verify|login|signin|update|secure|unlock|taxa|resgate|bloqueio|confirmar|kyc|refund)/.test(`${urlInfo.host}${urlInfo.path}`)) {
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
      evidence.push({ tactic: "suspicious_link", excerpt: reason, hard: res.hard });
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
    evidence: evidence.slice(0, 8),
    urls,
    benignNoticeDetected,
  };
}
