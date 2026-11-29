/* Karatsuba page: result cards + recursion tree + step animation.
   The tree and values come from the real run (first 4 levels recorded). */
const K = {nodes: [], ev: [], k: -1, playing: false, acc: 0, last: 0, sel: null, kids: {}, final: ""};
const EDGE = ["#38bdf8", "#a78bfa", "#fbbf24"];       // child order: z0, z2, z1
const EDGE_NAME = ["z0", "z2", "z1"];
const short = (s) => (s.length > 9 ? s.slice(0, 4) + "\u2026" + s.slice(-3) : s);
const BW = 158, BH = 62, GX = 178, GY = 118;

function ksetup(r) {
  K.nodes = r.nodes || []; K.k = -1; K.playing = false; K.sel = null; K.touched = false; K.final = r.product; K.kids = {};
  K.nodes.forEach((n) => { if (n.parent !== null) (K.kids[n.parent] = K.kids[n.parent] || []).push(n.id); });
  // event order = real order of the algorithm: split, children (z0, z2, z1), combine
  K.ev = [];
  (function visit(id) {
    const n = K.nodes[id], c = K.kids[id] || [];
    if (n.base) { K.ev.push({t: "base", id}); return; }
    if (!c.length) { K.ev.push({t: "deep", id}); return; }
    K.ev.push({t: "split", id}); c.forEach(visit); K.ev.push({t: "combine", id});
  })(0);
  const has = K.nodes.length > 0;
  $("#vEmpty").style.display = has ? "none" : "grid";
  ["vReset", "vBack", "vPlay", "vStep", "vEnd"].forEach((id) => ($("#" + id).disabled = !has));
  kdraw(); kbtn(); detail(K.nodes.length ? 0 : null);
}

function status() {
  const seen = new Set(), done = new Set();
  for (let i = 0; i <= K.k; i++) {
    const e = K.ev[i];
    if (e.t === "split") seen.add(e.id); else { seen.add(e.id); done.add(e.id); }
  }
  return {seen, done, cur: K.k >= 0 ? K.ev[K.k].id : null};
}

function kdraw() {
  if (!K.nodes.length) { $("#tree").innerHTML = ""; return; }
  const pos = {}; let slot = 0;
  (function go(id) {
    const c = K.kids[id] || [];
    if (!c.length) { pos[id] = slot++; return; }
    c.forEach(go); pos[id] = (pos[c[0]] + pos[c[c.length - 1]]) / 2;
  })(0);
  const maxD = Math.max(...K.nodes.map((n) => n.depth));
  const W = Math.max(slot * GX + 30, 600), H = (maxD + 1) * GY + 20;
  const cx = (id) => 15 + pos[id] * GX + GX / 2, cy = (id) => 20 + K.nodes[id].depth * GY;
  const {seen, done, cur} = status();
  let svg = "";
  K.nodes.forEach((n) => {   // edges first
    if (n.parent === null) return;
    const idx = (K.kids[n.parent] || []).indexOf(n.id), a = n.parent;
    const x1 = cx(a), y1 = cy(a) + BH, x2 = cx(n.id), y2 = cy(n.id), my = (y1 + y2) / 2;
    svg += `<path d="M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}" fill="none" stroke="${EDGE[idx]}" stroke-width="1.8" opacity="${seen.has(n.id) ? 0.95 : 0.15}"/>`;
    svg += `<text x="${(x1 + x2) / 2 + 6}" y="${my}" style="fill:${EDGE[idx]}" opacity="${seen.has(n.id) ? 1 : 0.2}">${EDGE_NAME[idx]}</text>`;
  });
  K.nodes.forEach((n) => {
    const cls = ["nd", seen.has(n.id) ? "seen" : "", done.has(n.id) ? "done" : "", n.id === cur ? "cur" : "", n.id === K.sel ? "sel" : ""].join(" ");
    const x = cx(n.id) - BW / 2, y = cy(n.id);
    svg += `<g class="${cls}" data-id="${n.id}" opacity="${seen.has(n.id) || K.k < 0 && false ? 1 : 0.35}">
      <rect x="${x}" y="${y}" width="${BW}" height="${BH}" rx="10"/>
      <text x="${x + 9}" y="${y + 17}" class="dim">#${n.id}  n=${n.n} digits${n.base ? "  (base)" : ""}</text>
      <text x="${x + 9}" y="${y + 34}">${short(n.x)} \u00d7 ${short(n.y)}</text>
      <text x="${x + 9}" y="${y + 51}" style="fill:${done.has(n.id) ? "#34d399" : "#55607f"}">${done.has(n.id) ? "= " + short(n.result) : "= ?"}</text></g>`;
  });
  const t = $("#tree"); t.setAttribute("width", W); t.setAttribute("height", H); t.setAttribute("viewBox", `0 0 ${W} ${H}`);
  t.innerHTML = svg;
  const wrap = $(".treewrap");
  if (K.follow && cur !== null) wrap.scrollLeft = cx(cur) - wrap.clientWidth / 2;
  else if (K.k < 0 && !K.touched) wrap.scrollLeft = (wrap.scrollWidth - wrap.clientWidth) / 2;
  kinfo();
}

