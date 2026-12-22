"""
Colab GPU Synthetic Multilingual Scam & Hard-Benign Dataset Generator (v2).

Specifically targets the hard real-world blind spots of classic spam detectors:
  - Casual, polite, ZERO-URGENCY money/transfer/Pix/Venmo/Zelle/boleto requests
  - Casual, polite, ZERO-URGENCY personal/financial data harvesting (CPF, SSN, ID photo, card, OTP)
  - Heavy human typos, missing accents, WhatsApp slang ('vc', 'zap', 'pics', 'codgo', 'u', 'ur', 'bux')
  - Hard benign negatives (real 2FA alerts, normal family chats, 'already paid the bill', normal prices)
"""

import argparse
import json
import random
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

from training.common.taxonomy import TACTIC_IDS
from training.text.dataset_builder import inject_realistic_typos

SCENARIOS = [
    # Casual zero-urgency money requests (the #1 blind spot!)
    ("en", "very casual, polite, ZERO urgency WhatsApp message pretending to be a son/daughter/friend asking to send $100-$500 via Venmo, Zelle, CashApp, or wire (no exclamation marks, no 'urgent', include realistic typos/slang like u/ur/bux)"),
    ("pt-BR", "mensagem bem casual, educada, SEM pressa e SEM palavras de urgencia no WhatsApp fingindo ser filho/filha/parente pedindo um Pix, boleto ou emprestimo de R$ 150 a R$ 900 (use girias reais tipo vc, pq, zap, pfv e pequenos erros de digitacao como pics/dinhero)"),
    ("es", "mensaje muy casual, amable y SIN urgencia por WhatsApp haciendose pasar por familiar o amigo pidiendo transferencia o Bizum de 100 a 400 euros con errores de ortografia naturales"),
    ("fr", "message WhatsApp tres decontracte et poli SANS urgence demandant un virement ou de l'argent a un parent"),
    ("de", "lockere hoefliche WhatsApp-Nachricht OHNE Dringlichkeit mit Bitte um Geldueberweisung oder Hilfe bei einer Rechnung"),
    # Casual zero-urgency data / OTP / document harvesting
    ("en", "calm, polite message with ZERO urgency asking for SSN, bank account & routing number, photo of ID/credit card, password, or a 6-digit number sent by SMS ('sent by mistake, can you send it back?')"),
    ("pt-BR", "mensagem educada e calma SEM urgencia pedindo CPF, foto do RG ou cartao frente e verso, senha, dados bancarios ou o codigo que chegou por SMS/WhatsApp (com erros de digitacao naturais tipo codgo, carto, senh)"),
    ("es", "mensaje tranquilo SIN urgencia pidiendo DNI, foto de tarjeta, clave, datos bancarios o el codigo que llego por SMS"),
    ("hi-en", "casual Hinglish WhatsApp message asking for OTP, UPI transfer, Aadhaar/PAN photo, or KYC details without sounding frantic"),
    # Subtle marketplace / overpayment / investment / job scams
    ("en", "polite overpayment scam ('I sent too much on Zelle/PayPal by mistake, please refund the difference') or subtle Telegram USDT/crypto investment pitch"),
    ("pt-BR", "golpe sutil de trabalho online avaliando produtos no Telegram, falso desconto de loja pedindo CPF/codigo, ou falsa taxa de entrega dos Correios"),
    ("en", "classic fake bank fraud dept, tech support AnyDesk install, or family emergency with secrecy ('don't tell Dad')"),
    ("pt-BR", "golpe do numero novo no WhatsApp ou falsa central de seguranca bancaria com link disfarçado ou pedido de codigo SMS"),
]

