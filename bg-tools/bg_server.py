"""Custom rembg HTTP server with CUDA fixes:
- BiRefNet models run as fp16 (bypasses the broken fp32 cuDNN frontend path on this machine;
  consistent ~0.6s inference vs 1.5s-then-70s pathology)
- provider_options: arena_extend_strategy=kSameAsRequested (no VRAM hog),
  cudnn_conv_algo_search=HEURISTIC
- explicit CUDA providers
- LRU session cache (max 2) so models coexist without exceeding 8GB VRAM
API identical to rembg's own server: POST /api/remove (multipart file + model).
"""
import gc
import os
import sys
import threading
from collections import OrderedDict

# pythonw.exe (no console window) has None stdout/stderr — redirect to devnull so
# print()/logging never crash the server.
if sys.stdout is None:
    sys.stdout = open(os.devnull, "w", encoding="utf-8")
if sys.stderr is None:
    sys.stderr = open(os.devnull, "w", encoding="utf-8")

import uvicorn
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.responses import Response

import onnxruntime as ort

# --- point BiRefNet sessions at the fp16 model files ---
import rembg.sessions.base as rb
from rembg.sessions.birefnet_general import BiRefNetSessionGeneral
from rembg.sessions.birefnet_portrait import BiRefNetSessionPortrait

MODELS_DIR = r"E:\ProjectCode\DeepSeekHarnessWorkbook\.bg-tools\models"


def _fp16_model(cls, *args, **kwargs):
    return MODELS_DIR + "\\" + cls.name() + "-fp16.onnx"


BiRefNetSessionGeneral.download_models = classmethod(_fp16_model)
BiRefNetSessionPortrait.download_models = classmethod(_fp16_model)

# --- patch InferenceSession to inject provider options ---
_orig_inference_session = ort.InferenceSession
_CUDA_OPTS = {
    "arena_extend_strategy": "kSameAsRequested",
    "cudnn_conv_algo_search": "HEURISTIC",
    "gpu_mem_limit": 6 * 1024 * 1024 * 1024,  # cap arena at 6GB, leave headroom for workspaces
}


def _patched_inference_session(path_or_bytes, sess_options=None, providers=None, provider_options=None, **kwargs):
    if providers and "CUDAExecutionProvider" in providers and not provider_options:
        provider_options = [_CUDA_OPTS, {}]
    return _orig_inference_session(
        path_or_bytes, sess_options=sess_options, providers=providers,
        provider_options=provider_options, **kwargs
    )


rb.ort.InferenceSession = _patched_inference_session

from rembg.bg import remove  # noqa: E402
from rembg.session_factory import new_session  # noqa: E402

app = FastAPI(title="rembg-cuda-fp16", version="2.0")

# --- LRU session cache (2 entries) ---
_cache = OrderedDict()
_lock = threading.Lock()


def get_session(model: str):
    with _lock:
        if model in _cache:
            _cache.move_to_end(model)
            return _cache[model]
        print(f"loading session: {model} ...", flush=True)
        sess = new_session(model, providers=["CUDAExecutionProvider", "CPUExecutionProvider"])
        _cache[model] = sess
        while len(_cache) > 1:
            _cache.popitem(last=False)
        gc.collect()
        print(f"session ready: {model} (cache={list(_cache)})", flush=True)
        return sess


@app.post("/api/remove")
async def post_index(
    file: UploadFile = File(...),
    model: str = Form(default="u2net"),
):
    import anyio.to_thread
    content = await file.read()
    session = get_session(model)
    result = await anyio.to_thread.run_sync(lambda: remove(content, session=session))
    return Response(content=result, media_type="image/png")


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=7000, log_level="info")
