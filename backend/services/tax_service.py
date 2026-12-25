"""backend/services/tax_service.py - Pre-reconciliation tax adjustments and tax calculation service."""

import logging
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db.models import Invoice, InvoiceStatus, InvoiceTax

logger = logging.getLogger("autocfo.services.tax")


async def prepare_tax_invoices_for_reconciliation(db: AsyncSession, user_id: Optional[int] = None) -> int:
    """Pre-reconciliation tax adjustment: Replaces total amount with subtotal amount for all tax-applied invoices."""
    query = select(Invoice).where(
        Invoice.tax_applied == True,
        Invoice.status == InvoiceStatus.PENDING.value,
    )
    if user_id is not None and user_id not in (0, 1):
        query = query.where(Invoice.user_id == user_id)

    res = await db.execute(query)
    invoices = res.scalars().all()
    updated = 0
    for inv in invoices:
        tax_res = await db.execute(select(InvoiceTax).where(InvoiceTax.invoice_id == inv.id))
        tax_rec = tax_res.scalar_one_or_none()
        if tax_rec and tax_rec.subtotal and tax_rec.subtotal > 0:
            if abs(inv.amount - tax_rec.subtotal) > 0.001:
                logger.info(
                    "Tax Adjustment before AI Reconciliation for Invoice #%d (%s): replacing total $%.2f with subtotal $%.2f",
                    inv.id, inv.invoice_number, inv.amount, tax_rec.subtotal,
                )
                inv.amount = round(float(tax_rec.subtotal), 2)
                updated += 1
    if updated > 0:
        await db.commit()
    return updated
