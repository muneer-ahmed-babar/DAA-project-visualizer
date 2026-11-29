"""Closest Pair of Points - classical Divide and Conquer, O(n log n).

Pure algorithm logic. No Flask or UI code here. Optionally records an
event list that the frontend can animate step by step.
"""
import math


def parse_points(text):
    """Parse file text: first line = n, then n lines 'x y'. Raises ValueError."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if not lines:
        raise ValueError("File is empty.")
    try:
        n = int(lines[0])
    except ValueError:
        raise ValueError("First line must be the number of points.")
    if len(lines) - 1 != n:
        raise ValueError(f"Header says {n} points but file has {len(lines) - 1}.")
    if n < 2:
        raise ValueError("Need at least 2 points.")
    pts = []
    for i, ln in enumerate(lines[1:], start=2):
        parts = ln.split()
        if len(parts) != 2:
            raise ValueError(f"Line {i}: expected 'x y'.")
        try:
            pts.append((int(parts[0]), int(parts[1])))
        except ValueError:
            raise ValueError(f"Line {i}: coordinates must be integers.")
    return pts


def _merge_by_y(a, b):
    """Merge two lists already sorted by y (the merge step of merge sort)."""
    out, i, j = [], 0, 0
    while i < len(a) and j < len(b):
        if a[i][1] <= b[j][1]:
            out.append(a[i]); i += 1
        else:
            out.append(b[j]); j += 1
    out.extend(a[i:]); out.extend(b[j:])
    return out


def closest_pair(points, trace=False, max_events=4000):
    """Return dict with pair, distance, counters and (optional) events."""
    if len(points) < 2:
        raise ValueError("Need at least 2 points.")
    pts = sorted(points)  # sort by x (then y) once
    stats = {"calls": 0, "dist": 0}
    events = []

    def emit(ev):
        if trace and len(events) < max_events:
            events.append(ev)

    def dist(a, b):
        stats["dist"] += 1
        dx, dy = a[0] - b[0], a[1] - b[1]
        return math.sqrt(dx * dx + dy * dy)

    def rec(lo, hi, depth):
        stats["calls"] += 1
        n = hi - lo
        if n <= 3:  # base case: brute force on at most 3 points
            best, pair = math.inf, None
            for i in range(lo, hi):
                for j in range(i + 1, hi):
                    d = dist(pts[i], pts[j])
                    if d < best:
                        best, pair = d, (pts[i], pts[j])
            emit({"type": "base", "lo": lo, "hi": hi, "depth": depth,
                  "d": best, "pair": pair})
            return best, pair, sorted(pts[lo:hi], key=lambda p: p[1])

        mid = (lo + hi) // 2
        midx = pts[mid][0]
        emit({"type": "split", "lo": lo, "hi": hi, "mid": mid,
              "midx": midx, "depth": depth})
        dl, pl, yl = rec(lo, mid, depth + 1)
        dr, pr, yr = rec(mid, hi, depth + 1)
        d, pair = (dl, pl) if dl <= dr else (dr, pr)
        ys = _merge_by_y(yl, yr)

        strip = [p for p in ys if abs(p[0] - midx) < d]
        emit({"type": "strip", "lo": lo, "hi": hi, "midx": midx, "d": d,
              "depth": depth, "size": len(strip)})
        for i in range(len(strip)):
            j = i + 1
            # only points within d vertically need checking (at most ~7)
            while j < len(strip) and strip[j][1] - strip[i][1] < d:
                dd = dist(strip[i], strip[j])
                if dd < d:
                    d, pair = dd, (strip[i], strip[j])
                    emit({"type": "improve", "lo": lo, "hi": hi, "d": d, "pair": pair,
                          "depth": depth})
                j += 1
        return d, pair, ys

    d, pair, _ = rec(0, len(pts), 0)
    return {"pair": pair, "distance": d, "recursive_calls": stats["calls"],
            "distance_calcs": stats["dist"], "events": events,
            "sorted_points": pts if trace else None}


def closest_pair_brute(points):
    """O(n^2) reference, used ONLY to verify correctness."""
    best = math.inf
    for i in range(len(points)):
        for j in range(i + 1, len(points)):
            dx, dy = points[i][0] - points[j][0], points[i][1] - points[j][1]
            best = min(best, math.sqrt(dx * dx + dy * dy))
    return best


def closest_pair_sweep(points):
    """Independent exact check for LARGE inputs (not divide and conquer).

    Sort by x, then compare each point only with later points whose x-gap is
    still smaller than the best distance found. Used ONLY for verification.
    """
    pts = sorted(points)
    best = math.inf  # squared distance
    for i in range(len(pts)):
        j = i + 1
        while j < len(pts) and (pts[j][0] - pts[i][0]) ** 2 < best:
            dx, dy = pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]
            d = dx * dx + dy * dy
            if d < best:
                best = d
            j += 1
    return math.sqrt(best)
