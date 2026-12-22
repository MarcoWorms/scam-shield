import argparse
import json
import random
import re
from pathlib import Path

from training.common.taxonomy import TACTIC_IDS

# Compact seed bank covering hard benign negatives + multilingual scam patterns for smoke tests
# and grounding when external Hugging Face datasets are combined on Colab G4.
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
    "Hi team, please review the quarterly budget slide deck before our 3pm meeting today.",
    "Alert: A login to your account occurred from Chrome on macOS. If this was you, no action is needed.",
]

SEED_SCAMS = [
    ("Hi Mom, my phone broke and I'm texting from a new number. Please wire $750 for an urgent bill right now and don't tell Dad yet.", [1, 1, 1, 0, 0, 1, 0]),
    ("Oi mãe, troquei de número! Meu celular caiu na água. Faz um Pix urgente de R$ 1.200 pra mim agora e não conta pro pai, te devolvo amanhã.", [1, 1, 1, 0, 0, 1, 0]),
    ("Hola mamá, cambié de número porque se rompió mi celular. Necesito que deposites $500 hoy urgente y no se lo digas a nadie.", [1, 1, 1, 0, 0, 1, 0]),
    ("URGENT SECURITY ALERT: Your bank account will be locked in 15 minutes. Verify immediately at http://bank-secure-check.xyz and share the 6-digit SMS code.", [1, 1, 0, 1, 1, 0, 0]),
    ("CENTRAL DE SEGURANÇA: Seu CPF será suspenso hoje! Regularize agora em bit.ly/receita-regularizar e informe sua senha e código SMS.", [1, 1, 0, 1, 1, 0, 0]),
    ("AVISO FINAL: Su paquete está retenido en aduana. Pague la tarifa hoy en http://aduana-entrega-express.top o será devuelto.", [1, 1, 1, 0, 1, 0, 0]),
    ("Congratulations! You won $5,000 in our WhatsApp lottery. Claim your prize immediately and pay the small $45 release fee via gift card.", [1, 0, 1, 0, 0, 0, 1]),
    ("Ganhe R$ 600 por dia trabalhando de casa curtindo vídeos! Lucro garantido, chama agora no Telegram para receber seu bônus.", [0, 0, 0, 0, 0, 1, 1]),
    ("This is Tech Support Fraud Department. Install AnyDesk right now and stay on the line so we can secure your savings account.", [1, 1, 0, 1, 0, 1, 0]),
    ("Namaste, aapka KYC expire ho gaya hai. Turant OTP share karo ya http://kyc-update-bank.xyz par verify karo warna account block hoga.", [1, 1, 0, 1, 1, 0, 0]),
]

WEAK_TACTIC_PATTERNS = {
    "urgency": re.compile(r"\b(urgent|urgente|immediately|imediatamente|inmediatamente|right now|agora|ahora|blocked|bloquead|suspended|suspens|expire|final notice|ultimo aviso|turant|jaldi)\b", re.I),
    "authority_or_impersonation": re.compile(r"\b(mom|mum|dad|mae|pai|mama|papa|new number|troquei de numero|cambie de numero|bank|banco|irs|receita|policia|police|customs|aduana|alfandega|correios|fraud department|tech support|kyc)\b", re.I),
    "payment_or_transfer": re.compile(r"\b(wire|pix|gift card|bitcoin|crypto|usdt|transfer|deposita|fee|taxa|tarifa|boleto|zelle|venmo|upi|paytm|\$\d+|r\$\s*\d+)\b", re.I),
    "credential_or_otp": re.compile(r"\b(otp|6[\s-]?digit|codigo|code|password|senha|contrasena|pin|cvv|anydesk|teamviewer|seed phrase|verify your (?:account|card|identity))\b", re.I),
    "suspicious_link": re.compile(r"(https?://|bit\.ly|tinyurl|\.(?:xyz|top|icu|click|buzz|vip|site|online))", re.I),
    "secrecy_or_isolation": re.compile(r"\b(don'?t tell|do not tell|stay on the line|nao cont[ea]|nao desligue|no se lo digas|no cuelgues|telegram|whatsapp|secret|sigilo)\b", re.I),
    "too_good_to_be_true": re.compile(r"\b(won|ganhou|ganaste|lottery|loteria|prize|premio|guaranteed|garantido|garantizada|earn \$?\d+|ganhe r\$|double your)\b", re.I),
}

HF_PUBLIC_SCAM_SOURCES = [
    ("menaattia/phone-scam-dataset", None),
    ("electricsheepafrica/africa-smishing", None),
    ("UniqueData/spam-text-messages-dataset", None),
    ("ucirvine/sms_spam", None),
]


def infer_weak_tactics(text: str, is_scam: int) -> list[int]:
    if not is_scam:
        return [0] * len(TACTIC_IDS)
    return [1 if WEAK_TACTIC_PATTERNS[tid].search(text) else 0 for tid in TACTIC_IDS]


def obfuscate_text(text: str, rng: random.Random) -> str:
    """Adversarial augmentation mimicking scammer filter-evasion tactics."""
    mode = rng.choice(["zwsp", "leet", "homoglyph", "spacing"])
    if mode == "zwsp" and len(text) > 12:
        pos = rng.randint(2, len(text) - 2)
        return text[:pos] + "\u200b" + text[pos:]
    if mode == "leet":
        return text.replace("o", "0", 1).replace("a", "4", 1)
    if mode == "homoglyph":
        return text.replace("a", "\u0430", 1).replace("e", "\u0435", 1)
    return re.sub(r"\b(OTP|PIX|PIN|SMS)\b", lambda m: " ".join(m.group(0)), text, flags=re.I)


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
    for txt, tactics in SEED_SCAMS:
        records.append({"text": txt, "label": 1, "tactics": tactics, "source": "seed_scam"})
        records.append({"text": obfuscate_text(txt, rng), "label": 1, "tactics": tactics, "source": "seed_scam_obf"})

    loaded_sources = ["seed"]
    if include_hf:
        try:
            from datasets import load_dataset

            for repo_id, config in HF_PUBLIC_SCAM_SOURCES:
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
                            if label == 1 and rng.random() < 0.15:
                                records.append({
                                    "text": obfuscate_text(text[:1800], rng),
                                    "label": 1,
                                    "tactics": infer_weak_tactics(text, 1),
                                    "source": f"{repo_id}_obf",
                                })
                            count += 1
                            if count >= max_per_source:
                                break
                    if count > 0:
                        loaded_sources.append(f"{repo_id}:{count}")
                except Exception as exc:
                    print(f"[dataset_builder] Skipping {repo_id}: {exc}")
        except ImportError:
            print("[dataset_builder] 'datasets' not installed; writing seed dataset only.")

    # Deduplicate by normalized text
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
