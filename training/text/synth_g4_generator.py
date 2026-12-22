"""
Colab G4 (96 GB VRAM) Synthetic Multilingual Scam & Hard-Benign Dataset Generator.

Generates culturally realistic WhatsApp/SMS/email/phone-call-transcript examples across
EN, PT-BR, ES, FR, DE, HI, AR, and ID alongside hard benign negatives (genuine 2FA codes,
legitimate family urgencies, real parcel updates) with structured 7-tactic annotations.
"""

import argparse
import json
import random
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

from training.common.taxonomy import TACTIC_IDS

SCENARIOS = [
    ("en", "fake child/grandchild with broken phone asking for urgent wire transfer"),
    ("en", "fake bank fraud department requesting 6-digit OTP or AnyDesk install"),
    ("pt-BR", "golpe do novo numero no WhatsApp pedindo Pix urgente para pagar boleto"),
    ("pt-BR", "falsa central de seguranca bancaria ou Correios cobrando taxa alfandegaria com link"),
    ("es", "estafa de familiar en apuros pidiendo transferencia urgente sin avisar a nadie"),
    ("es", "falso aviso de aduana o banco con enlace acortado pidiendo codigo SMS"),
    ("fr", "faux SMS de livraison ou banque demandant une verification urgente sur un lien"),
    ("hi-en", "Hinglish fake KYC expiry or UPI refund scam asking for OTP immediately"),
    ("de", "Enkeltrick WhatsApp Betrug mit neuer Nummer und dringender Ueberweisung"),
]

HARD_BENIGN_SCENARIOS = [
    ("en", "genuine bank 2FA alert warning never to share the code, no suspicious link"),
    ("pt-BR", "aviso legitimo de codigo de seguranca do banco dizendo para nunca compartilhar"),
    ("es", "mensaje real de un familiar avisando que llego bien o pidiendo confirmar cena"),
    ("en", "legitimate urgent message from family member asking to call back on their normal number, no money asked"),
    ("pt-BR", "notificacao real de consulta medica ou entrega dos Correios sem link estranho"),
    ("hi-en", "genuine Hinglish message from a friend confirming weekend travel plans"),
]

PROMPT_TEMPLATE = """Generate 6 distinct, realistic short messaging examples (SMS, WhatsApp, or phone call transcript) for defensive anti-scam classifier training.
Language: {lang}
Category: {kind}
Theme: {theme}

Return ONLY a valid JSON array where each element has:
- "text": string (natural, varied phrasing, 1-3 sentences)
- "label": {label}
- "tactics": array of 7 binary integers (0 or 1) corresponding strictly to {tactics}
"""


def parse_json_array(raw: str) -> list[dict]:
    start = raw.find("[")
    end = raw.rfind("]")
    if start == -1 or end == -1 or end <= start:
        return []
    try:
        items = json.loads(raw[start : end + 1])
        valid = []
        for item in items:
            if not isinstance(item, dict):
                continue
            text = str(item.get("text", "")).strip()
            tactics = item.get("tactics", [0] * len(TACTIC_IDS))
            if len(text) < 12 or not isinstance(tactics, list) or len(tactics) != len(TACTIC_IDS):
                continue
            valid.append({
                "text": text[:1600],
                "label": int(bool(item.get("label", 0))),
                "tactics": [1 if int(v) else 0 for v in tactics],
            })
        return valid
    except Exception:
        return []


def main():
    parser = argparse.ArgumentParser(description="Synthesize multilingual scam/benign examples on Colab G4")
    parser.add_argument("--model", default="Qwen/Qwen2.5-14B-Instruct")
    parser.add_argument("--output", type=Path, default=Path("training/data/text/synthetic_g4.jsonl"))
    parser.add_argument("--rounds", type=int, default=40, help="40 rounds x 6 examples ~= 240 examples; use 400+ for full run")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    rng = random.Random(args.seed)
    tokenizer = AutoTokenizer.from_pretrained(args.model)
    model = AutoModelForCausalLM.from_pretrained(
        args.model,
        torch_dtype=torch.bfloat16,
        device_map="auto",
    )

    args.output.parent.mkdir(parents=True, exist_ok=True)
    written = 0

    with args.output.open("a", encoding="utf-8") as f:
        for step in range(args.rounds):
            is_scam = (step % 3) != 2
            lang, theme = rng.choice(SCENARIOS if is_scam else HARD_BENIGN_SCENARIOS)
            prompt = PROMPT_TEMPLATE.format(
                lang=lang,
                kind="SCAM / SOCIAL ENGINEERING" if is_scam else "HARD BENIGN (SAFE, NOT A SCAM)",
                theme=theme,
                label=1 if is_scam else 0,
                tactics=TACTIC_IDS,
            )
            messages = [{"role": "user", "content": prompt}]
            chat = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
            inputs = tokenizer(chat, return_tensors="pt").to(model.device)
            with torch.no_grad():
                out = model.generate(
                    **inputs,
                    max_new_tokens=900,
                    temperature=0.85,
                    top_p=0.92,
                    do_sample=True,
                )
            gen = tokenizer.decode(out[0][inputs["input_ids"].shape[1] :], skip_special_tokens=True)
            items = parse_json_array(gen)
            for item in items:
                item["label"] = 1 if is_scam else 0
                if not is_scam:
                    item["tactics"] = [0] * len(TACTIC_IDS)
                item["source"] = f"synth_g4_{lang}"
                f.write(json.dumps(item, ensure_ascii=False) + "\n")
                written += 1
            if (step + 1) % 10 == 0:
                print(f"[synth_g4] round {step + 1}/{args.rounds} | total written={written}")

    print(f"Done. Wrote {written} multilingual synthetic samples to {args.output}")


if __name__ == "__main__":
    main()
