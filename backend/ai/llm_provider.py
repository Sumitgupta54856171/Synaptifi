"""Shared Fireworks client for all SynaptiFi model calls."""
import logging
import os

from dotenv import load_dotenv
from langchain_openai import ChatOpenAI

load_dotenv()
logger = logging.getLogger(__name__)
DEFAULT_MODEL = "accounts/fireworks/models/minimax-m3"


def get_fireworks_llm(temperature=0.0, *, timeout=60, max_retries=1) -> ChatOpenAI | None:
    """Use the OpenAI-compatible Fireworks endpoint, with no provider switching."""
    key = os.getenv("FIREWORKS_API_KEY", "").strip()
    if not key or key == "your_fireworks_api_key_here":
        return None
    try:
        return ChatOpenAI(
            api_key=key,
            base_url="https://api.fireworks.ai/inference/v1",
            model=os.getenv("FIREWORKS_MODEL", "").strip() or DEFAULT_MODEL,
            temperature=temperature,
            timeout=timeout,
            max_retries=max_retries,
        )
    except Exception as exc:
        logger.warning("Fireworks initialization failed (%s)", type(exc).__name__)
        return None


def get_react_llm() -> ChatOpenAI | None:
    return get_fireworks_llm()
