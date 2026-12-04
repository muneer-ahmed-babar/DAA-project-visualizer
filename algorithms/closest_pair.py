"""Closest Pair of Points - classical Divide and Conquer, O(n log n).

Pure algorithm logic. No Flask or UI code here. Optionally records an
event list that the frontend can animate step by step.

BIG IDEA (remember this for viva):
  1. DIVIDE   : sort by x once, split the points into left half and right half.
  2. CONQUER  : find the closest pair in each half recursively.
  3. COMBINE  : the real answer is either inside one half (we already know it,
                call it d) or it crosses the split line. Only check a thin
                strip around the split line, because crossing pairs closer
                than d must lie within d of that line.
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
    """Merge two lists already sorted by y (the merge step of merge sort).

    Why this matters: it gives us the points sorted by y in O(n) time at every
    level, instead of re-sorting (which would cost O(n log n) per level and
    make the total O(n log^2 n)). This is what keeps the algorithm O(n log n).
    """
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
    pts = sorted(points)  # sort by x (then y) ONCE; every recursive call uses slices of this order
    stats = {"calls": 0, "dist": 0}  # counters reported in the results table
    events = []  # step log that the frontend replays as animation

    def emit(ev):
        # Record an event only when tracing, and cap it so big inputs don't blow up memory
        if trace and len(events) < max_events:
            events.append(ev)

    def dist(a, b):
        stats["dist"] += 1  # counts every distance calculation (compare with n(n-1)/2 for brute force)
        dx, dy = a[0] - b[0], a[1] - b[1]
        return math.sqrt(dx * dx + dy * dy)

    def rec(lo, hi, depth):
        # Works on pts[lo:hi]. Returns (best distance, best pair, points sorted by y)
        stats["calls"] += 1
        n = hi - lo

        # BASE CASE: with 3 or fewer points, brute force is cheapest and simplest
        if n <= 3:
            best, pair = math.inf, None
            for i in range(lo, hi):
                for j in range(i + 1, hi):
                    d = dist(pts[i], pts[j])
                    if d < best:
                        best, pair = d, (pts[i], pts[j])
            emit({"type": "base", "lo": lo, "hi": hi, "depth": depth,
                  "d": best, "pair": pair})
            # Return the points sorted by y so the parent can merge them
            return best, pair, sorted(pts[lo:hi], key=lambda p: p[1])

        # DIVIDE: split at the middle index; midx is the vertical dividing line
        mid = (lo + hi) // 2
        midx = pts[mid][0]
        emit({"type": "split", "lo": lo, "hi": hi, "mid": mid,
              "midx": midx, "depth": depth})

        # CONQUER: solve left and right halves independently
        dl, pl, yl = rec(lo, mid, depth + 1)
        dr, pr, yr = rec(mid, hi, depth + 1)

        # d = best distance found so far (the smaller of the two halves)
        d, pair = (dl, pl) if dl <= dr else (dr, pr)

        # COMBINE step 1: merge the two y-sorted lists in O(n)
        ys = _merge_by_y(yl, yr)

        # COMBINE step 2: keep only points within d of the dividing line.
        # A crossing pair closer than d must have BOTH points inside this strip.
        strip = [p for p in ys if abs(p[0] - midx) < d]
        emit({"type": "strip", "lo": lo, "hi": hi, "midx": midx, "d": d,
              "depth": depth, "size": len(strip)})

        # Compare each strip point only with the next points that are less than d higher.
        # Geometry fact: a d x 2d box can hold only a few points (at most ~7)
        # that are all >= d apart, so this inner while loop runs a constant
        # number of times, which makes the whole strip check O(n), not O(n^2).
        for i in range(len(strip)):
            j = i + 1
            while j < len(strip) and strip[j][1] - strip[i][1] < d:
                dd = dist(strip[i], strip[j])
                if dd < d:
                    # Found a crossing pair closer than before; d shrinks, so the window shrinks too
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
    # Checks every pair: n(n-1)/2 comparisons, slow but obviously correct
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
        # Stop as soon as the x-gap alone is already >= best: no later point can be closer
        while j < len(pts) and (pts[j][0] - pts[i][0]) ** 2 < best:
            dx, dy = pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]
            d = dx * dx + dy * dy
            if d < best:
                best = d
            j += 1
    return math.sqrt(best)