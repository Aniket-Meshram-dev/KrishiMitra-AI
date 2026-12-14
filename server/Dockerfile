# Production Dockerfile for KrishiMitra AI FastAPI Backend
# Optimized with ONNX Runtime to run comfortably within Render 512 MB Free Tier
FROM python:3.11-slim

# Install minimal system dependencies for OpenCV/ONNX & healthcheck
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libglib2.0-0 \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user for container security
RUN useradd -m -u 1000 user
WORKDIR /app

COPY requirements-render.txt .

# Install lightweight ONNX + FastAPI dependencies (no heavy PyTorch/CUDA/timm runtime)
RUN pip install --no-cache-dir -r requirements-render.txt

COPY --chown=user:user . /app/server

USER user

ENV PYTHONUNBUFFERED=1 \
    PORT=7860 \
    ENV=production \
    PYTHONPATH=/app \
    HOME=/home/user \
    USE_ONNX_RUNTIME=1 \
    OMP_NUM_THREADS=1 \
    OPENBLAS_NUM_THREADS=1 \
    MALLOC_ARENA_MAX=2 \
    MALLOC_TRIM_THRESHOLD_=131072

EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=8s --start-period=20s --retries=3 \
    CMD curl -f http://localhost:${PORT}/health || exit 1

CMD ["sh", "-c", "uvicorn server.app.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
