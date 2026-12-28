"""Broker configuration shared by the API and extraction workers."""
import os
from urllib.parse import quote

from dotenv import load_dotenv

from backend.core.paths import PROJECT_ROOT, TEMP_DIR

load_dotenv(PROJECT_ROOT / ".env")


def broker_url():
    override = os.getenv("CELERY_BROKER_URL", "").strip()
    if override:
        return override
    user = quote(os.getenv("RABBITMQ_DEFAULT_USER") or "guest", safe="")
    password = quote(os.getenv("RABBITMQ_DEFAULT_PASS") or "guest", safe="")
    host = os.getenv("RABBITMQ_HOST") or "127.0.0.1"
    port = int(os.getenv("RABBITMQ_PORT") or "5672")
    return f"amqp://{user}:{password}@{host}:{port}//"


def upload_path(filename: str) -> str:
    """Resolve the same upload inside a container or a host process."""
    name = os.path.basename(filename)
    path = TEMP_DIR / name
    if not name or name in (".", "..") or path.is_symlink() or not path.is_file():
        raise FileNotFoundError("Upload missing from the worker's shared temp directory")
    return str(path)
