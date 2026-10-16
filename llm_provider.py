"""LLM Configuration Provider for AutoCFO.

Provides initialized ChatOpenAI instances for:
1. Vercel AI SDK Gateway (openai/gpt-6-luna)
2. AWS Bedrock (openai.gpt-6-luna)
3. Fireworks AI (minimax-m3)

Extracted into a standalone module to prevent circular imports between
agent.py and ai_entity_resolver.py.
"""

import logging
import os
from typing import Optional
from dotenv import load_dotenv
from langchain_openai import ChatOpenAI

load_dotenv()

logger = logging.getLogger("autocfo.llm_provider")


def get_bedrock_client():
    """Initializes and returns the boto3 bedrock-runtime client using AWS Bedrock SDK."""
    try:
        import boto3
        region = os.getenv("AWS_REGION", "us-east-1").strip()
        return boto3.client("bedrock-runtime", region_name=region)
    except Exception as exc:
        logger.warning("Could not initialize boto3 bedrock-runtime: %s", exc)
        return None


def get_bedrock_llm() -> Optional[ChatOpenAI]:
    """Disabled: Only Fireworks AI is active for AI reconciliation per configuration."""
    return None


def get_vercel_llm() -> Optional[ChatOpenAI]:
    """Disabled: Only Fireworks AI is active for AI reconciliation per configuration."""
    return None


def get_fireworks_llm() -> Optional[ChatOpenAI]:
    """Initialize ChatOpenAI configured with Fireworks AI endpoint (model: minimax-m3)."""
    api_key = os.getenv("FIREWORKS_API_KEY")
    if not api_key or api_key.strip() in ("", "your_fireworks_api_key_here"):
        return None
    model_name = os.getenv("FIREWORKS_MODEL", "accounts/fireworks/models/minimax-m3").strip()
    return ChatOpenAI(
        api_key=api_key.strip(),
        base_url="https://api.fireworks.ai/inference/v1",
        model=model_name,
        temperature=0.0,
        timeout=60,
        max_retries=1,
    )


def get_react_llm() -> Optional[ChatOpenAI]:
    """Returns the active LLM for AI reconciliation (Fireworks AI: minimax-m3)."""
    return get_fireworks_llm()

