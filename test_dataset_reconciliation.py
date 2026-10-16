"""Dataset Test Runner.

Tests AI reconciliation exclusively using the files inside the `dataset` folder:
- dataset/indian_invoices.csv
- dataset/indian_bank_statement.csv
- dataset/indian_answer_key.csv
"""

import asyncio
import csv
import logging
from datetime import datetime
from decimal import Decimal
from typing import Dict, List, Any

from sqlalchemy import select, text
from database import AsyncSessionLocal, engine, init_db
from models import BankLedger, Invoice, InvoiceStatus, User
from agent import _fallback_reconciliation
from ai_entity_resolver import resolve_vendors_with_ai, extract_party_from_description, resolve_core_brands_with_ai, get_core_brand_async

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("dataset_tester")


async def load_and_test_dataset():
    print("=" * 80)
    print("🚀 RUNNING RECONCILIATION TEST ON DATASET FOLDER FILES EXCLUSIVELY")
    print("=" * 80)

    # 1. Read files directly from dataset/
    with open("dataset/indian_invoices.csv", "r", encoding="utf-8") as f:
        invoices_data = list(csv.DictReader(f))

    with open("dataset/indian_bank_statement.csv", "r", encoding="utf-8") as f:
        bank_data = list(csv.DictReader(f))

    with open("dataset/indian_answer_key.csv", "r", encoding="utf-8") as f:
        answer_key = list(csv.DictReader(f))

    print(f"Loaded {len(invoices_data)} invoices from dataset/indian_invoices.csv")
    print(f"Loaded {len(bank_data)} bank rows from dataset/indian_bank_statement.csv")
    print(f"Loaded {len(answer_key)} answer rows from dataset/indian_answer_key.csv")

    # 2. Reset database and populate dataset data under isolated test user (user_id=9999)
    await init_db()
    async with AsyncSessionLocal() as session:
        # Create test user if not exists
        u = await session.get(User, 9999)
        if not u:
            session.add(User(id=9999, email="dataset_test@autocfo.com", full_name="Dataset Test", country="IN", auth_provider="local", role="cfo_admin"))
            await session.commit()

        # Delete any existing test data for user 9999
        await session.execute(text("DELETE FROM invoices WHERE user_id = 9999;"))
        await session.execute(text("DELETE FROM bank_ledger WHERE user_id = 9999;"))
        await session.commit()

        # Insert dataset invoices
        invoice_id_map = {}  # dataset invoice_id string -> DB Invoice object
        for row in invoices_data:
            inv_date = datetime.strptime(row["invoice_date"], "%Y-%m-%d").date() if row.get("invoice_date") else None
            due_date = datetime.strptime(row["due_date"], "%Y-%m-%d").date() if row.get("due_date") else None
            inv = Invoice(
                user_id=9999,
                invoice_number=row["invoice_id"].strip(),
                vendor_name=row["vendor_name"].strip(),
                amount=float(row["amount"]),
                invoice_date=inv_date,
                due_date=due_date,
                vendor_email=row.get("vendor_email"),
                status=InvoiceStatus.PENDING.value,
                ai_reconciliation_scheduled=False,
            )
            session.add(inv)
            invoice_id_map[row["invoice_id"].strip()] = inv

        # Insert dataset bank records with AI brand extraction at extraction time
        bank_credits = [b for b in bank_data if b.get("Credit") and b["Credit"].strip()]
        all_descs = [b["Description"].strip() for b in bank_credits if b.get("Description")]
        all_parties = [extract_party_from_description(d) for d in all_descs if d]
        print(f"Extracting AI Core Brands for {len(all_descs)} bank transactions at bank ledger extraction time...")
        await resolve_core_brands_with_ai(all_descs + all_parties)

        for row in bank_credits:
            txn_date = datetime.strptime(row["Transaction Date"], "%d-%m-%Y").date() if row.get("Transaction Date") else None
            val_date = datetime.strptime(row["Value Date"], "%d-%m-%Y").date() if row.get("Value Date") else None
            desc_val = row.get("Description", "").strip()
            party = extract_party_from_description(desc_val)
            brand = await get_core_brand_async(party or desc_val)
            entry = BankLedger(
                user_id=9999,
                transaction_date=txn_date or val_date,
                description=desc_val,
                received_amount=float(row["Credit"]),
                ai_brand_extraction=brand or None,
                is_matched=False,
                matched_invoice_id=None,
            )
            session.add(entry)

        await session.commit()
        print(f"✅ Inserted {len(invoices_data)} invoices and {len(bank_credits)} bank credits (with ai_brand_extraction) into database for user 9999.")

    # 3. Pre-populate AI entity resolution cache for the dataset vendors and bank parties
    distinct_vendors = sorted(list(set(r["vendor_name"].strip() for r in invoices_data)))
    distinct_parties = sorted(list(set(extract_party_from_description(r["Description"]) for r in bank_credits if r.get("Description"))))
    distinct_parties = [p for p in distinct_parties if p and len(p) >= 3]
    print(f"Resolving {len(distinct_vendors)} dataset vendors against {len(distinct_parties)} bank parties...")
    await resolve_vendors_with_ai(distinct_vendors, distinct_parties)
    await resolve_core_brands_with_ai(distinct_vendors)

    # 4. Execute AI Autonomous Reconciliation
    print("Starting Autonomous AI Reconciliation on dataset...")
    async with AsyncSessionLocal() as session:
        inv_query = select(Invoice).where(Invoice.user_id == 9999).order_by(Invoice.id.asc())
        res = await session.execute(inv_query)
        db_invoices = list(res.scalars().all())
        pending_list = [
            {
                "id": inv.id,
                "invoice_number": inv.invoice_number,
                "vendor_name": inv.vendor_name,
                "amount": float(inv.amount),
                "invoice_date": str(inv.invoice_date) if inv.invoice_date else None,
                "due_date": str(inv.due_date),
            }
            for inv in db_invoices
        ]

    # Run the full reconciliation pipeline (Phase 1 1:1 + Phase 2 Split Agent)
    t0 = datetime.now()
    summary = await _fallback_reconciliation(
        pending_invoices=pending_list,
        user_id=9999,
        expected_fee_pct=5.0,
        max_fee_amount=100.0,
    )
    t_elapsed = (datetime.now() - t0).total_seconds()
    print(f"⏱️ Reconciliation completed in {t_elapsed:.2f}s")
    print(f"Summary: processed={summary['processed']}, paid={summary['paid']}, exceptions={summary['exceptions']}")

    # 5. Evaluate results against dataset/indian_answer_key.csv
    async with AsyncSessionLocal() as session:
        res = await session.execute(select(Invoice).where(Invoice.user_id == 9999))
        reconciled_invoices = {inv.invoice_number: inv for inv in res.scalars().all()}

    passed_count = 0
    failed_count = 0
    scenario_stats = {}

    for ans in answer_key:
        inv_num = ans["invoice_id"].strip()
        expected_status = ans["expected_status"].strip()
        scenario = ans["scenario"].strip()

        if scenario not in scenario_stats:
            scenario_stats[scenario] = {"total": 0, "passed": 0, "failed": 0}
        scenario_stats[scenario]["total"] += 1

        db_inv = reconciled_invoices.get(inv_num)
        if not db_inv:
            print(f"❌ Missing invoice in DB: {inv_num}")
            scenario_stats[scenario]["failed"] += 1
            failed_count += 1
            continue

        actual_status = db_inv.status

        # Map answer key expected_status to valid AutoCFO statuses
        # 'paid' -> status == 'paid'
        # 'paid_with_fee_tolerance' -> status == 'paid' (with fee tolerance notes)
        # 'exception_partial_should_NOT_auto_match' -> status in ('exception_human_review', 'partial_payment')
        is_correct = False
        if expected_status == "paid" and actual_status == "paid":
            is_correct = True
        elif expected_status == "paid_with_fee_tolerance" and actual_status == "paid":
            is_correct = True
        elif expected_status == "exception_partial_should_NOT_auto_match" and actual_status in ("exception_human_review", "partial_payment"):
            is_correct = True

        if is_correct:
            passed_count += 1
            scenario_stats[scenario]["passed"] += 1
        else:
            failed_count += 1
            scenario_stats[scenario]["failed"] += 1
            print(f"⚠️ Mismatch for {inv_num} ({ans['vendor_name']}, {scenario}): expected '{expected_status}', got '{actual_status}' (notes: {db_inv.reasoning})")

    # 6. Report Full Breakdown
    total_invoices = len(answer_key)
    accuracy_pct = (passed_count / total_invoices) * 100.0

    print("\n" + "=" * 80)
    print("📊 DATASET RECONCILIATION ACCURACY REPORT")
    print("=" * 80)
    for sc, stats in sorted(scenario_stats.items()):
        pct = (stats["passed"] / stats["total"]) * 100.0 if stats["total"] > 0 else 0.0
        print(f"  {sc:<35}: {stats['passed']}/{stats['total']} passed ({pct:.1f}%)")
    print("-" * 80)
    print(f"🎯 TOTAL ACCURACY: {passed_count}/{total_invoices} ({accuracy_pct:.2f}%)")
    print(f"   Passed: {passed_count}, Failed: {failed_count}")
    print("=" * 80)

    # Clean up test user data
    async with AsyncSessionLocal() as session:
        await session.execute(text("DELETE FROM invoices WHERE user_id = 9999;"))
        await session.execute(text("DELETE FROM bank_ledger WHERE user_id = 9999;"))
        await session.commit()

    return accuracy_pct


if __name__ == "__main__":
    asyncio.run(load_and_test_dataset())