function numBox(label, s, wide = true) {
  return `<div class="metric ${wide ? "wide" : ""}"><small>${label} (${s.length.toLocaleString()} digits)</small><div class="prod">${esc(s)}</div></div>`;
}
function detail(id) {
  K.sel = id; const box = $("#detail");
  if (id === null) { box.innerHTML = '<h4>Node details</h4><p class="sub">Click a node in the tree.</p>'; return; }
  const n = K.nodes[id];
  let h = `<h4>Node #${n.id} &middot; level ${n.depth} &middot; ${n.n} digits</h4>`;
  if (n.base) {
    h += `<div class="formula">Base case (${n.n} digits is small enough): multiply directly.</div>
      <div class="metrics">${numBox("x", n.x)}${numBox("y", n.y)}${numBox("x \u00d7 y", n.result)}</div>`;
  } else {
    const m = n.m, s1 = (BigInt(n.high1) + BigInt(n.low1)).toString(), s2 = (BigInt(n.high2) + BigInt(n.low2)).toString();
    const calc = (BigInt(n.z2) * 10n ** BigInt(2 * m) + BigInt(n.z1) * 10n ** BigInt(m) + BigInt(n.z0)).toString();
    h += `<div class="formula">m = ${n.n} \u00f7 2 = ${m}.  Split each number at the last ${m} digits: x = high1 | low1, y = high2 | low2</div>
      <div class="metrics">
      ${numBox("high1", n.high1, false)}${numBox("low1", n.low1, false)}${numBox("high2", n.high2, false)}${numBox("low2", n.low2, false)}
      ${numBox("z0 = low1 \u00d7 low2", n.z0)}${numBox("z2 = high1 \u00d7 high2", n.z2)}
      <div class="formula" style="grid-column:1/-1">z1 = (high1 + low1) \u00d7 (high2 + low2) \u2212 z2 \u2212 z0, where the two sums are ${s1.length} and ${s2.length} digits long</div>
      ${numBox("z1", n.z1)}
      <div class="formula" style="grid-column:1/-1">result = z2 \u00d7 10<sup>${2 * m}</sup> + z1 \u00d7 10<sup>${m}</sup> + z0</div>
      ${numBox("result", n.result)}
      <div class="metric wide ${calc === n.result ? "good" : "bad"}"><small>Check in your browser</small><b>${calc === n.result ? "&#10003; combine formula reproduces the result" : "&#10007; mismatch"}</b></div>
      </div>${(K.kids[id] || []).length ? "" : '<p class="sub" style="margin-top:8px">Deeper levels of this node are not drawn, but the values above are from the real run.</p>'}`;
  }
  box.innerHTML = h; if (K.nodes.length) kdrawKeepDetail();
}
function kdrawKeepDetail() { const keep = $("#detail").innerHTML; kdraw(); $("#detail").innerHTML = keep; }

