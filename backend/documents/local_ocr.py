"""Local fallback for image-only uploads when cloud vision is unavailable."""
import logging
import os
import subprocess
from threading import BoundedSemaphore

logger = logging.getLogger(__name__)
_slots = BoundedSemaphore(2)


def read_png(data: bytes) -> str:
    try:
        with _slots:
            result = subprocess.run(
                ["tesseract", "stdin", "stdout", "-l", "eng", "--psm", "6"],
                input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                check=True, timeout=30, env={**os.environ, "OMP_THREAD_LIMIT": "1"},
            )
        return result.stdout.decode("utf-8", errors="replace").strip()
    except (OSError, subprocess.SubprocessError) as exc:
        logger.warning("Local OCR unavailable or unsuccessful (%s)", type(exc).__name__)
        return ""


def page_text(text, page):
    text = (text or "").strip()
    if text or page is None:
        return text
    return read_png(page.get_pixmap(dpi=180).tobytes("png"))
