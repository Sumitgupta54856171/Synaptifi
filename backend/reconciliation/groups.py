"""Exact, bounded subset search. Index half sums instead of trying every payment group."""
from bisect import bisect_left
from itertools import combinations
from math import comb


class SearchLimit(Exception):
    pass


def candidate_groups(ids, amounts, target, limit, tolerance):
    keys = sorted(ids)
    left, right = keys[:len(keys)//2], keys[len(keys)//2:]
    if sum(comb(len(right), k) for k in range(min(limit, len(right)) + 1)) > 20000:
        raise SearchLimit

    def halves(items):
        for size in range(min(limit, len(items)) + 1):
            for group in combinations(items, size):
                total = sum(amounts[p] for p in group)
                if total <= target:
                    yield total, group

    index = sorted(halves(right))
    checked = 0
    for subtotal, first in halves(left):
        rest = target - subtotal
        start = bisect_left(index, (rest - tolerance,))
        for pos in range(start, len(index)):
            value, second = index[pos]
            if value > rest:
                break
            checked += 1
            if checked > 20000:
                raise SearchLimit
            if 0 < len(first) + len(second) <= limit:
                yield first + second, rest - value
