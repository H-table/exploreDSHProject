import os
import time

import onnx
from onnxconverter_common import float16

models_dir = r"E:\ProjectCode\DeepSeekHarnessWorkbook\.bg-tools\models"
for name in ["birefnet-general", "birefnet-portrait"]:
    src = os.path.join(models_dir, name + ".onnx")
    dst = os.path.join(models_dir, name + "-fp16.onnx")
    if os.path.exists(dst):
        print(f"{dst} exists, skipping")
        continue
    t0 = time.time()
    print(f"loading {src} ...", flush=True)
    m = onnx.load(src)
    print(f"converting {name} to fp16 ...", flush=True)
    m16 = float16.convert_float_to_float16(m, keep_io_types=True)
    onnx.save(m16, dst)
    print(f"saved {dst} ({round(os.path.getsize(dst) / 1e6)} MB) in {round(time.time() - t0, 1)}s", flush=True)
print("done")
