"""Generate 10 closest-pair and 10 Karatsuba datasets (20 .txt files).

Usage: python generators/generate_datasets.py [--seed N]
Without --seed the data is different on every run.
"""
import argparse, os, random

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "datasets")
POINT_SIZES = [150, 250, 500, 750, 1000, 2000, 3000, 5000, 7500, 10000]
DIGIT_SIZES = [101, 150, 200, 300, 500, 750, 1000, 1500, 2000, 3000]


def rand_digits(rng, n):
    return str(rng.randint(1, 9)) + "".join(rng.choice("0123456789") for _ in range(n - 1))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=None)
    rng = random.Random(ap.parse_args().seed)
    cp = os.path.join(ROOT, "closest_pair"); kb = os.path.join(ROOT, "karatsuba")
    os.makedirs(cp, exist_ok=True); os.makedirs(kb, exist_ok=True)
    for i, n in enumerate(POINT_SIZES, 1):
        span = max(1000, n * 20)  # wider range for bigger sets -> distinct points
        pts = set()
        while len(pts) < n:
            pts.add((rng.randint(0, span), rng.randint(0, span)))
        pts = list(pts); rng.shuffle(pts)
        with open(os.path.join(cp, f"input_{i:02d}.txt"), "w") as f:
            f.write(f"{n}\n" + "\n".join(f"{x} {y}" for x, y in pts) + "\n")
    for i, d in enumerate(DIGIT_SIZES, 1):
        with open(os.path.join(kb, f"input_{i:02d}.txt"), "w") as f:
            f.write(rand_digits(rng, d) + "\n" + rand_digits(rng, d) + "\n")
    print("Generated 20 datasets in", os.path.abspath(ROOT))


if __name__ == "__main__":
    main()
