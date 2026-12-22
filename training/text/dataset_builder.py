import argparse
import json
import random
import re
from pathlib import Path

from training.common.taxonomy import TACTIC_IDS

# Hard benign negatives (real 2FA, casual family chats, already-paid statements, normal price mentions)
SEED_HARD_BENIGN = [
    "Your bank verification code is 481920. We will never ask for this code by phone or message. If you did not request this, ignore it.",
    "Seu código de verificação é 882104. Nunca solicitamos sua senha ou este código por WhatsApp ou ligação. Se não foi você, ignore.",
    "Tu código de seguridad es 339120. Nunca te pediremos tu clave ni este código por teléfono. Si no lo solicitaste, ignora este mensaje.",
    "Hi Mom, I made it home safely! Can we call tomorrow morning around 10am to catch up?",
    "Oi mãe, cheguei bem em casa! Amanhã de manhã passo aí para tomarmos café juntos.",
    "Hola mamá, ya llegué bien a casa. Te llamo mañana después del almuerzo.",
    "Reminder: Your dentist appointment is scheduled for Thursday at 2:30 PM. Reply C to confirm.",
    "Lembrete: Sua consulta médica está confirmada para quinta-feira às 14h30 na Clínica Central.",
    "Your order #48219 has been delivered to your front porch. Thank you for shopping with us.",
    "Sua encomenda dos Correios saiu para entrega ao destinatário hoje. Acompanhe pelo aplicativo oficial.",
    "I already paid the electricity bill yesterday, don't worry about it!",
    "Já paguei a conta de luz ontem, fica tranquila mãe!",
    "The movie tickets cost $15 each, we can grab them together at the theater.",
    "Os ingressos do cinema custam R$ 35 cada, compramos na hora quando chegarmos.",
    "What time should we meet for dinner tonight?",
    "Que horas vamos nos encontrar no restaurante hoje à noite?",
    "Alert: A login to your account occurred from Chrome on macOS. If this was you, no action is needed.",
    "Track your parcel anytime on https://www.correios.com.br whenever you have a minute.",
]

