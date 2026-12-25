import asyncio
import pytest
from backend.reconciliation.duplicate_checker import (
    audit_candidate_pair_with_ai,
    check_duplicates_within_invoices,
    are_invoice_numbers_matching,
    are_invoice_numbers_different,
    are_dates_matching,
    are_dates_different,
    DuplicateCategory,
)

@pytest.mark.asyncio
async def test_exact_duplicate_rule():
    """Rule 1: IF invoice_number is identical AND vendor is identical AND amount is identical AND invoice_date is identical
    THEN probability = 99-100%, classification = High-Confidence Duplicate
    """
    p15 = {'page_number': 15, 'vendor_name': 'Adobe Inc', 'amount': 2500.0, 'invoice_number': 'AD-1029', 'invoice_date': '2026-09-13'}
    p16 = {'page_number': 16, 'vendor_name': 'Adobe', 'amount': 2500.0, 'invoice_number': 'AD-1029', 'invoice_date': '2026-09-13'}
    res = await audit_candidate_pair_with_ai(p16, p15)
    assert res['is_duplicate'] is True
    assert res['category'] == DuplicateCategory.HIGH_CONFIDENCE.value
    assert res['confidence_score'] >= 0.99
    assert 'invoice_number' in res['matching_fields']
    assert 'invoice_date' in res['matching_fields']


@pytest.mark.asyncio
async def test_recurring_subscription_not_duplicate():
    """Rule 2: Same vendor + same amount + same description BUT different invoice number AND different date
    -> DO NOT automatically flag as duplicate (Unique).
    """
    p38 = {'page_number': 38, 'vendor_name': 'Google Cloud', 'amount': 6750.0, 'invoice_number': 'GC-3801', 'invoice_date': '2026-09-28', 'description': 'Google Cloud Services'}
    p44 = {'page_number': 44, 'vendor_name': 'Google Cloud', 'amount': 6750.0, 'invoice_number': 'GC-4445', 'invoice_date': '2026-09-13', 'description': 'Google Cloud Services'}
    res = await audit_candidate_pair_with_ai(p38, p44)
    assert res['is_duplicate'] is False
    assert res['category'] == DuplicateCategory.UNIQUE.value
    assert res['confidence_score'] <= 0.25


@pytest.mark.asyncio
async def test_near_duplicate_same_day():
    """Rule 3: Same vendor + same amount + same invoice date (same billing day) with sequential/diff invoice number
    -> Likely Duplicate (Datadog P60 vs P61).
    """
    p60 = {'page_number': 60, 'vendor_name': 'Datadog Inc', 'amount': 7300.0, 'invoice_number': 'DD-600', 'invoice_date': '2026-09-13'}
    p61 = {'page_number': 61, 'vendor_name': 'Datadog', 'amount': 7300.0, 'invoice_number': 'DD-601', 'invoice_date': '2026-09-13'}
    res = await audit_candidate_pair_with_ai(p61, p60)
    assert res['is_duplicate'] is True
    assert res['category'] == DuplicateCategory.LIKELY.value
    assert res['confidence_score'] >= 0.90


@pytest.mark.asyncio
async def test_batch_duplicate_evaluation():
    """Test full batch evaluation with 3-way AWS, Adobe exact, Datadog near-duplicate, and recurring subscriptions."""
    p15 = {'page_number': 15, 'vendor_name': 'Adobe Inc', 'amount': 2500.0, 'invoice_number': 'AD-1029', 'invoice_date': '2026-09-13'}
    p16 = {'page_number': 16, 'vendor_name': 'Adobe', 'amount': 2500.0, 'invoice_number': 'AD-1029', 'invoice_date': '2026-09-13'}

    p38 = {'page_number': 38, 'vendor_name': 'Google Cloud', 'amount': 6750.0, 'invoice_number': 'GC-3801', 'invoice_date': '2026-09-28'}
    p44 = {'page_number': 44, 'vendor_name': 'Google Cloud', 'amount': 6750.0, 'invoice_number': 'GC-4445', 'invoice_date': '2026-09-13'}

    p60 = {'page_number': 60, 'vendor_name': 'Datadog Inc', 'amount': 7300.0, 'invoice_number': 'DD-600', 'invoice_date': '2026-09-13'}
    p61 = {'page_number': 61, 'vendor_name': 'Datadog', 'amount': 7300.0, 'invoice_number': 'DD-601', 'invoice_date': '2026-09-13'}

    p88 = {'page_number': 88, 'vendor_name': 'Amazon Web Services', 'amount': 11950.0, 'invoice_number': 'AWS-8899', 'invoice_date': '2026-09-13'}
    p89 = {'page_number': 89, 'vendor_name': 'AWS', 'amount': 11950.0, 'invoice_number': 'AWS-8899', 'invoice_date': '2026-09-13'}
    p90 = {'page_number': 90, 'vendor_name': 'Amazon Web Services Inc', 'amount': 11950.0, 'invoice_number': 'AWS-8899', 'invoice_date': '2026-09-13'}

    p20 = {'page_number': 20, 'vendor_name': 'HubSpot', 'amount': 3200.0, 'invoice_number': 'HS-2001', 'invoice_date': '2026-09-01'}
    p70 = {'page_number': 70, 'vendor_name': 'HubSpot', 'amount': 3200.0, 'invoice_number': 'HS-7001', 'invoice_date': '2026-09-29'}

    invoices = [p15, p16, p38, p44, p60, p61, p88, p89, p90, p20, p70]
    batch = await check_duplicates_within_invoices(invoices)

    # Check 3 duplicate groups: Adobe (15, 16), Datadog (60, 61), AWS (88, 89, 90)
    assert len(batch.duplicate_groups) == 3

    # Check that recurring invoices (P38, P70) are Unique
    p38_item = next(x for x in batch.invoices if x['page_number'] == 38)
    p70_item = next(x for x in batch.invoices if x['page_number'] == 70)
    assert p38_item['is_duplicate'] is False
    assert p38_item['category'] == 'Unique'
    assert p70_item['is_duplicate'] is False
    assert p70_item['category'] == 'Unique'

    # Check AWS group has 3 invoices
    aws_group = next(g for g in batch.duplicate_groups if 'Amazon' in g['vendor_name'] or 'AWS' in g['vendor_name'])
    assert len(aws_group['invoices']) == 3
    assert aws_group['category'] == 'High-Confidence Duplicate'
    assert aws_group['confidence_score'] >= 0.99
