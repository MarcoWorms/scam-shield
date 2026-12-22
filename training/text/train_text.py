import argparse
import json
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset
from transformers import AutoConfig, AutoModel, AutoTokenizer, get_cosine_schedule_with_warmup

from training.common.calibration import evaluate_calibration
from training.common.taxonomy import TACTIC_IDS


class MultiTaskScamClassifier(nn.Module):
    """mmBERT-small (or any HF encoder) with joint scam logit + 7 tactic logits."""

    def __init__(self, backbone_name: str, num_tactics: int = len(TACTIC_IDS), dropout: float = 0.15, for_export: bool = False):
        super().__init__()
        self.config = AutoConfig.from_pretrained(backbone_name)
        if hasattr(self.config, "reference_compile"):
            self.config.reference_compile = False
        if hasattr(self.config, "use_cache"):
            self.config.use_cache = False
        load_kwargs = {"config": self.config}
        if for_export:
            self.config._attn_implementation = "eager"
            load_kwargs["attn_implementation"] = "eager"
            load_kwargs["torch_dtype"] = torch.float32
        self.encoder = AutoModel.from_pretrained(backbone_name, **load_kwargs)
        hidden = self.config.hidden_size
        self.drop = nn.Dropout(dropout)
        self.scam_head = nn.Linear(hidden, 1)
        self.tactic_head = nn.Linear(hidden, num_tactics)

    def forward(self, input_ids: torch.Tensor, attention_mask: torch.Tensor):
        out = self.encoder(input_ids=input_ids, attention_mask=attention_mask)
        mask = attention_mask.unsqueeze(-1).float()
        pooled = (out.last_hidden_state * mask).sum(dim=1) / mask.sum(dim=1).clamp(min=1e-6)
        pooled = self.drop(pooled)
        scam_logit = self.scam_head(pooled).squeeze(-1)
        tactic_logits = self.tactic_head(pooled)
        return scam_logit, tactic_logits


class ScamJsonlDataset(Dataset):
    def __init__(self, path: Path, tokenizer, max_length: int = 256):
        self.rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
        self.tokenizer = tokenizer
        self.max_length = max_length

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, idx):
        row = self.rows[idx]
        enc = self.tokenizer(
            row["text"],
            truncation=True,
            max_length=self.max_length,
            padding="max_length",
            return_tensors="pt",
        )
        return {
            "input_ids": enc["input_ids"].squeeze(0),
            "attention_mask": enc["attention_mask"].squeeze(0),
            "label": torch.tensor(float(row["label"]), dtype=torch.float32),
            "tactics": torch.tensor(row["tactics"], dtype=torch.float32),
        }


def evaluate(model, loader, device):
    model.eval()
    all_logits, all_labels = [], []
    with torch.no_grad():
        for batch in loader:
            input_ids = batch["input_ids"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            scam_logit, _ = model(input_ids, attention_mask)
            all_logits.append(scam_logit.float().cpu().numpy())
            all_labels.append(batch["label"].numpy())
    logits = np.concatenate(all_logits)
    labels = np.concatenate(all_labels)
    return evaluate_calibration(logits, labels)


def main():
    parser = argparse.ArgumentParser(description="Train multilingual ScamShield text detector on Colab G4")
    parser.add_argument("--backbone", default="jhu-clsp/mmBERT-small")
    parser.add_argument("--data-dir", type=Path, default=Path("training/data/text"))
    parser.add_argument("--output-dir", type=Path, default=Path("training/checkpoints/text"))
    parser.add_argument("--epochs", type=int, default=4)
    parser.add_argument("--batch-size", type=int, default=64)
    parser.add_argument("--lr", type=float, default=3e-5)
    parser.add_argument("--max-length", type=int, default=256)
    parser.add_argument("--resume", action="store_true", help="Resume from output_dir/latest.pt if present")
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    use_bf16 = device.type == "cuda" and torch.cuda.is_bf16_supported()
    print(f"Training {args.backbone} on {device} (bf16={use_bf16})")

    tokenizer = AutoTokenizer.from_pretrained(args.backbone)
    train_ds = ScamJsonlDataset(args.data_dir / "train.jsonl", tokenizer, args.max_length)
    val_ds = ScamJsonlDataset(args.data_dir / "val.jsonl", tokenizer, args.max_length)

    train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True, num_workers=2, pin_memory=True)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size * 2, shuffle=False, num_workers=2)

    model = MultiTaskScamClassifier(args.backbone).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=0.01)
    total_steps = max(1, len(train_loader) * args.epochs)
    scheduler = get_cosine_schedule_with_warmup(optimizer, int(total_steps * 0.08), total_steps)

    n_pos = sum(1 for r in train_ds.rows if int(r["label"]) == 1)
    n_neg = max(1, len(train_ds.rows) - n_pos)
    pos_weight = torch.tensor([min(4.0, max(0.25, n_neg / max(1, n_pos)))], device=device)
    bce_scam = nn.BCEWithLogitsLoss(pos_weight=pos_weight)
    bce_tactics = nn.BCEWithLogitsLoss()

    args.output_dir.mkdir(parents=True, exist_ok=True)
    start_epoch = 1
    best_f1 = -1.0
    latest_path = args.output_dir / "latest.pt"
    if args.resume and latest_path.exists():
        saved = torch.load(latest_path, map_location=device, weights_only=False)
        model.load_state_dict(saved["state_dict"])
        optimizer.load_state_dict(saved["optimizer"])
        start_epoch = int(saved.get("epoch", 0)) + 1
        best_f1 = float(saved.get("best_f1", -1.0))
        print(f"Resumed from {latest_path} at epoch {start_epoch} (best F1={best_f1:.4f})")

    for epoch in range(start_epoch, args.epochs + 1):
        model.train()
        running_loss = 0.0
        for batch in train_loader:
            optimizer.zero_grad(set_to_none=True)
            input_ids = batch["input_ids"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            labels = batch["label"].to(device)
            tactics = batch["tactics"].to(device)

            with torch.autocast(device_type=device.type, dtype=torch.bfloat16, enabled=use_bf16):
                scam_logit, tactic_logits = model(input_ids, attention_mask)
                loss = bce_scam(scam_logit, labels) + 0.35 * bce_tactics(tactic_logits, tactics)

            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            scheduler.step()
            running_loss += float(loss.item())

        metrics = evaluate(model, val_loader, device)
        print(f"Epoch {epoch}/{args.epochs} | loss={running_loss / max(1, len(train_loader)):.4f} | val={metrics}")

        if metrics["f1"] >= best_f1:
            best_f1 = metrics["f1"]
            torch.save(
                {
                    "backbone": args.backbone,
                    "state_dict": model.state_dict(),
                    "calibration": metrics,
                    "tactic_ids": TACTIC_IDS,
                    "max_length": args.max_length,
                },
                args.output_dir / "best.pt",
            )
            tokenizer.save_pretrained(args.output_dir / "tokenizer")
            (args.output_dir / "val_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
            print(f"Saved new best checkpoint (val F1={best_f1:.4f}, T={metrics['temperature']})")

        torch.save(
            {
                "epoch": epoch,
                "best_f1": best_f1,
                "state_dict": model.state_dict(),
                "optimizer": optimizer.state_dict(),
            },
            latest_path,
        )


if __name__ == "__main__":
    main()
