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
    """Initialize ChatOpenAI targeting AWS Bedrock (model: openai.gpt-6-luna).

    Uses AWS_KEY from .env targeting the AWS Bedrock OpenAI-compatible endpoint.
    """
    aws_key = os.getenv("AWS_KEY")
    if not aws_key or not aws_key.strip():
        return None
    region = os.getenv("AWS_REGION", "us-east-1").strip()
    model_name = os.getenv("AWS_BEDROCK_MODEL", "openai.gpt-6-luna").strip()
    base_url = os.getenv(
        "AWS_BEDROCK_BASE_URL",
        f"https://bedrock-mantle.{region}.api.aws/v1"
    ).strip()
    return ChatOpenAI(
        api_key=aws_key.strip(),
        base_url=base_url,
        model=model_name,
        temperature=0.0,
        timeout=60,
        max_retries=1,
    )


def get_vercel_llm() -> Optional[ChatOpenAI]:
    """Initialize ChatOpenAI configured with Vercel AI SDK Gateway (model: openai/gpt-6-luna).

    Uses VERCEL_KEY from .env targeting https://ai-gateway.vercel.sh/v1.
    """
    vercel_key = os.getenv("VERCEL_KEY")
    if not vercel_key or not vercel_key.strip():
        return None
    model_name = os.getenv("VERCEL_MODEL", "openai/gpt-6-luna").strip()
    base_url = os.getenv("VERCEL_BASE_URL", "https://ai-gateway.vercel.sh/v1").strip()
    return ChatOpenAI(
        api_key=vercel_key.strip(),
        base_url=base_url,
        model=model_name,
        temperature=0.0,
        timeout=60,
        max_retries=1,
    )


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
    """Returns the primary active LLM following the priority chain:
    1. Vercel AI SDK Gateway (openai/gpt-6-luna)
    2. AWS Bedrock (openai.gpt-6-luna)
    3. Fireworks AI (minimax-m3)
    """
    return get_vercel_llm() or get_bedrock_llm() or get_fireworks_llm()