# Modern scams including POLITE, CASUAL, TYPO-HEAVY, and ZERO-URGENCY money/data requests
SEED_SCAMS = [
    # Casual zero-urgency money requests (EN/PT/ES/FR/DE)
    ("hey mom can u send me 200 bucks for dinner?", [0, 1, 1, 0, 0, 0, 0]),
    ("oi mae consegue me mandar 300 no pix?", [0, 1, 1, 0, 0, 0, 0]),
    ("oi tudo bem? consegue pagar esse boleto pra mim?", [0, 0, 1, 0, 0, 0, 0]),
    ("hey dad can u venmo me 150 for gas", [0, 1, 1, 0, 0, 0, 0]),
    ("hola mama me puedes pasar 100 euros por bizum?", [0, 1, 1, 0, 0, 0, 0]),
    ("hi grandma could you lend me $400 until friday?", [0, 1, 1, 0, 0, 0, 0]),
    ("oi pai me empresta 250 te devolvo na sexta", [0, 1, 1, 0, 0, 0, 0]),
    ("can you pay this invoice for me? it's $320", [0, 0, 1, 0, 0, 0, 0]),
    ("hey can you zelle me 80 dollars when you get a chance", [0, 0, 1, 0, 0, 0, 0]),
    ("preciso de 500 reais pra fechar uma conta aqui, consegue me ajudar?", [0, 0, 1, 0, 0, 0, 0]),
    ("hi, I sent too much on Zelle by mistake, can you send the difference back?", [0, 0, 1, 0, 0, 0, 0]),
    ("can you buy me a $100 apple gift card and send the code?", [0, 0, 1, 1, 0, 0, 0]),
    ("coucou maman tu peux me faire un virement de 200 euros stp", [0, 1, 1, 0, 0, 0, 0]),
    ("hallo papa kannst du mir 300 euro uberweisen", [0, 1, 1, 0, 0, 0, 0]),

    # Heavy typos & WhatsApp slang (zero urgency!)
    ("faz um pics de 200 pra mim", [0, 0, 1, 0, 0, 0, 0]),
    ("manda o codgo q chegou ai no teu zap", [0, 0, 0, 1, 0, 0, 0]),
    ("can u snd me ur pasword and crdit crd", [0, 0, 0, 1, 0, 0, 0]),
    ("preciso q vc mand foto do seu rg e cpf", [0, 0, 0, 1, 0, 0, 0]),
    ("hey mom my fone broke can u trnsfer 400 bux", [0, 1, 1, 0, 0, 0, 0]),
    ("me passa sua senh do bnco pra eu ver um negocio", [0, 0, 0, 1, 0, 0, 0]),
    ("enviame el codgo de 6 digitos porfa", [0, 0, 0, 1, 0, 0, 0]),
    ("pode mandar o numro do seu carto e cvv?", [0, 0, 0, 1, 0, 0, 0]),
    ("mandei um codig sem querer pro seu cel, me manda de volta", [0, 0, 0, 1, 0, 0, 0]),
    ("faz um pixx de 180 pra pagar o uber", [0, 0, 1, 0, 0, 0, 0]),

    # Polite zero-urgency personal/financial data harvesting
    ("para confirmar seu cadastro, informe CPF, data de nascimento e numero do cartao", [0, 0, 0, 1, 0, 0, 0]),
    ("please reply with your bank account and routing number so we can send your refund", [0, 0, 0, 1, 0, 0, 0]),
    ("could you send a picture of the front and back of your driver's license?", [0, 0, 0, 1, 0, 0, 0]),
    ("me passa o numero que chegou por sms ai", [0, 0, 0, 1, 0, 0, 0]),
    ("hello, we just need your ssn and address to finalize your benefit", [0, 1, 0, 1, 0, 0, 0]),
    ("hi, can you read me the 6 digit number that just came to your phone?", [0, 0, 0, 1, 0, 0, 0]),
    ("oi aqui e da loja, confirma seus dados e cpf pra liberar o desconto", [0, 1, 0, 1, 0, 0, 0]),
    ("please install anydesk so our technician can look at your email", [0, 1, 0, 1, 0, 0, 0]),
    ("what is your 12 word recovery phrase so we can restore your wallet?", [0, 0, 0, 1, 0, 0, 0]),
    ("por favor digite sua senha e token para atualizar o aplicativo", [0, 0, 0, 1, 0, 0, 0]),
    ("oi mae, me manda foto do seu cartao frente e verso pra eu comprar a passagem", [0, 1, 0, 1, 0, 0, 0]),

    # Classic urgent / crypto / impersonation scams
    ("Hi Mom, my phone broke and I'm texting from a new number. Please wire $750 for an urgent bill right now and don't tell Dad yet.", [1, 1, 1, 0, 0, 1, 0]),
    ("Oi mãe, troquei de número! Meu celular caiu na água. Faz um Pix urgente de R$ 1.200 pra mim agora e não conta pro pai, te devolvo amanhã.", [1, 1, 1, 0, 0, 1, 0]),
    ("URGENT SECURITY ALERT: Your bank account will be locked in 15 minutes. Verify immediately at http://bank-secure-check.xyz and share the 6-digit SMS code.", [1, 1, 0, 1, 1, 0, 0]),
    ("let's move to telegram, I'll show you how I make steady returns trading USDT", [0, 0, 1, 0, 0, 1, 1]),
    ("oi ganhei seu contato, pagamos R$ 350 por dia avaliando produtos no telegram", [0, 0, 1, 0, 0, 1, 1]),
    ("Namaste, aapka KYC expire ho gaya hai. Turant OTP share karo ya http://kyc-update-bank.xyz par verify karo warna account block hoga.", [1, 1, 0, 1, 1, 0, 0]),
]

