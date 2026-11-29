"""Flask backend for the Divide & Conquer Algorithm Visualizer.

Routes only handle HTTP + file handling. All algorithm logic lives in
algorithms/. Run:  python app.py   then open http://127.0.0.1:5000
"""
import json
import os
import re
import time

from flask import Flask, jsonify, render_template, request

from algorithms.closest_pair import (closest_pair, closest_pair_brute,
                                     closest_pair_sweep, parse_points)
from algorithms.karatsuba import karatsuba, parse_integers

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, "datasets")
RESULTS = os.path.join(BASE, "results")
MAX_POINTS, MAX_DIGITS = 50000, 20000     # safety limits for uploads
BRUTE_LIMIT, TRACE_LIMIT = 1500, 2000     # brute-force verify / animation limits

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024  # 8 MB upload cap

ALGOS = {
    "closest_pair": {"title": "Closest Pair of Points", "complexity": "O(n log n)"},
    "karatsuba": {"title": "Karatsuba Multiplication", "complexity": "O(n^1.585)"},
}


# ---------------------------------------------------------------- helpers
def check_algo(algo):
    if algo not in ALGOS:
        raise ValueError("Unknown algorithm.")


def list_datasets(algo):
    """Describe every dataset file of an algorithm (name, size label)."""
    out, folder = [], os.path.join(DATA, algo)
    if not os.path.isdir(folder):
        return out
    for fn in sorted(os.listdir(folder)):
        if not re.fullmatch(r"input_\d{2}\.txt", fn):
            continue
        with open(os.path.join(folder, fn)) as f:
            first = f.readline().strip()
        size = int(first) if algo == "closest_pair" else len(first)
        out.append({"name": fn, "size": size,
                    "label": f"{fn}  ({size:,} {'points' if algo == 'closest_pair' else 'digits'})"})
    return out


def get_input(algo):
    """Return (filename, text) from an uploaded file or a bundled dataset."""
    upload = request.files.get("file")
    if upload and upload.filename:
        if not upload.filename.lower().endswith(".txt"):
            raise ValueError("Only .txt files are accepted.")
        try:
            return upload.filename, upload.read().decode("utf-8-sig")
        except UnicodeDecodeError:
            raise ValueError("File is not valid UTF-8 text.")
    name = request.form.get("dataset", "")
    if not re.fullmatch(r"input_\d{2}\.txt", name):
        raise ValueError("Select a dataset or upload a .txt file.")
    path = os.path.join(DATA, algo, name)
    if not os.path.isfile(path):
        raise ValueError("Dataset not found.")
    with open(path) as f:
        return name, f.read()


def parse(algo, text):
    if algo == "closest_pair":
        pts = parse_points(text)
        if len(pts) > MAX_POINTS:
            raise ValueError(f"Too many points (max {MAX_POINTS:,}).")
        return pts
    a, b = parse_integers(text)
    if max(len(str(a)), len(str(b))) > MAX_DIGITS:
        raise ValueError(f"Numbers too long (max {MAX_DIGITS:,} digits).")
    return a, b


def execute(algo, parsed, trace=False, repeats=1):
    """Run the algorithm; time with perf_counter (best of `repeats`)."""
    best = None
    for _ in range(repeats):
        t0 = time.perf_counter()
        r = closest_pair(parsed) if algo == "closest_pair" else karatsuba(*parsed, trace_depth=-1)
        t = time.perf_counter() - t0
        best = t if best is None else min(best, t)
    res = {"time_ms": best * 1000, "recursive_calls": r["recursive_calls"]}
    if algo == "closest_pair":
        n = len(parsed)
        if n <= BRUTE_LIMIT:
            ref, method = closest_pair_brute(parsed), "brute force"
        elif n <= 20000:
            ref, method = closest_pair_sweep(parsed), "independent sweep check"
        else:
            ref, method = None, None
        res.update(n=n, distance=r["distance"], pair=[list(p) for p in r["pair"]],
                   distance_calcs=r["distance_calcs"], complexity="O(n log n)",
                   verified=None if ref is None else abs(ref - r["distance"]) < 1e-9,
                   verify_method=method)
        if trace:
            if n <= TRACE_LIMIT:
                t = closest_pair(parsed, trace=True)
                res["events"], res["points"] = t["events"], [list(p) for p in t["sorted_points"]]
                res["events_truncated"] = len(t["events"]) >= 4000
            else:
                res["trace_note"] = f"Animation is limited to {TRACE_LIMIT:,} points."
    else:
        x, y = parsed
        res.update(digits_x=r["digits_x"], digits_y=r["digits_y"], product=str(r["product"]),
                   base_multiplications=r["base_multiplications"], complexity="O(n^1.585)",
                   verified=r["product"] == x * y, verify_method="Python's built-in product")
        if trace:
            res["x"], res["y"] = str(x), str(y)
            res["nodes"] = karatsuba(x, y, trace_depth=3)["nodes"]
    return res


