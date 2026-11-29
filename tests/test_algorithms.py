"""Run: python tests/test_algorithms.py  (from the project root)"""
import glob, os, random, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from algorithms.closest_pair import closest_pair, closest_pair_brute, parse_points
from algorithms.karatsuba import karatsuba, parse_integers

rng = random.Random(7)
# Closest pair vs brute force on many small random inputs (incl. duplicates)
for _ in range(500):
    n = rng.randint(2, 60)
    pts = [(rng.randint(0, 40), rng.randint(0, 40)) for _ in range(n)]
    assert abs(closest_pair(pts)["distance"] - closest_pair_brute(pts)) < 1e-9, pts
# Karatsuba vs Python's product on random inputs, including edge cases
for _ in range(500):
    a, b = rng.randint(0, 10 ** rng.randint(1, 80)), rng.randint(0, 10 ** rng.randint(1, 80))
    assert karatsuba(a, b)["product"] == a * b, (a, b)
for a, b in [(0, 0), (0, 12345), (99999, 99999), (10 ** 50, 10 ** 50 - 1)]:
    assert karatsuba(a, b)["product"] == a * b
print("Random tests passed (500 closest pair, 500 Karatsuba + edge cases)")

# All 20 datasets
base = os.path.join(os.path.dirname(__file__), "..", "datasets")
print(f"\n{'Dataset':<22}{'Size':>7}{'Time (s)':>10}{'Calls':>10}{'OK':>6}")
for f in sorted(glob.glob(base + "/closest_pair/*.txt")):
    pts = parse_points(open(f).read()); t = time.perf_counter()
    r = closest_pair(pts); t = time.perf_counter() - t
    ok = abs(r["distance"] - closest_pair_brute(pts)) < 1e-9 if len(pts) <= 3000 else None
    print(f"{'closest_pair/' + os.path.basename(f):<22}{len(pts):>7}{t:>10.4f}{r['recursive_calls']:>10}{str(ok):>6}")
    assert ok is not False
for f in sorted(glob.glob(base + "/karatsuba/*.txt")):
    a, b = parse_integers(open(f).read()); t = time.perf_counter()
    r = karatsuba(a, b); t = time.perf_counter() - t
    ok = r["product"] == a * b
    print(f"{'karatsuba/' + os.path.basename(f):<22}{r['digits_x']:>7}{t:>10.4f}{r['recursive_calls']:>10}{str(ok):>6}")
    assert ok
