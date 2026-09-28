"""gemini_client.py - Centralized Google GenAI / Gemini Client Configuration for SynaptiFi.

Configures Google GenAI SDK (gemini-2.5-flash-lite) for Enterprise / Agent Platform / Vertex AI.
"""

import logging
import os
from typing import Optional
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()
logger = logging.getLogger("autocfo.gemini_client")

_client_instance: Optional[genai.Client] = None


def get_gemini_client() -> Optional[genai.Client]:
    """Initializes and returns the centralized Google GenAI Client.

    Uses enterprise=True, project=<project_id>, location='us-central1'
    as configured for Google Cloud Agent Platform.
    Falls back gracefully to API key authentication if an API key is provided.
    """
    global _client_instance
    if _client_instance is not None:
        return _client_instance

    key_or_project = (
        os.getenv("GEMINI_KEY")
        or os.getenv("GOOGLE_CLOUD_PROJECT")
        or os.getenv("PROJECT_ID")
        
    ).strip()

    location = os.getenv("GEMINI_LOCATION", "global").strip()

    # If key starts with AIza, it's a standard Google AI Studio API key
    if key_or_project.startswith("AIza"):
        try:
            logger.info("Initializing Google GenAI Client with API key.")
            _client_instance = genai.Client(api_key=key_or_project)
            return _client_instance
        except Exception as err:
            logger.warning("Failed initializing Google GenAI Client with API key: %s", err)

    # Enterprise / Agent Platform client setup
    try:
        logger.info(
            "Initializing Google GenAI Client (enterprise=True, project='%s', location='%s').",
            key_or_project,
            location,
        )
        _client_instance = genai.Client(
            enterprise=True,
            project=key_or_project,
            location=location,
        )
        return _client_instance
    except Exception as exc:
        logger.warning(
            "Failed initializing Google GenAI Enterprise Client (project=%s, location=%s): %s",
            key_or_project,
            location,
            exc,
        )
        return None


def get_extractor_llm() -> Optional[genai.Client]:
    """Backwards-compatible alias returning the centralized Google GenAI Client."""
    return get_gemini_client()
