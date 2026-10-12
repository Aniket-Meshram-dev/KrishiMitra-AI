# Production Dockerfile for KrishiMitra AI FastAPI Backend
# Lightweight Python 3.11 with CPU-only PyTorch (optimal for free-tier 512MB RAM hosting)
FROM python:3.11-slim

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy dependency specifications
COPY requirements.txt .

# Install CPU-only PyTorch first (saves ~2.5GB over GPU wheels) then remaining requirements
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu torch torchvision \
    && pip install --no-cache-dir -r requirements.txt

# Copy server code and ML models
COPY . /app/server

ENV PYTHONUNBUFFERED=1 \
    PORT=8000 \
    ENV=production \
    PYTHONPATH=/app

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

CMD ["uvicorn", "server.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
