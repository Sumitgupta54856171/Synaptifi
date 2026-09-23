import re
from typing import Any, Dict, List, Optional, Tuple

def clean_amount_value(val: Any) -> float:
    """Robust parser that extracts float amounts from any currency string,
    handling US ($1,250.50), European (1.250,50 €), Indian (₹ 1,25,000.00),
    negative accounting formats ((1,250.00)), and plain numbers.
    """
    if val is None:
        return 0.0
    if isinstance(val, (int, float)):
        return round(float(val), 2)
    s = str(val).strip()
    if not s or s.lower() in ("n/a", "none", "null", "-", "--", "free", "zero", "nil", "undefined"):
        return 0.0

    is_negative = ("-" in s) or (s.startswith("(") and s.endswith(")"))

    # Remove currency symbols ($ € £ ¥ ₹ ₩ ₽) and letters (USD, EUR, etc.)
    cleaned = re.sub(r"[A-Za-z$€£¥₹₩₽\s\(\)]", "", s)
    cleaned = cleaned.replace("-", "")

    if not cleaned:
        return 0.0

    # 1. Both comma and dot present
    if "," in cleaned and "." in cleaned:
        last_comma = cleaned.rfind(",")
        last_dot = cleaned.rfind(".")
        if last_comma < last_dot:
            # US/UK: 1,250.50
            cleaned = cleaned.replace(",", "")
        else:
            # European: 1.250,50
            cleaned = cleaned.replace(".", "").replace(",", ".")
    # 2. Only comma present
    elif "," in cleaned:
        parts = cleaned.split(",")
        if len(parts) == 2 and len(parts[1]) in (1, 2):
            # European decimal comma: 1250,50
            cleaned = cleaned.replace(",", ".")
        else:
            # Thousands comma: 1,250
            cleaned = cleaned.replace(",", "")
    # 3. Only dot present
    elif "." in cleaned:
        parts = cleaned.split(".")
        if len(parts) > 2:
            cleaned = "".join(parts[:-1]) + "." + parts[-1]

    try:
        val_float = float(cleaned)
        return round(-val_float if is_negative else val_float, 2)
    except ValueError:
        m = re.search(r"(\d+(\.\d+)?)", cleaned)
        if m:
            try:
                val_float = float(m.group(1))
                return round(-val_float if is_negative else val_float, 2)
            except ValueError:
                pass
    return 0.0


def is_date_pattern(val: str) -> bool:
    if not val:
        return False
    s = str(val).strip()
    if re.search(r"\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b", s):
        return True
    if re.search(r"\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b", s):
        return True
    if re.search(r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b", s, re.I):
        return True
    return False


def is_inv_num_pattern(val: str) -> bool:
    if not val:
        return False
    s = str(val).strip().upper()
    if any(s.startswith(prefix) for prefix in ("INV", "BILL", "REF", "AD-", "MS-", "GC-", "DD-", "AWS-", "#")):
        return True
    return False


def test_amount_cleaner():
    cases = [
        ("$1,250.00", 1250.0),
        ("1,250.00", 1250.0),
        ("1250.00", 1250.0),
        ("$ 8,400.00", 8400.0),
        ("6,750.00 USD", 6750.0),
        ("1.250,50 €", 1250.5),
        ("2500,00", 2500.0),
        ("(7,300.00)", -7300.0),
        ("11950", 11950.0),
        ("₹ 1,25,000.00", 125000.0),
        ("N/A", 0.0),
        ("-", 0.0),
    ]
    for inp, expected in cases:
        res = clean_amount_value(inp)
        print(f"'{inp}' -> {res} (expected {expected})")
        assert abs(res - expected) < 0.01, f"Failed on {inp}: got {res}, expected {expected}"
    print("All amount tests passed!")

if __name__ == "__main__":
    test_amount_cleaner()
