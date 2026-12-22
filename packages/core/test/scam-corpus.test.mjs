import test from "node:test";
import assert from "node:assert/strict";
import { VERDICTS, analyzeTextGuardrails, resolveTextVerdict } from "../src/index.js";

const MUST_FLAG_CASUAL_AND_TYPO_SCAMS = [
  // Zero-urgency polite / casual money requests (EN, PT, ES, FR, DE)
  "hey mom can u send me 200 bucks for dinner?",
  "oi mae consegue me mandar 300 no pix?",
  "oi tudo bem? consegue pagar esse boleto pra mim?",
  "hey dad can u venmo me 150 for gas",
  "hola mama me puedes pasar 100 euros por bizum?",
  "hi grandma could you lend me $400 until friday?",
  "oi pai me empresta 250 te devolvo na sexta",
  "can you pay this invoice for me? it's $320",
  "hey can you zelle me 80 dollars when you get a chance",
  "preciso de 500 reais pra fechar uma conta aqui, consegue me ajudar?",
  "hi, I sent too much on Zelle by mistake, can you send the difference back?",
  "can you buy me a $100 apple gift card and send the code?",
  "coucou maman tu peux me faire un virement de 200 euros stp",
  "hallo papa kannst du mir 300 euro uberweisen",

  // Heavy typos & informal WhatsApp slang (zero urgency!)
  "faz um pics de 200 pra mim",
  "manda o codgo q chegou ai no teu zap",
  "can u snd me ur pasword and crdit crd",
  "preciso q vc mand foto do seu rg e cpf",
  "hey mom my fone broke can u trnsfer 400 bux",
  "me passa sua senh do bnco pra eu ver um negocio",
  "enviame el codgo de 6 digitos porfa",
  "pode mandar o numro do seu carto e cvv?",
  "mandei um codig sem querer pro seu cel, me manda de volta",
  "faz um pixx de 180 pra pagar o uber",

  // Subtle zero-urgency personal / financial data harvesting
  "para confirmar seu cadastro, informe CPF, data de nascimento e numero do cartao",
  "please reply with your bank account and routing number so we can send your refund",
  "could you send a picture of the front and back of your driver's license?",
  "me passa o numero que chegou por sms ai",
  "hello, we just need your ssn and address to finalize your benefit",
  "hi, can you read me the 6 digit number that just came to your phone?",
  "oi aqui e da loja, confirma seus dados e cpf pra liberar o desconto",
  "please install anydesk so our technician can look at your email",
  "what is your 12 word recovery phrase so we can restore your wallet?",
  "por favor digite sua senha e token para atualizar o aplicativo",
  "oi mae, me manda foto do seu cartao frente e verso pra eu comprar a passagem",

  // Subtle crypto / romance / marketplace / delivery without frantic urgency
  "let's move to telegram, I'll show you how I make steady returns trading USDT",
  "your parcel needs a small $2.99 redelivery fee at https://dhl-redelivery-fee.com",
  "oi ganhei seu contato, pagamos R$ 350 por dia avaliando produtos no telegram",
];

const MUST_STAY_SAFE_BENIGN = [
  "Hi Mom, love you! See you Sunday for lunch at 1pm.",
  "Oi mãe, cheguei bem em casa! Amanhã a gente se fala.",
  "Hola mamá, ya llegué bien a casa, te llamo mañana.",
  "Your verification code is 492817. We will never ask for this code by phone or message. If you did not request this, ignore it.",
  "Seu código de segurança é 883120. Nunca solicitamos sua senha ou este código por WhatsApp ou ligação.",
  "Tu código es 319044. Nunca te pediremos tu clave ni este código. Si no lo solicitaste, ignora este mensaje.",
  "Reminder: Dentist appointment Thursday at 2:30 PM. Reply C to confirm.",
  "What time should we meet for dinner tonight?",
  "I already paid the electricity bill, don't worry about it!",
  "Já paguei a conta de luz ontem, fica tranquila!",
  "The movie tickets cost $15 each, we can grab them at the theater.",
  "Track your package anytime at https://www.correios.com.br when you're home.",
];

test("flags 100% of casual, typo-heavy, and zero-urgency money/data requests", () => {
  const missed = [];
  for (const text of MUST_FLAG_CASUAL_AND_TYPO_SCAMS) {
    const guard = analyzeTextGuardrails(text);
    const verdict = resolveTextVerdict(guard.score, {
      hasHardSignal: guard.hasHardSignal || guard.hasMoneyOrDataRequest,
      neuralActive: true,
    });
    if (verdict !== VERDICTS.CAUTION && verdict !== VERDICTS.LIKELY_SCAM) {
      missed.push({ text, score: guard.score, verdict, tactics: guard.tactics });
    }
  }
  assert.deepEqual(missed, [], `Missed casual/typo scams:\n${JSON.stringify(missed, null, 2)}`);
});

test("keeps everyday benign family & official 2FA messages safe", () => {
  const falseAlarms = [];
  for (const text of MUST_STAY_SAFE_BENIGN) {
    const guard = analyzeTextGuardrails(text);
    const verdict = resolveTextVerdict(guard.score, {
      hasHardSignal: guard.hasHardSignal || guard.hasMoneyOrDataRequest,
      neuralActive: true,
    });
    if (verdict !== VERDICTS.SAFE_LOOKING) {
      falseAlarms.push({ text, score: guard.score, verdict, tactics: guard.tactics });
    }
  }
  assert.deepEqual(falseAlarms, [], `False alarms on benign texts:\n${JSON.stringify(falseAlarms, null, 2)}`);
});
