/* Shared page logic: dataset select, upload, preview, run, results table. */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const fmtMs = (ms) => (ms < 1 ? ms.toFixed(3) : ms < 100 ? ms.toFixed(2) : ms.toFixed(1)) + " ms";

function metric(label, value, cls = "", mono = false) {
  return `<div class="metric ${cls}"><small>${label}</small><b class="${mono ? "mono" : ""}">${value}</b></div>`;
}

function verifyMetric(r) {
  if (r.verified === null || r.verified === undefined)
    return metric("Verification", "Skipped (input too large)");
  return metric("Verification", r.verified ? `&#10003; Matches ${esc(r.verify_method)}` : "&#10007; Mismatch", r.verified ? "good" : "bad");
}

function setStatus(text, kind) {
  const p = $("#pill"); p.textContent = text; p.className = "pill " + (kind || "");
  const bar = $("#bar"); bar.className = "bar " + (kind === "running" ? "run" : kind === "done" ? "full" : "");
}

async function api(url, form) {
  const res = await fetch(url, {method: "POST", body: form});
  const data = await res.json().catch(() => ({error: "Unexpected server response."}));
  if (!res.ok) throw new Error(data.error || "Request failed.");
  return data;
}

function initAlgoPage(cfg) {
  let source = "dataset";           // "dataset" or "file"
  let lastResult = null;

  const form = () => {
    const f = new FormData();
    if (source === "file" && $("#file").files[0]) f.append("file", $("#file").files[0]);
    else f.append("dataset", $("#dataset").value);
    return f;
  };

  async function preview() {
    $("#inputErr").textContent = ""; $("#run").disabled = true;
    try {
      const d = await api(`/api/preview/${window.ALGO}`, form());
      $("#meta").innerHTML = `<span class="chip c">${esc(d.filename)}</span>` +
        Object.entries(d.summary).map(([k, v]) => `<span class="chip">${esc(k)}: ${esc(v)}</span>`).join("");
      $("#preview").textContent = d.preview;
      $("#run").disabled = false;
      setStatus("Ready", "");
    } catch (e) {
      $("#meta").innerHTML = ""; $("#preview").textContent = "Nothing selected yet.";
      $("#inputErr").textContent = e.message; setStatus("Input error", "error");
    }
  }

  $("#dataset").addEventListener("change", () => {
    if (!$("#dataset").value) return;
    source = "dataset"; $("#file").value = ""; $("#dropText").textContent = "Click to browse or drop a .txt file here";
    preview();
  });
  $("#file").addEventListener("change", () => {
    const f = $("#file").files[0]; if (!f) return;
    source = "file"; $("#dataset").value = ""; $("#dropText").textContent = "Selected: " + f.name;
    preview();
  });
  const drop = $("#drop");
  ["dragover", "dragenter"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove("over")));
  drop.addEventListener("drop", (e) => {
    e.preventDefault();
    if (e.dataTransfer.files.length) { $("#file").files = e.dataTransfer.files; $("#file").dispatchEvent(new Event("change")); }
  });

  $("#run").addEventListener("click", async () => {
    $("#run").disabled = true; setStatus("Running", "running");
    $("#result").innerHTML = '<div class="empty">Running the algorithm...</div>';
    try {
      const f = form(); f.append("trace", "1");
      const r = await api(`/api/run/${window.ALGO}`, f);
      lastResult = r;
      $("#result").innerHTML = cfg.render(r);
      setStatus("Completed", "done");
      if (cfg.onResult) cfg.onResult(r);
    } catch (e) {
      $("#result").innerHTML = `<div class="err">${esc(e.message)}</div>`; setStatus("Error", "error");
    }
    $("#run").disabled = false;
  });

  // Experimental results table
  function renderRows(rows) {
    $("#tbody").innerHTML = rows.map((r) => {
      const res = r.result.length > 48 ? r.result.slice(0, 22) + " ... " + r.result.slice(-18) : r.result;
      const ok = r.verified === null ? '<span class="na">n/a</span>' : r.verified ? '<span class="ok">&#10003;</span>' : '<span class="no">&#10007;</span>';
      return `<tr data-name="${esc(r.dataset)}"><td>${esc(r.dataset)}</td><td>${r.size.toLocaleString()} ${cfg.unit}</td>
        <td class="mono">${fmtMs(r.time_ms)}</td><td class="mono">${r.recursive_calls.toLocaleString()}</td>
        <td class="res" title="">${esc(res)}</td><td>${ok}</td></tr>`;
    }).join("");
  }
  $("#tbody").addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-name]"); if (!tr) return;
    $("#dataset").value = tr.dataset.name; $("#dataset").dispatchEvent(new Event("change"));
    window.scrollTo({top: 0, behavior: "smooth"});
  });
  $("#runAll").addEventListener("click", async () => {
    const b = $("#runAll"); b.disabled = true; b.textContent = "Running...";
    try { renderRows((await api(`/api/benchmark/${window.ALGO}`, new FormData())).rows); }
    catch (e) { $("#tbody").innerHTML = `<tr><td colspan="6" class="no">${esc(e.message)}</td></tr>`; }
    b.disabled = false; b.textContent = "Run all datasets";
  });
  fetch(`/api/results/${window.ALGO}`).then((r) => r.json()).then((d) => { if (d.rows.length) renderRows(d.rows); });
}
