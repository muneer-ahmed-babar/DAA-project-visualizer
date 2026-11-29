"""Karatsuba integer multiplication - Divide and Conquer, O(n^log2(3)).

The full product is never computed with '*'. '*' is used only for small
base cases and for positional shifts (multiplying by a power of 10).
"""
import sys

if hasattr(sys, "set_int_max_str_digits"):
    sys.set_int_max_str_digits(0)  # allow >4300-digit numbers

MIN_BASE = 3  # base case must be >= 3 digits so recursion always shrinks


def parse_integers(text):
    """Parse file text: two non-negative integers (one per line or spaced)."""
    tokens = text.split()
    if len(tokens) != 2:
        raise ValueError("File must contain exactly two integers.")
    out = []
    for t in tokens:
        if not t.isdigit():
            raise ValueError("Integers must contain digits 0-9 only.")
        out.append(int(t))
    return out[0], out[1]


def _digits(n):
    return len(str(n))


def karatsuba(x, y, base_digits=4, trace_depth=3, max_nodes=2000):
    """Return dict with product, counters and a recursion tree (to trace_depth)."""
    base_digits = max(base_digits, MIN_BASE)
    stats = {"calls": 0, "base": 0}
    nodes = []

    def rec(a, b, depth, parent):
        stats["calls"] += 1
        n = max(_digits(a), _digits(b))
        node = None
        if depth <= trace_depth and len(nodes) < max_nodes:
            node = {"id": len(nodes), "parent": parent, "depth": depth,
                    "x": str(a), "y": str(b), "n": n}
            nodes.append(node)
        nid = node["id"] if node else None

        if n <= base_digits:  # base case: small direct multiplication
            stats["base"] += 1
            r = a * b
            if node:
                node.update(base=True, result=str(r))
            return r

        m = n // 2
        p = 10 ** m
        high1, low1 = divmod(a, p)
        high2, low2 = divmod(b, p)
        z0 = rec(low1, low2, depth + 1, nid)
        z2 = rec(high1, high2, depth + 1, nid)
        z1 = rec(high1 + low1, high2 + low2, depth + 1, nid) - z2 - z0
        result = z2 * p * p + z1 * p + z0  # positional shifts only
        if node:
            node.update(base=False, m=m, high1=str(high1), low1=str(low1),
                        high2=str(high2), low2=str(low2), z0=str(z0),
                        z1=str(z1), z2=str(z2), result=str(result))
        return result

    product = rec(x, y, 0, None)
    return {"product": product, "digits_x": _digits(x), "digits_y": _digits(y),
            "recursive_calls": stats["calls"], "base_multiplications": stats["base"],
            "nodes": nodes}