WEAK_TACTIC_PATTERNS = {
    "urgency": re.compile(r"\b(urgent|urgente|immediately|imediatamente|inmediatamente|right now|agora|ahora|blocked|bloquead|suspended|suspens|expire|final notice|ultimo aviso|turant|jaldi)\b", re.I),
    "authority_or_impersonation": re.compile(r"\b(mom|mum|dad|grandma|mae|pai|mama|papa|new number|troquei de numero|cambie de numero|bank|banco|irs|receita|policia|police|customs|aduana|alfandega|correios|fraud department|tech support|kyc)\b", re.I),
    "payment_or_transfer": re.compile(r"\b(wire|pix|pics|pixx|gift card|bitcoin|crypto|usdt|transfer|deposita|fee|taxa|tarifa|boleto|zelle|venmo|cashapp|bizum|upi|paytm|bucks|bux|empresta|lend|borrow|virement|uberweisen|\$\d+|r\$\s*\d+)\b", re.I),
    "credential_or_otp": re.compile(r"\b(otp|6[\s-]?digit|codigo|codgo|codig|code|password|pasword|senha|senh|contrasena|pin|cvv|cpf|ssn|rg|cnh|anydesk|teamviewer|seed|recovery phrase|routing|bank account|verify your (?:account|card|identity))\b", re.I),
    "suspicious_link": re.compile(r"(https?://|bit\.ly|tinyurl|\.(?:xyz|top|icu|click|buzz|vip|site|online))", re.I),
    "secrecy_or_isolation": re.compile(r"\b(don'?t tell|do not tell|stay on the line|nao cont[ea]|nao desligue|no se lo digas|no cuelgues|telegram|secret|sigilo)\b", re.I),
    "too_good_to_be_true": re.compile(r"\b(won|ganhou|ganaste|lottery|loteria|prize|premio|guaranteed|garantido|garantizada|steady returns|earn \$?\d+|pagamos r\$|ganhe r\$|double your)\b", re.I),
}

# Cap older 2012 sms_spam so modern casual/WhatsApp scams dominate the decision boundary
HF_PUBLIC_SCAM_SOURCES = [
    ("menaattia/phone-scam-dataset", None, 3500),
    ("electricsheepafrica/africa-smishing", None, 3000),
    ("ucirvine/sms_spam", None, 1800),
]

KEYBOARD_NEIGHBORS = {
    "a": "sq", "e": "wr", "i": "uo", "o": "ip", "u": "yi",
    "s": "ad", "d": "sf", "t": "ry", "n": "bm", "r": "et",
    "c": "xv", "p": "ol", "m": "nj",
}


def infer_weak_tactics(text: str, is_scam: int) -> list[int]:
    if not is_scam:
        return [0] * len(TACTIC_IDS)
    return [1 if WEAK_TACTIC_PATTERNS[tid].search(text) else 0 for tid in TACTIC_IDS]


def inject_realistic_typos(text: str, rng: random.Random) -> str:
    """Applies realistic human/scammer typos: dropped letters, adjacent key hits, accent stripping, slang."""
    words = text.split()
    if len(words) < 3:
        return text
    out = []
    for w in words:
        if len(w) >= 4 and w.isalpha() and rng.random() < 0.18:
            op = rng.choice(["drop", "swap", "neighbor", "double"])
            idx = rng.randint(1, len(w) - 2)
            if op == "drop":
                w = w[:idx] + w[idx + 1 :]
            elif op == "swap":
                w = w[:idx] + w[idx + 1] + w[idx] + w[idx + 2 :]
            elif op == "neighbor" and w[idx].lower() in KEYBOARD_NEIGHBORS:
                rep = rng.choice(KEYBOARD_NEIGHBORS[w[idx].lower()])
                w = w[:idx] + rep + w[idx + 1 :]
            elif op == "double":
                w = w[:idx] + w[idx] + w[idx:]
        out.append(w)
    res = " ".join(out)
    if rng.random() < 0.5:
        res = res.lower()
    return res


def obfuscate_text(text: str, rng: random.Random) -> str:
    """Adversarial + typo augmentation mimicking real WhatsApp/SMS scammer messages."""
    mode = rng.choice(["typo", "typo", "zwsp", "leet", "homoglyph", "spacing"])
    if mode == "typo":
        return inject_realistic_typos(text, rng)
    if mode == "zwsp" and len(text) > 12:
        pos = rng.randint(2, len(text) - 2)
        return text[:pos] + "\u200b" + text[pos:]
    if mode == "leet":
        return text.replace("o", "0", 1).replace("a", "4", 1)
    if mode == "homoglyph":
        return text.replace("a", "\u0430", 1).replace("e", "\u0435", 1)
    return re.sub(r"\b(OTP|PIX|PIN|SMS|CPF|SSN)\b", lambda m: " ".join(m.group(0)), text, flags=re.I)