# ---------------------------------------------------------------- pages
@app.route("/")
def index():
    return render_template("index.html", cp=list_datasets("closest_pair"),
                           kb=list_datasets("karatsuba"))


@app.route("/closest-pair")
def page_closest_pair():
    return render_template("closest_pair.html", datasets=list_datasets("closest_pair"))


@app.route("/karatsuba")
def page_karatsuba():
    return render_template("karatsuba.html", datasets=list_datasets("karatsuba"))


@app.route("/analysis")
def page_analysis():
    return render_template("analysis.html")


# ---------------------------------------------------------------- API
@app.route("/api/preview/<algo>", methods=["POST"])
def api_preview(algo):
    check_algo(algo)
    name, text = get_input(algo)
    parsed = parse(algo, text)
    if algo == "closest_pair":
        summary = {"Points": f"{len(parsed):,}"}
        preview = "\n".join(text.splitlines()[:15]) + ("\n..." if len(parsed) > 14 else "")
    else:
        a, b = parsed
        sa, sb = str(a), str(b)
        summary = {"Digits (number 1)": f"{len(sa):,}", "Digits (number 2)": f"{len(sb):,}"}
        cut = lambda s: s if len(s) <= 120 else s[:70] + " ... " + s[-40:]
        preview = f"Number 1:\n{cut(sa)}\n\nNumber 2:\n{cut(sb)}"
    return jsonify(filename=name, summary=summary, preview=preview)


@app.route("/api/run/<algo>", methods=["POST"])
def api_run(algo):
    check_algo(algo)
    name, text = get_input(algo)
    res = execute(algo, parse(algo, text), trace=request.form.get("trace") == "1")
    res["filename"] = name
    return jsonify(res)


@app.route("/api/benchmark/<algo>", methods=["POST"])
def api_benchmark(algo):
    """Run the algorithm on all bundled datasets (best of 3 timings)."""
    check_algo(algo)
    rows = []
    for d in list_datasets(algo):
        with open(os.path.join(DATA, algo, d["name"])) as f:
            r = execute(algo, parse(algo, f.read()), repeats=3)
        row = {"dataset": d["name"], "size": d["size"], "time_ms": r["time_ms"],
               "recursive_calls": r["recursive_calls"], "verified": r["verified"]}
        if algo == "closest_pair":
            row.update(distance_calcs=r["distance_calcs"], result=f"d = {r['distance']:.4f}")
        else:
            row.update(base_multiplications=r["base_multiplications"], result=r["product"])
        rows.append(row)
    os.makedirs(RESULTS, exist_ok=True)
    with open(os.path.join(RESULTS, f"{algo}_results.json"), "w") as f:
        json.dump(rows, f, indent=2)
    return jsonify(rows=rows)


@app.route("/api/results/<algo>")
def api_results(algo):
    check_algo(algo)
    path = os.path.join(RESULTS, f"{algo}_results.json")
    if not os.path.isfile(path):
        return jsonify(rows=[])
    with open(path) as f:
        return jsonify(rows=json.load(f))


@app.errorhandler(ValueError)
def bad_input(e):
    return jsonify(error=str(e)), 400


@app.errorhandler(413)
def too_large(e):
    return jsonify(error="File too large (max 8 MB)."), 413


if __name__ == "__main__":
    app.run(debug=True)