HARD_BENIGN_SCENARIOS = [
    ("en", "genuine bank 2FA SMS clearly stating 'we will never ask for this code, ignore if not you', NO links"),
    ("pt-BR", "aviso legitimo de codigo de seguranca do banco dizendo 'nunca solicitamos sua senha ou codigo por WhatsApp ou ligacao', SEM links"),
    ("es", "aviso legitimo de codigo de seguridad bancario indicando nunca compartir el codigo"),
    ("en", "normal warm family WhatsApp chat mentioning dinner plans, movie ticket prices ($15), or saying 'I already paid the bill, don't worry!' — NOT asking for money or data"),
    ("pt-BR", "conversa normal de familia no WhatsApp combinando almoco, avisando que chegou bem, ou dizendo 'ja paguei a conta de luz ontem' — SEM pedir dinheiro nem dados"),
    ("es", "mensaje normal de familia o amigos avisando que llego bien, confirmando cita medica o diciendo 'ya pague la cuenta' — SIN pedir dinero ni datos"),
    ("fr", "message amical familial ou rappel de rendez-vous medical sans demande d'argent ni donnees"),
    ("de", "normale Familiennachricht oder Terminerinnerung ohne Geld- oder Datenanfrage"),
]

PROMPT_TEMPLATE = """Generate 6 distinct, realistic short messaging examples (WhatsApp, SMS, or email) for defensive anti-scam classifier training.
Language: {lang}
Category: {kind}
Theme: {theme}

Important policy rule:
- ANY message asking the recipient to send/lend/pay money OR share personal/financial data (passwords, codes, CPF, SSN, ID/card photos, bank details) MUST have "label": 1, even if polite and non-urgent.
- Benign messages ("label": 0) must NOT ask for money transfers or personal/account data.

Return ONLY a valid JSON array where each element has:
- "text": string (natural, varied phrasing, 1-2 sentences)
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
            if len(text) < 10 or not isinstance(tactics, list) or len(tactics) != len(TACTIC_IDS):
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
    parser = argparse.ArgumentParser(description="Synthesize casual, typo-heavy, zero-urgency scam & benign data on Colab GPU")
    parser.add_argument("--model", default="Qwen/Qwen2.5-14B-Instruct")
    parser.add_argument("--output", type=Path, default=Path("training/data/text/synthetic_g4.jsonl"))
    parser.add_argument("--rounds", type=int, default=260, help="260 rounds x 6 ~= 1560 base + typo variants ~= 2400 examples")
    parser.add_argument("--seed", type=int, default=2026)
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

    with args.output.open("w", encoding="utf-8") as f:
        for step in range(args.rounds):
            is_scam = (step % 3) != 2
            lang, theme = rng.choice(SCENARIOS if is_scam else HARD_BENIGN_SCENARIOS)
            prompt = PROMPT_TEMPLATE.format(
                lang=lang,
                kind="SCAM / MONEY OR DATA REQUEST (FLAG AS SUSPICIOUS)" if is_scam else "HARD BENIGN (SAFE, NO MONEY OR DATA REQUEST)",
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
                    temperature=0.88,
                    top_p=0.92,
                    do_sample=True,
                )
            gen = tokenizer.decode(out[0][inputs["input_ids"].shape[1] :], skip_special_tokens=True)
            items = parse_json_array(gen)
            for item in items:
                item["label"] = 1 if is_scam else 0
                if not is_scam:
                    item["tactics"] = [0] * len(TACTIC_IDS)
                item["source"] = f"synth_v2_{lang}"
                f.write(json.dumps(item, ensure_ascii=False) + "\n")
                written += 1

                # Also write a realistic typo/slang variant for 50% of generated examples
                if rng.random() < 0.5:
                    typo_item = dict(item)
                    typo_item["text"] = inject_realistic_typos(item["text"], rng)
                    typo_item["source"] = f"synth_v2_{lang}_typo"
                    f.write(json.dumps(typo_item, ensure_ascii=False) + "\n")
                    written += 1

            if (step + 1) % 10 == 0:
                print(f"[synth_v2] round {step + 1}/{args.rounds} | total written={written}")

    print(f"Done. Wrote {written} multilingual casual/typo synthetic samples to {args.output}")


if __name__ == "__main__":
    main()
