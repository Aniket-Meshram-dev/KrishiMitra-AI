"""
Export trained PyTorch disease checkpoints (.pth) to quantized ONNX (.onnx) + JSON metadata
for memory-efficient CPU serving (e.g., 512 MB Render containers) with ONNX Runtime.

Usage:
    server\\.venv\\Scripts\\python.exe -m server.ml_engine.disease_detector.export_onnx
"""

import json
import os
import torch
from onnxruntime.quantization import QuantType, quantize_dynamic

from server.ml_engine.disease_detector.predictor import DiseasePredictor


def _export_checkpoint(model: torch.nn.Module, metadata: dict, onnx_path: str) -> None:
    tmp_fp32 = f"{onnx_path}.tmp_fp32.onnx"
    dummy_input = torch.randn(1, 3, 224, 224)
    model.eval()
    torch.onnx.export(
        model,
        dummy_input,
        tmp_fp32,
        input_names=["input"],
        output_names=["logits"],
        dynamic_axes={"input": {0: "batch"}, "logits": {0: "batch"}},
        opset_version=17,
        dynamo=False,
    )
    quantize_dynamic(
        model_input=tmp_fp32,
        model_output=onnx_path,
        weight_type=QuantType.QUInt8,
        op_types_to_quantize=["MatMul", "Gemm"],
    )
    if os.path.exists(tmp_fp32):
        os.remove(tmp_fp32)

    meta_path = f"{onnx_path}.json"
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, ensure_ascii=False, indent=2)

    size_mb = os.path.getsize(onnx_path) / (1024 * 1024)
    print(f"[export_onnx] Exported {os.path.basename(onnx_path)} ({size_mb:.2f} MB) + metadata")


def main() -> None:
    base_dir = os.path.dirname(os.path.abspath(__file__))
    predictor = DiseasePredictor()

    if predictor.torch_model is None:
        raise RuntimeError(f"Primary PyTorch model failed to load: {predictor.model_status}")

    main_onnx = os.path.join(base_dir, "best_disease_model.onnx")
    _export_checkpoint(
        predictor.torch_model,
        {
            "arch": predictor.model_arch,
            "timm_model_name": predictor.timm_model_name,
            "class_names": list(predictor.class_names),
            "temperature": float(predictor.temperature),
        },
        main_onnx,
    )

    if predictor.orange_model is not None and predictor.orange_classes:
        orange_onnx = os.path.join(base_dir, "orange_disease_model.onnx")
        _export_checkpoint(
            predictor.orange_model,
            {
                "arch": predictor.model_arch,
                "timm_model_name": predictor.timm_model_name,
                "class_names": list(predictor.orange_classes),
                "temperature": float(predictor.orange_temp),
            },
            orange_onnx,
        )


if __name__ == "__main__":
    main()
