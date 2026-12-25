"""Vendor correspondence for reconciliation exceptions."""
import logging
import re
from typing import Optional

from backend.ai.llm_provider import get_fireworks_llm

logger = logging.getLogger(__name__)


def infer_vendor_email(vendor_name: str) -> str:
    """Derives a plausible corporate contact email from vendor name."""
    clean = re.sub(r"[^a-zA-Z0-9]+", "", vendor_name.lower())
    domain = f"{clean}.com" if clean else "vendor.com"
    return f"billing@{domain}"


def clean_email_content(raw: str) -> str:
    """Remove markdown bold asterisks (**), italics (*), headers, and divider lines.

    Produces clean, executive business plain text suitable for direct email transmission.
    """
    if not raw:
        return ""
    text = str(raw)
    # Remove bold markdown **word** or __word__
    text = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    text = re.sub(r"__(.*?)__", r"\1", text)
    # Remove italic markdown *word*
    text = re.sub(r"(?<!\*)\*(?!\*)(.*?)(?<!\*)\*(?!\*)", r"\1", text)
    # Remove markdown headers (# Title, ## Subtitle)
    text = re.sub(r"^#{1,6}\s*", "", text, flags=re.MULTILINE)
    # Remove horizontal rule lines (---, ***, ___)
    text = re.sub(r"^\s*[-*_]{3,}\s*$", "", text, flags=re.MULTILINE)
    # Convert markdown bullet points to clean indented dashes
    text = re.sub(r"^\s*[\*•]\s*", "  - ", text, flags=re.MULTILINE)
    # Remove trailing/leading spaces on lines and multiple consecutive blank lines
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


async def generate_vendor_exception_email(
    vendor_name: str,
    invoice_amount: float,
    received_amount: Optional[float],
    reasoning: str,
    due_date: Optional[str] = None,
    invoice_id: Optional[int] = None,
) -> str:
    """Autonomously draft a polite, professional vendor follow-up email explaining discrepancy.

    Formats output cleanly without markdown bold asterisks or formatting symbols.
    """
    inv_str = f"${invoice_amount:,.2f}"
    rec_str = (
        f"${received_amount:,.2f}"
        if received_amount is not None and received_amount > 0
        else "$0.00 (No matching deposit identified in bank ledger)"
    )
    due_str = due_date or "Immediate"
    inv_tag = f"#{invoice_id}" if invoice_id else ""

    prompt = f"""You are the Autonomous CFO Agent for SynaptiFi. Write a professional, polite, and clean plain-text email to the vendor regarding an invoice payment discrepancy.

Invoice Information:
- Vendor Name: {vendor_name}
- Invoice Reference: {inv_tag}
- Invoiced Amount: {inv_str}
- Received / Recorded Amount: {rec_str}
- Due Date: {due_str}
- Identified Discrepancy Reason: {reasoning}

CRITICAL FORMATTING INSTRUCTIONS:
1. Do NOT use markdown bold asterisks (NEVER use **text** or *text*). Output clean plain text.
2. Do NOT use markdown dividers like --- or ***.
3. Start directly with the Subject Line on line 1:
Subject: Payment Discrepancy Notice - Invoice {inv_tag} [{vendor_name}]
4. Cordially address the Accounts Receivable / Billing Department.
5. Reference the invoiced amount ({inv_str}), the amount identified in our ledger ({rec_str}), and explain the discrepancy reason ({reasoning}).
6. Request remittance advice, updated ledger statement, or payment verification.
7. Conclude with a professional sign-off from 'SynaptiFi Autonomous Finance Team'.
"""

    llm_candidates = [
        ("Fireworks AI", get_fireworks_llm),
    ]
    for provider_name, get_fn in llm_candidates:
        candidate_llm = get_fn()
        if candidate_llm is not None:
            try:
                from langchain_core.messages import HumanMessage, SystemMessage
                response = await candidate_llm.ainvoke([
                    SystemMessage(
                        content=(
                            "You are an enterprise CFO communications assistant specializing in vendor reconciliation emails. "
                            "Always write in clean business plain text. NEVER use markdown asterisks (no **bold** or *italics*)."
                        )
                    ),
                    HumanMessage(content=prompt),
                ])
                email_text = clean_email_content(str(response.content))
                if email_text:
                    return email_text
            except Exception as err:
                logger.warning("LLM email drafting via %s failed: %s. Trying next provider.", provider_name, err)

    # Deterministic high-quality fallback template without markdown asterisks
    return f"""Subject: Payment Discrepancy Notice - Invoice {inv_tag} [{vendor_name}]

Dear {vendor_name} Accounts Receivable Team,

I hope this message finds you well. I am writing on behalf of the SynaptiFi Finance Team regarding Invoice {inv_tag} due on {due_str}.

During our autonomous financial reconciliation process, our system identified an unresolved payment discrepancy:
  - Invoiced Amount: {inv_str}
  - Amount Recorded in Bank Ledger: {rec_str}
  - Discrepancy Details: {reasoning}

To ensure timely reconciliation and maintain accurate accounting records, could you please review this transaction and provide updated remittance advice or an account statement?

If payment has already been initiated under an alternative wire reference or company memo, please let us know so we can update our records accordingly.

Thank you for your prompt assistance.

Sincerely,

SynaptiFi Autonomous Finance Team
accounts@synaptifi.com
"""
