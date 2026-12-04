"""Karatsuba integer multiplication - Divide and Conquer, O(n^log2(3)).

The full product is never computed with '*'. '*' is used only for small
base cases and for positional shifts (multiplying by a power of 10).

BIG IDEA (remember this for viva):
  Split x = a*10^m + b and y = c*10^m + d  (a, c = high halves; b, d = low halves).
  Normal way needs 4 multiplications: ac, ad, bc, bd.
  Karatsuba needs only 3: ac, bd, and (a+b)(c+d).
  The middle part is recovered by subtraction: ad + bc = (a+b)(c+d) - ac - bd.
  Recurrence: T(n) = 3T(n/2) + O(n)  =>  O(n^1.585).

Name mapping in the code:
  z0 = bd (low x low)     z2 = ac (high x high)
  z1 = (a+b)(c+d) - z2 - z0  (the middle part, ad + bc)
"""
import sys

if hasattr(sys, "set_int_max_str_digits"):
    sys.set_int_max_str_digits(0)  # Python 3.11 blocks str<->int for >4300 digits by default; products here reach 6000 digits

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
    # Safety: (a+b) can have one extra digit, so a tiny base size could make the problem stop shrinking
    base_digits = max(base_digits, MIN_BASE)
    stats = {"calls": 0, "base": 0}  # counters shown in the results table
    nodes = []  # recursion tree that the frontend draws as SVG

    def rec(a, b, depth, parent):
        stats["calls"] += 1
        n = max(_digits(a), _digits(b))  # size of the problem = digits of the longer number

        # Only the first few levels are recorded, otherwise the tree explodes (3^depth nodes)
        node = None
        if depth <= trace_depth and len(nodes) < max_nodes:
            node = {"id": len(nodes), "parent": parent, "depth": depth,
                    "x": str(a), "y": str(b), "n": n}
            nodes.append(node)
        nid = node["id"] if node else None

        # BASE CASE: for small numbers the extra additions of Karatsuba cost more than they save
        if n <= base_digits:
            stats["base"] += 1
            r = a * b
            if node:
                node.update(base=True, result=str(r))
            return r

        # DIVIDE: split both numbers at m digits from the right (p = 10^m)
        m = n // 2
        p = 10 ** m
        high1, low1 = divmod(a, p)  # a = high1*p + low1
        high2, low2 = divmod(b, p)  # b = high2*p + low2

        # CONQUER: only 3 recursive multiplications instead of 4
        z0 = rec(low1, low2, depth + 1, nid)    # low x low
        z2 = rec(high1, high2, depth + 1, nid)  # high x high
        # Middle term trick: (high1+low1)(high2+low2) contains z2 + z0 + the cross terms; subtract to isolate them
        z1 = rec(high1 + low1, high2 + low2, depth + 1, nid) - z2 - z0

        # COMBINE: x*y = z2*10^(2m) + z1*10^m + z0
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