function kinfo() {
  const tot = K.ev.length; $("#vCount").textContent = `step ${Math.max(K.k + 1, 0)} / ${tot}`;
  if (K.k < 0) { $("#vInfo").innerHTML = "Press <b>Play</b> or <b>Step</b> to begin at the top: the two input numbers."; return; }
  const e = K.ev[K.k], n = K.nodes[e.id]; let t;
  if (e.t === "split") t = `<b>Split (node #${n.id}):</b> x and y have ${n.n} digits, so cut each at m = ${n.m}. Three recursive products follow: z0 = low\u00d7low, z2 = high\u00d7high, z1 = (high+low)\u00d7(high+low).`;
  else if (e.t === "base") t = `<b>Base case (node #${n.id}):</b> ${short(n.x)} \u00d7 ${short(n.y)} has only ${n.n} digits, so multiply directly = ${short(n.result)}.`;
  else if (e.t === "deep") t = `<b>Node #${n.id}</b> recurses further (not drawn). Its real results: z0, z2, z1 were computed and combined into ${short(n.result)}.`;
  else t = `<b>Combine (node #${n.id}):</b> z1 = (sum product) \u2212 z2 \u2212 z0, then result = z2\u00b710<sup>${2 * n.m}</sup> + z1\u00b710<sup>${n.m}</sup> + z0 = ${short(n.result)}.`;
  if (K.k === tot - 1) t += `<br><b style="color:#f472b6">Done.</b> Final product has ${K.final.length.toLocaleString()} digits.`;
  $("#vInfo").innerHTML = t;
}

/* controls */
const kspd = () => Math.max(1, Math.round(Math.pow($("#vSpeed").value / 100, 2) * 30));
function kbtn() {
  const end = K.k >= K.ev.length - 1;
  $("#vPlay").innerHTML = K.playing ? "&#10074;&#10074; Pause" : K.k >= 0 && !end ? "&#9654; Resume" : end && K.ev.length ? "&#8634; Replay" : "&#9654; Play";
}
function kfollow() { if (K.k >= 0) { K.follow = true; detail(K.ev[K.k].id); K.follow = false; } }
function ktick(t) {
  if (!K.playing) return;
  K.acc += Math.min((t - K.last) / 1000, 0.1) * kspd(); K.last = t;
  let moved = false;
  while (K.acc >= 1 && K.k < K.ev.length - 1) { K.k++; K.acc--; moved = true; }
  if (moved) kfollow(); else kdrawKeepDetail();
  if (K.k >= K.ev.length - 1) { K.playing = false; kbtn(); return; }
  requestAnimationFrame(ktick);
}
function kplay() {
  if (K.playing) { K.playing = false; kbtn(); return; }
  if (K.k >= K.ev.length - 1) K.k = -1;
  K.playing = true; K.acc = 0; K.last = performance.now(); kbtn(); requestAnimationFrame(ktick);
}
function kgo(k) { K.playing = false; K.k = Math.max(-1, Math.min(K.ev.length - 1, k)); if (K.k >= 0) kfollow(); else { kdraw(); detail(0); } kbtn(); }
$("#vPlay").onclick = kplay;
$("#vStep").onclick = () => kgo(K.k + 1);
$("#vBack").onclick = () => kgo(K.k - 1);
$("#vReset").onclick = () => kgo(-1);
$("#vEnd").onclick = () => kgo(K.ev.length - 1);
$("#tree").addEventListener("click", (e) => {
  const g = e.target.closest(".nd"); if (!g) return;
  detail(+g.dataset.id);
});
$(".treewrap").addEventListener("scroll", () => { K.touched = true; });

initAlgoPage({
  unit: "digits",
  onResult: ksetup,
  render(r) {
    return `<div class="metrics">
      ${metric("Digits (number 1)", r.digits_x.toLocaleString())}
      ${metric("Digits (number 2)", r.digits_y.toLocaleString())}
      ${metric("Execution time", fmtMs(r.time_ms))}
      ${metric("Recursive calls", r.recursive_calls.toLocaleString())}
      ${metric("Base-case multiplications", r.base_multiplications.toLocaleString())}
      ${metric("Theoretical complexity", r.complexity, "", true)}
      <div class="metric wide"><small>Final product (${r.product.length.toLocaleString()} digits)</small><div class="prod">${esc(r.product)}</div></div>
      <div class="metric wide ${r.verified ? "good" : "bad"}"><small>Verification</small><b>${r.verified ? "&#10003; Matches " + esc(r.verify_method) : "&#10007; Mismatch"}</b></div>
    </div>`;
  },
});
