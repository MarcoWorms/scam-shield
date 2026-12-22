import torch
import torch.nn as nn


class SqueezeExcite2d(nn.Module):
    def __init__(self, channels: int, reduction: int = 4):
        super().__init__()
        mid = max(8, channels // reduction)
        self.pool = nn.AdaptiveAvgPool2d(1)
        self.fc = nn.Sequential(
            nn.Conv2d(channels, mid, kernel_size=1),
            nn.SiLU(inplace=True),
            nn.Conv2d(mid, channels, kernel_size=1),
            nn.Sigmoid(),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return x * self.fc(self.pool(x))


class DepthwiseSeparableSEBlock(nn.Module):
    """100% standard ONNX ops (Conv2d, BatchNorm2d, SiLU, AdaptiveAvgPool2d) for fast WASM execution."""

    def __init__(self, in_ch: int, out_ch: int, stride: tuple[int, int] = (1, 1)):
        super().__init__()
        self.use_res = in_ch == out_ch and stride == (1, 1)
        self.net = nn.Sequential(
            nn.Conv2d(in_ch, in_ch, kernel_size=3, stride=stride, padding=1, groups=in_ch, bias=False),
            nn.BatchNorm2d(in_ch),
            nn.SiLU(inplace=True),
            nn.Conv2d(in_ch, out_ch, kernel_size=1, bias=False),
            nn.BatchNorm2d(out_ch),
            nn.SiLU(inplace=True),
            SqueezeExcite2d(out_ch),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        out = self.net(x)
        return out + x if self.use_res else out


class VoiceGuardTiny(nn.Module):
    """
    Browser-native audio deepfake student (~1.1M params -> ~1.3 MB INT8 ONNX).
    Input:  features (B, 2, 64, 401) [Log-Mel + LFCC]
    Output: spoof_logit (B,) where sigmoid(spoof_logit / T) = P(synthetic/cloned voice)
    """

    def __init__(self, width: int = 48, dropout: float = 0.2):
        super().__init__()
        self.stem = nn.Sequential(
            nn.Conv2d(2, width, kernel_size=3, stride=(2, 2), padding=1, bias=False),
            nn.BatchNorm2d(width),
            nn.SiLU(inplace=True),
        )
        self.stage1 = nn.Sequential(
            DepthwiseSeparableSEBlock(width, width * 2, stride=(2, 2)),
            DepthwiseSeparableSEBlock(width * 2, width * 2, stride=(1, 1)),
        )
        self.stage2 = nn.Sequential(
            DepthwiseSeparableSEBlock(width * 2, width * 4, stride=(2, 2)),
            DepthwiseSeparableSEBlock(width * 4, width * 4, stride=(1, 1)),
            DepthwiseSeparableSEBlock(width * 4, width * 4, stride=(1, 1)),
        )
        self.stage3 = nn.Sequential(
            DepthwiseSeparableSEBlock(width * 4, width * 6, stride=(2, 2)),
            DepthwiseSeparableSEBlock(width * 6, width * 6, stride=(1, 1)),
        )
        feat_dim = width * 6
        self.head = nn.Sequential(
            nn.Dropout(dropout),
            nn.Linear(feat_dim * 2, 128),
            nn.SiLU(inplace=True),
            nn.Dropout(dropout * 0.5),
            nn.Linear(128, 1),
        )

    def forward(self, features: torch.Tensor) -> torch.Tensor:
        x = self.stem(features)
        x = self.stage1(x)
        x = self.stage2(x)
        x = self.stage3(x)
        # Attentive-style mean + std statistics pooling across time & frequency
        mean = x.mean(dim=(2, 3))
        var = ((x - mean.unsqueeze(-1).unsqueeze(-1)) ** 2).mean(dim=(2, 3))
        std = torch.sqrt(var + 1e-5)
        pooled = torch.cat([mean, std], dim=1)
        return self.head(pooled).squeeze(-1)


class WavLMDeepfakeTeacher(nn.Module):
    """High-capacity Colab G4 teacher (e.g. microsoft/wavlm-base-plus or facebook/wav2vec2-xls-r-300m)."""

    def __init__(self, backbone_name: str = "microsoft/wavlm-base-plus", dropout: float = 0.2):
        super().__init__()
        from transformers import AutoModel

        self.backbone_name = backbone_name
        self.ssl = AutoModel.from_pretrained(backbone_name)
        hidden = self.ssl.config.hidden_size
        self.attn = nn.Sequential(nn.Linear(hidden, 128), nn.Tanh(), nn.Linear(128, 1))
        self.classifier = nn.Sequential(
            nn.Dropout(dropout),
            nn.Linear(hidden * 2, 128),
            nn.GELU(),
            nn.Linear(128, 1),
        )

    def forward(self, waveforms: torch.Tensor) -> torch.Tensor:
        hidden = self.ssl(waveforms).last_hidden_state  # (B, T, H)
        weights = torch.softmax(self.attn(hidden), dim=1)
        mean = (hidden * weights).sum(dim=1)
        std = torch.sqrt(((hidden - mean.unsqueeze(1)) ** 2 * weights).sum(dim=1).clamp(min=1e-5))
        return self.classifier(torch.cat([mean, std], dim=-1)).squeeze(-1)
