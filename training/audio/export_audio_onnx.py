import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch
from onnxruntime.quantization import QuantType, quantize_dynamic

from training.audio.model import VoiceGuardTiny


def main():
    parser = argparse.ArgumentParser(description="Export calibrated VoiceGuardTiny student to INT8 ONNX")
    parser.add_argument("--checkpoint", type=Path, default=Path("training/checkpoints/audio/voiceguard_best.pt"))
    parser.add_argument("--output-dir", type=Path, default=Path("training/exported_models"))
    args = parser.parse_args()

    ckpt = torch.load(args.checkpoint, map_location="cpu", weights_only=False)
    model = VoiceGuardTiny(width=ckpt.get("width", 48))
    model.load_state_dict(ckpt["state_dict"])
    model.eval()

    args.output_dir.mkdir(parents=True, exist_ok=True)
    fp32_path = args.output_dir / "voiceguard_fp32.onnx"
    int8_path = args.output_dir / "voiceguard_int8.onnx"

    dummy = torch.randn(1, 2, 64, 401, dtype=torch.float32)
    export_kwargs = dict(
        export_params=True,
        opset_version=17,
        do_constant_folding=True,
        input_names=["features"],
        output_names=["spoof_logit"],
        dynamic_axes={"features": {0: "batch"}, "spoof_logit": {0: "batch"}},
    )
    try:
        torch.onnx.export(model, dummy, str(fp32_path), dynamo=False, **export_kwargs)
    except TypeError:
        torch.onnx.export(model, dummy, str(fp32_path), **export_kwargs)

    quantize_dynamic(str(fp32_path), str(int8_path), weight_type=QuantType.QUInt8)
    fp32_path.unlink(missing_ok=True)

    with torch.no_grad():
        pt_out = model(dummy).numpy()
    sess = ort.InferenceSession(str(int8_path), providers=["CPUExecutionProvider"])
    ort_out = sess.run(None, {"features": dummy.numpy()})[0]
    delta = float(np.max(np.abs(pt_out - ort_out)))
    size_mb = int8_path.stat().st_size / (1024 * 1024)
    print(f"Exported {int8_path} ({size_mb:.2f} MB) | INT8 max logit delta={delta:.4f}")

    manifest_path = args.output_dir / "manifest.json"
    manifest = (
        json.loads(manifest_path.read_text(encoding="utf-8"))
        if manifest_path.exists()
        else {"schemaVersion": 1, "calibration": {}, "models": {}}
    )
    temp = ckpt.get("calibration", {}).get("temperature", 1.0)
    manifest["calibration"]["audioTemperature"] = temp
    manifest["models"]["audio"] = {
        "name": "scamshield-voiceguard-tiny-int8",
        "file": int8_path.name,
        "available": True,
        "temperature": temp,
        "bytes": int8_path.stat().st_size,
        "sha256": hashlib.sha256(int8_path.read_bytes()).hexdigest(),
        "valMetrics": ckpt.get("calibration", {}),
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