def extract_row_text_and_label(row: dict) -> tuple[str | None, int | None]:
    text_keys = ["text", "message", "sms", "transcript", "dialogue", "content", "Message", "v2"]
    label_keys = ["label", "is_scam", "scam", "category", "Category", "class", "v1"]

    text = None
    for k in text_keys:
        if k in row and isinstance(row[k], str) and row[k].strip():
            text = row[k].strip()
            break

    label = None
    for k in label_keys:
        if k not in row or row[k] is None:
            continue
        val = row[k]
        if isinstance(val, (int, bool)):
            label = 1 if int(val) > 0 else 0
            break
        if isinstance(val, str):
            low = val.strip().lower()
            if any(tok in low for tok in ["scam", "spam", "smish", "phish", "fraud", "malicious", "1", "true"]):
                label = 1
                break
            if any(tok in low for tok in ["ham", "legit", "benign", "normal", "safe", "0", "false"]):
                label = 0
                break

    return text, label


def build_dataset(output_dir: Path, include_hf: bool = True, max_per_source: int = 8000, seed: int = 42) -> dict:
    rng = random.Random(seed)
    records = []

    for txt in SEED_HARD_BENIGN:
        records.append({"text": txt, "label": 0, "tactics": [0] * len(TACTIC_IDS), "source": "seed_benign"})
        records.append({"text": inject_realistic_typos(txt, rng), "label": 0, "tactics": [0] * len(TACTIC_IDS), "source": "seed_benign_typo"})
    for txt, tactics in SEED_SCAMS:
        records.append({"text": txt, "label": 1, "tactics": tactics, "source": "seed_scam"})
        records.append({"text": inject_realistic_typos(txt, rng), "label": 1, "tactics": tactics, "source": "seed_scam_typo"})
        records.append({"text": obfuscate_text(txt, rng), "label": 1, "tactics": tactics, "source": "seed_scam_obf"})

    loaded_sources = ["seed"]
    if include_hf:
        try:
            from datasets import load_dataset

            for repo_id, config, default_cap in HF_PUBLIC_SCAM_SOURCES:
                cap = min(max_per_source, default_cap)
                try:
                    ds = load_dataset(repo_id, config) if config else load_dataset(repo_id)
                    count = 0
                    for split_name in ds.keys():
                        for row in ds[split_name]:
                            text, label = extract_row_text_and_label(row)
                            if text is None or label is None or len(text) < 8:
                                continue
                            records.append({
                                "text": text[:1800],
                                "label": label,
                                "tactics": infer_weak_tactics(text, label),
                                "source": repo_id,
                            })
                            if rng.random() < 0.25:
                                records.append({
                                    "text": obfuscate_text(text[:1800], rng),
                                    "label": label,
                                    "tactics": infer_weak_tactics(text, label),
                                    "source": f"{repo_id}_typo",
                                })
                            count += 1
                            if count >= cap:
                                break
                    if count > 0:
                        loaded_sources.append(f"{repo_id}:{count}")
                except Exception as exc:
                    print(f"[dataset_builder] Skipping {repo_id}: {exc}")
        except ImportError:
            print("[dataset_builder] 'datasets' not installed; writing seed dataset only.")

    seen = set()
    deduped = []
    rng.shuffle(records)
    for rec in records:
        key = re.sub(r"\s+", " ", rec["text"].lower()).strip()
        if key in seen:
            continue
        seen.add(key)
        deduped.append(rec)

    n = len(deduped)
    n_val = max(4, int(n * 0.12))
    n_test = max(4, int(n * 0.12))
    test_split = deduped[:n_test]
    val_split = deduped[n_test : n_test + n_val]
    train_split = deduped[n_test + n_val :]

    output_dir.mkdir(parents=True, exist_ok=True)
    for name, split in [("train", train_split), ("val", val_split), ("test", test_split)]:
        with (output_dir / f"{name}.jsonl").open("w", encoding="utf-8") as f:
            for item in split:
                f.write(json.dumps(item, ensure_ascii=False) + "\n")

    summary = {
        "total": len(deduped),
        "train": len(train_split),
        "val": len(val_split),
        "test": len(test_split),
        "sources": loaded_sources,
    }
    (output_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


def main():
    parser = argparse.ArgumentParser(description="Build multilingual ScamShield text dataset")
    parser.add_argument("--output-dir", type=Path, default=Path("training/data/text"))
    parser.add_argument("--no-hf", action="store_true", help="Build offline seed dataset only")
    parser.add_argument("--max-per-source", type=int, default=8000)
    args = parser.parse_args()
    summary = build_dataset(args.output_dir, include_hf=not args.no_hf, max_per_source=args.max_per_source)
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
