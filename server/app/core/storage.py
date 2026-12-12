import hashlib
import logging
import time
import uuid
from typing import Optional
import httpx
from server.app.core.config import settings

logger = logging.getLogger("krishimitra.storage")


def upload_image_to_cloud(
    image_bytes: bytes,
    folder: str = "scans",
    extension: str = "jpg",
    content_type: str = "image/jpeg",
) -> Optional[str]:
    """
    Uploads image bytes directly to Cloudinary Free Tier Cloud Storage (never writes to local ephemeral disk).
    Supports:
      1. Cloudinary signed upload via HTTPS REST API (CLOUDINARY_CLOUD_NAME + API_KEY + API_SECRET)
      2. Cloudinary unsigned preset fallback (CLOUDINARY_CLOUD_NAME + CLOUDINARY_UPLOAD_PRESET)
    Returns the stored HTTPS URL, or None if cloud storage is not configured.
    """
    ext = (extension or "jpg").lstrip(".").lower()[:8]
    if ext not in ("jpg", "jpeg", "png", "webp"):
        ext = "jpg"

    # 1. Cloudinary Signed Upload (Free Tier HTTPS Upload)
    if settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET:
        try:
            ts = str(int(time.time()))
            public_id = f"krishimitra/{folder}/{uuid.uuid4().hex}"
            params_to_sign = f"folder=krishimitra/{folder}&public_id={public_id}&timestamp={ts}{settings.CLOUDINARY_API_SECRET}"
            signature = hashlib.sha1(params_to_sign.encode("utf-8")).hexdigest()

            url = f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/image/upload"
            files = {"file": (f"upload.{ext}", image_bytes, content_type)}
            data = {
                "api_key": settings.CLOUDINARY_API_KEY,
                "timestamp": ts,
                "folder": f"krishimitra/{folder}",
                "public_id": public_id,
                "signature": signature,
            }
            resp = httpx.post(url, data=data, files=files, timeout=12.0)
            if resp.status_code == 200:
                return resp.json().get("secure_url")
            logger.warning(f"Cloudinary upload returned {resp.status_code}: {resp.text[:120]}")
        except Exception as exc:
            logger.warning(f"Cloudinary upload failed: {exc}")

    # Unsigned Cloudinary preset fallback
    if settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_UPLOAD_PRESET:
        try:
            url = f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/image/upload"
            files = {"file": (f"upload.{ext}", image_bytes, content_type)}
            data = {"upload_preset": settings.CLOUDINARY_UPLOAD_PRESET, "folder": f"krishimitra/{folder}"}
            resp = httpx.post(url, data=data, files=files, timeout=12.0)
            if resp.status_code == 200:
                return resp.json().get("secure_url")
        except Exception as exc:
            logger.warning(f"Cloudinary unsigned upload failed: {exc}")

    return None
