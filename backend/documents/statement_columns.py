"""Statement-wide decisions. Never infer an incoming amount from an unrelated column."""
import re
from datetime import datetime


def header(headers, *labels):
    normalized = [re.sub(r"[^a-z0-9]", "", h.casefold()) for h in headers]
    return next((normalized.index(label) for label in labels if label in normalized), -1)


def day_first(rows, column):
    for row in rows:
        if 0 <= column < len(row):
            match = re.fullmatch(r"(\d{1,2})[-/](\d{1,2})[-/]\d{2,4}", row[column].strip())
            if match:
                first, second = map(int, match.groups())
                if first > 12 or second > 12:
                    return first > 12
    return False


def iso_date(value):
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return None
