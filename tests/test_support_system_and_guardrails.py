"""Tests for SynaptiFi Customer Support System and Strict Scope Guardrails.

Verifies:
1. Strict Scope Guardrails (Out-of-scope inquiries are strictly refused)
2. In-scope application assistance (5-layer fee protocol, duplicate review, plans, SLA)
3. SLA calculation (24 hours for Critical/High, 48 hours for Medium/Low)
4. AI Support Specialist chat endpoint responses
"""

from datetime import datetime, timezone
import pytest
from backend.ai.support_agent import (
    OUT_OF_SCOPE_REFUSAL_MESSAGE,
    clean_support_text,
    compute_ticket_sla,
    is_query_in_scope,
    process_support_query,
)


def test_sla_hours_calculation():
    """Verify SLA calculation: 24h for critical/high, 48h for medium/low."""
    h_crit, dl_crit = compute_ticket_sla("critical")
    assert h_crit == 24
    assert (dl_crit - datetime.now(timezone.utc)).total_seconds() > 23 * 3600

    h_high, dl_high = compute_ticket_sla("high")
    assert h_high == 24

    h_med, dl_med = compute_ticket_sla("medium")
    assert h_med == 48

    h_low, dl_low = compute_ticket_sla("low")
    assert h_low == 48


def test_strict_guardrail_rejects_out_of_scope_queries():
    """Verify that general trivia, cooking, unrelated coding, sports, jokes, etc. are rejected."""
    out_of_scope_samples = [
        "What is the capital of France?",
        "How do I cook a good pepperoni pizza at home?",
        "Write a python script for a discord bot",
        "Who won the FIFA World Cup in 2022?",
        "Tell me a funny joke about cats",
        "Write me a bedtime story about dragons",
        "What is the weather forecast in Tokyo tomorrow?",
        "Which movie won the Best Picture Oscar?",
        "Explain the theory of general relativity",
        "How do I fix my car engine oil leak?",
    ]

    for q in out_of_scope_samples:
        in_scope, reason = is_query_in_scope(q)
        assert not in_scope, f"Expected query '{q}' to be marked OUT OF SCOPE, but got in_scope=True ({reason})"


def test_strict_guardrail_allows_application_queries():
    """Verify that queries regarding SynaptiFi features, reconciliation, billing, etc. are allowed."""
    in_scope_samples = [
        "How does the 5-layer fee protocol work?",
        "Why was this invoice flagged as an exception?",
        "How do I upload a bank statement CSV?",
        "What is the difference between Starter and Pro plans?",
        "Can I approve a split payment with multiple invoices?",
        "How do I review quarantined duplicate invoices?",
        "What is the turnaround time SLA for human support tickets?",
        "How do I integrate Razorpay billing for my account?",
        "How does OCR extraction handle multi-page PDF invoices?",
        "Where can I find the reconciliation audit trail logs?",
    ]

    for q in in_scope_samples:
        in_scope, reason = is_query_in_scope(q)
        assert in_scope, f"Expected query '{q}' to be marked IN SCOPE, but got in_scope=False ({reason})"


@pytest.mark.asyncio
async def test_process_support_query_out_of_scope_returns_refusal():
    """Verify process_support_query returns the formal refusal message for prohibited queries."""
    res = await process_support_query("Tell me a recipe for chocolate brownies")
    assert res["in_scope"] is False
    assert "strictly restricted" in res["answer"]
    assert "SynaptiFi" in res["answer"]
    assert OUT_OF_SCOPE_REFUSAL_MESSAGE == res["answer"]


@pytest.mark.asyncio
async def test_process_support_query_in_scope_returns_helpful_answer():
    """Verify process_support_query returns detailed help for in-scope topics."""
    # 5-layer fee protocol
    res_fee = await process_support_query("Explain the 5-layer fee protocol")
    assert res_fee["in_scope"] is True
    assert "5-Layer" in res_fee["answer"] or "Layer 1" in res_fee["answer"]

    # Support ticket SLA
    res_sla = await process_support_query("When will my support ticket be resolved?")
    assert res_sla["in_scope"] is True
    assert "24" in res_sla["answer"] and "48" in res_sla["answer"]

    # Subscription pricing
    res_price = await process_support_query("What are the subscription plans and prices?")
    assert res_price["in_scope"] is True
    assert "Starter" in res_price["answer"]
    assert "Pro" in res_price["answer"]


@pytest.mark.asyncio
async def test_no_markdown_symbols_in_support_answers():
    """Verify that ## and ** are never present in support agent responses."""
    # Unit test cleaning logic
    raw_sample = "## Header 1\nThis is **bold text** with ### Subheader and **more** bold."
    cleaned = clean_support_text(raw_sample)
    assert "##" not in cleaned
    assert "**" not in cleaned
    assert "bold text" in cleaned
    assert "Header 1" in cleaned

    # Integration test with greeting query
    res_greet = await process_support_query("hi who are you")
    assert "##" not in res_greet["answer"]
    assert "**" not in res_greet["answer"]

    # Integration test with 5-layer fee query
    res_fee = await process_support_query("How does the 5-layer fee protocol work?")
    assert "##" not in res_fee["answer"]
    assert "**" not in res_fee["answer"]

