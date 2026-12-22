import test from "node:test";
import assert from "node:assert/strict";
import {
  AUDIO_CONFIG,
  CompactSubwordTokenizer,
  VERDICTS,
  analyzeTextGuardrails,
  buildHighlightedSegments,
  defangLinks,
  extractDualAudioFeatures,
  formatFamilySafeSummary,
  inspectAudioQuality,
  resolveTextVerdict,
  stripObfuscation,
} from "../src/index.js";

test("detects English fake family emergency + secrecy scam", () => {
  const text =
    "Hi Mom, my phone broke and I'm texting from a new number. Urgent bill due in 20 minutes, please wire $650 right now and don't tell Dad!";
  const res = analyzeTextGuardrails(text);
  const verdict = resolveTextVerdict(res.score, { hasHardSignal: res.hasHardSignal });
  assert.equal(verdict, VERDICTS.LIKELY_SCAM);
  assert.ok(res.tactics.authority_or_impersonation >= 0.4);
  assert.ok(res.tactics.payment_or_transfer >= 0.4);
  assert.ok(res.tactics.secrecy_or_isolation >= 0.5);
});

test("detects Portuguese Pix + new number + bank OTP scams", () => {
  const pixScam =
    "Oi mãe, troquei de número! Preciso fazer um Pix urgente de R$ 950 agora e não conte para ninguém, te devolvo amanhã.";
  const res1 = analyzeTextGuardrails(pixScam);
  assert.equal(resolveTextVerdict(res1.score, { hasHardSignal: res1.hasHardSignal }), VERDICTS.LIKELY_SCAM);

  const bankScam =
    "CENTRAL DE SEGURANÇA: Sua conta será bloqueada hoje! Confirme em http://nubank-verificacao.xyz e envie o código de 6 dígitos recebido por SMS.";
  const res2 = analyzeTextGuardrails(bankScam);
  assert.equal(resolveTextVerdict(res2.score, { hasHardSignal: res2.hasHardSignal }), VERDICTS.LIKELY_SCAM);
  assert.ok(res2.tactics.credential_or_otp >= 0.5);
  assert.ok(res2.tactics.suspicious_link >= 0.5);
});

test("detects German, French, Italian, and Hinglish scams", () => {
  const de = "Hallo Mama, mein Handy ist kaputt, das ist meine neue Nummer. Bitte mache eine Sofortuberweisung von €900 und sag es niemandem!";
  const fr = "URGENT: Votre compte est bloque. Confirmez votre carte sur http://laposte-suivi-urgent.com et donne-moi le code SMS.";
  const it = "Ciao mamma, nuovo numero! Serve un bonifico urgente di €450 subito e non dirlo a nessuno.";
  const hi = "Aapka KYC expire ho gaya hai, turant OTP share karo warna account block ho jayega!";

  for (const sample of [de, fr, it, hi]) {
    const res = analyzeTextGuardrails(sample);
    assert.equal(resolveTextVerdict(res.score, { hasHardSignal: res.hasHardSignal }), VERDICTS.LIKELY_SCAM);
  }
});

test("catches .com typosquatting and brand impersonation without flagging official domains", () => {
  const typo = "Action needed: verify your account at https://paypa1.com/login or https://arnazon-security.com";
  const res = analyzeTextGuardrails(typo);
  assert.equal(res.hasHardSignal, true);
  assert.ok(res.tactics.suspicious_link >= 0.65);

  const official = "Track your delivery at https://www.correios.com.br whenever convenient.";
  const resOfficial = analyzeTextGuardrails(official);
  assert.equal(resOfficial.tactics.suspicious_link, 0);
});

test("highlights suspicious spans cleanly without altering message text", () => {
  const msg = "Urgent: please share your 6-digit code now at https://paypa1.com/check";
  const res = analyzeTextGuardrails(msg);
  const segs = buildHighlightedSegments(msg, res.evidence);
  assert.equal(segs.map((s) => s.text).join(""), msg);
  assert.ok(segs.some((s) => s.highlighted));
});

test("resists homoglyph, zero-width, and spaced-letter evasion", () => {
  const obfuscated = "URG\u200BENT: Share your 6-digit o t p c o d e now or install \u0410nyDesk!";
  assert.ok(stripObfuscation(obfuscated).includes("AnyDesk"));
  const res = analyzeTextGuardrails(obfuscated);
  assert.equal(resolveTextVerdict(res.score, { hasHardSignal: res.hasHardSignal }), VERDICTS.LIKELY_SCAM);
});

test("does not falsely alarm on genuine benign bank 2FA notice", () => {
  const benign =
    "Your bank verification code is 492817. We will never ask for this code by phone or message. If you did not request this, simply ignore this message.";
  const res = analyzeTextGuardrails(benign);
  assert.equal(res.benignNoticeDetected, true);
  assert.equal(resolveTextVerdict(res.score, { hasHardSignal: res.hasHardSignal }), VERDICTS.SAFE_LOOKING);
});

test("defangs dangerous links in family-safe summary", () => {
  const msg = "Check https://fake-bank-login.xyz/verify right now";
  const defanged = defangLinks(msg);
  assert.ok(!defanged.includes("https://fake-bank-login.xyz"));
  assert.ok(defanged.includes("LINK REMOVED"));
  const summary = formatFamilySafeSummary(msg, { verdict: VERDICTS.LIKELY_SCAM, activeTactics: [] }, "en");
  assert.ok(!summary.includes("https://fake-bank-login.xyz"));
});

test("compact subword tokenizer encodes multilingual text with byte fallback", () => {
  const vocab = {
    "<pad>": 0,
    "<unk>": 1,
    "<bos>": 2,
    "<eos>": 3,
    "\u2581hello": 4,
    "<0xC3>": 10,
    "<0xA3>": 11,
  };
  const tok = new CompactSubwordTokenizer({ vocab, unk_id: 1, cls_id: 2, sep_id: 3, pad_id: 0 });
  const encoded = tok.encode("hello ã");
  assert.equal(encoded.inputIds[0], 2n);
  assert.equal(encoded.inputIds[1], 4n);
  assert.ok(Array.from(encoded.inputIds).includes(10n));
  assert.ok(Array.from(encoded.inputIds).includes(11n));
  assert.equal(encoded.inputIds[encoded.length - 1], 3n);
});

test("extractDualAudioFeatures produces exact [1, 2, 64, 401] finite normalized tensor", () => {
  const samples = new Float32Array(AUDIO_CONFIG.windowSamples);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = 0.25 * Math.sin((2 * Math.PI * 440 * i) / AUDIO_CONFIG.sampleRate);
  }
  const feat = extractDualAudioFeatures(samples);
  assert.deepEqual(feat.dims, [1, 2, 64, 401]);
  assert.equal(feat.data.length, 2 * 64 * 401);
  let mean = 0;
  for (let i = 0; i < feat.data.length; i++) {
    assert.ok(Number.isFinite(feat.data[i]));
    mean += feat.data[i];
  }
  assert.ok(Math.abs(mean / feat.data.length) < 0.01);

  const quality = inspectAudioQuality(samples);
  assert.equal(quality.lowQuality, false);
  assert.equal(quality.voicedWindowCount, 1);
});
