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
    Uploads image bytes directly to Cloud Object Storage (never writes to local ephemeral disk).
    Supports:
      1. S3-compatible storage (Neon Object Storage / AWS S3 / Cloudflare R2) via boto3
      2. Cloudinary Free Tier signed upload via HTTPS REST API
    Returns the stored URL / object reference, or None if cloud storage is not configured.
    """
    ext = (extension or "jpg").lstrip(".").lower()[:8]
    if ext not in ("jpg", "jpeg", "png", "webp"):
        ext = "jpg"

    object_key = f"{folder}/{uuid.uuid4().hex}.{ext}"

    # 1. S3-compatible Object Storage (Neon Object Storage / R2 / S3)
    if settings.S3_BUCKET and settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY:
        try:
            import boto3
            from botocore.config import Config

            client_kwargs = {
                "service_name": "s3",
                "aws_access_key_id": settings.AWS_ACCESS_KEY_ID,
                "aws_secret_access_key": settings.AWS_SECRET_ACCESS_KEY,
                "region_name": settings.AWS_REGION or "us-east-1",
                "config": Config(signature_version="s3v4", s3={"addressing_style": "path"}),
            }
            if settings.AWS_ENDPOINT_URL_S3:
                client_kwargs["endpoint_url"] = settings.AWS_ENDPOINT_URL_S3

            s3 = boto3.client(**client_kwargs)
            s3.put_object(
                Bucket=settings.S3_BUCKET,
                Key=object_key,
                Body=image_bytes,
                ContentType=content_type,
                CacheControl="public, max-age=31536000, immutable",
            )
            if settings.AWS_ENDPOINT_URL_S3:
                base = settings.AWS_ENDPOINT_URL_S3.rstrip("/")
                return f"{base}/{settings.S3_BUCKET}/{object_key}"
            return f"https://{settings.S3_BUCKET}.s3.{settings.AWS_REGION}.amazonaws.com/{object_key}"
        except Exception as exc:
            logger.warning(f"S3/Neon Object Storage upload failed: {exc}")

    # 2. Cloudinary (Free Tier HTTPS Upload)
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
