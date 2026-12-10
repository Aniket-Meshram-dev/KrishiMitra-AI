# Production Dockerfile for KrishiMitra AI FastAPI Backend
# Compatible with Hugging Face Spaces (Docker, port 7860) and Render/Railway
FROM python:3.11-slim

# Install minimal system dependencies for OpenCV/ONNX & healthcheck
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libglib2.0-0 \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user for Hugging Face Spaces compatibility
RUN useradd -m -u 1000 user
WORKDIR /app

COPY requirements.txt .

# Install CPU-only PyTorch wheels first (much smaller image) then remaining deps
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu torch torchvision \
    && pip install --no-cache-dir -r requirements.txt

COPY --chown=user:user . /app/server

USER user

ENV PYTHONUNBUFFERED=1 \
    PORT=7860 \
    ENV=production \
    PYTHONPATH=/app \
    HOME=/home/user

EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=8s --start-period=20s --retries=3 \
    CMD curl -f http://localhost:${PORT}/health || exit 1

CMD ["sh", "-c", "uvicorn server.app.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
