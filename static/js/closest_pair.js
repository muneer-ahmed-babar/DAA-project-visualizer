/* Closest Pair page: result cards + step-by-step canvas animation.
   Animation only REPLAYS the events recorded by the real algorithm. */
const C = {pt: "#7384a8", left: "#38bdf8", right: "#a78bfa", strip: "#fbbf24", best: "#34d399", final: "#f472b6"};
const V = {pts: [], ev: [], k: -1, final: null, playing: false, acc: 0, last: 0,
           zoom: 1, ox: 0, oy: 0, b: null, hover: -1};
const cv = $("#cv"), ctx = cv.getContext("2d");

function vsetup(r) {
  V.pts = r.points || []; V.ev = r.events || []; V.k = -1; V.playing = false;
  V.final = {pair: r.pair, d: r.distance}; V.zoom = 1; V.ox = V.oy = 0;
  const has = V.ev.length > 0;
  $("#vEmpty").style.display = has ? "none" : "grid";
  $("#vEmpty").textContent = r.trace_note || "No animation data.";
  ["vReset", "vBack", "vPlay", "vStep", "vEnd"].forEach((id) => ($("#" + id).disabled = !has));
  if (has) {
    const xs = V.pts.map((p) => p[0]), ys = V.pts.map((p) => p[1]);
    V.b = {x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys)};
  }
  vlayout(); vdraw(); vbtn();
}

function vlayout() {
  const dpr = window.devicePixelRatio || 1;
  cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
const PAD = 38;
const sx = () => (cv.clientWidth - 2 * PAD) / ((V.b.x1 - V.b.x0) || 1);
const sy = () => (cv.clientHeight - 2 * PAD) / ((V.b.y1 - V.b.y0) || 1);
const X = (x) => PAD + (x - V.b.x0) * sx() * V.zoom + V.ox;
const Y = (y) => cv.clientHeight - PAD - (y - V.b.y0) * sy() * V.zoom + V.oy;

function vstate() {  // rebuild everything from events 0..k
  const splits = []; let best = null;
  for (let i = 0; i <= V.k; i++) {
    const e = V.ev[i];
    if (e.type === "split") splits.push(e);
    if ((e.type === "base" || e.type === "improve") && e.pair && (!best || e.d < best.d)) best = {d: e.d, pair: e.pair};
  }
  return {splits, best, cur: V.k >= 0 ? V.ev[V.k] : null};
}

function dot(p, color, r) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), r, 0, 6.2832); ctx.fill(); }
function seg(a, b, color, w) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
  ctx.moveTo(X(a[0]), Y(a[1])); ctx.lineTo(X(b[0]), Y(b[1])); ctx.stroke();
}
function ring(p, color, r) { ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), r, 0, 6.2832); ctx.stroke(); }
function band(x0, x1, fill) { ctx.fillStyle = fill; ctx.fillRect(X(x0), 0, X(x1) - X(x0), cv.clientHeight); }
function vline(x, color, w, dash) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []);
  ctx.beginPath(); ctx.moveTo(X(x), 0); ctx.lineTo(X(x), cv.clientHeight); ctx.stroke(); ctx.setLineDash([]);
}

function vdraw() {
  if (!V.b) { ctx.clearRect(0, 0, cv.clientWidth, cv.clientHeight); return; }
  const W = cv.clientWidth, H = cv.clientHeight, pts = V.pts, n = pts.length;
  ctx.clearRect(0, 0, W, H);
  // axes + labels
  ctx.strokeStyle = "rgba(255,255,255,.1)"; ctx.lineWidth = 1; ctx.strokeRect(PAD, PAD, W - 2 * PAD, H - 2 * PAD);
  ctx.fillStyle = "#6b7794"; ctx.font = "11px monospace";
  ctx.fillText(V.b.x0, PAD, H - PAD + 16); ctx.fillText(V.b.x1, W - PAD - 30, H - PAD + 16);
  ctx.fillText(V.b.y0, 4, H - PAD); ctx.fillText(V.b.y1, 4, PAD + 8);
  ctx.save(); ctx.beginPath(); ctx.rect(PAD, PAD, W - 2 * PAD, H - 2 * PAD); ctx.clip();

  const {splits, best, cur} = vstate();
  const r0 = n <= 300 ? 3.4 : n <= 1000 ? 2.6 : 2;
  // recursive subdivision lines so far (older/deeper = fainter)
  splits.forEach((s) => vline(s.midx, `rgba(160,180,220,${Math.max(0.1, 0.5 - s.depth * 0.06)})`, 1));

  let lo = 0, hi = 0, colorOf = () => C.pt;
  if (cur) {
    lo = cur.lo; hi = cur.hi;
    if (cur.type === "split") {
      band(pts[lo][0], cur.midx, "rgba(56,189,248,.09)"); band(cur.midx, pts[hi - 1][0], "rgba(167,139,250,.09)");
      vline(cur.midx, "#fff", 2, [6, 4]);
      colorOf = (i) => (i >= lo && i < hi ? (i < cur.mid ? C.left : C.right) : C.pt);
    } else if (cur.type === "strip" || cur.type === "improve") {
      const d = cur.d;
      if (cur.type === "strip") {
        band(cur.midx - d, cur.midx + d, "rgba(251,191,36,.14)");
        vline(cur.midx - d, C.strip, 1, [4, 4]); vline(cur.midx + d, C.strip, 1, [4, 4]); vline(cur.midx, "#fff", 2, [6, 4]);
      }
      const sm = cur.type === "strip" ? cur : V.ev.slice(0, V.k + 1).reverse().find((e) => e.type === "strip");
      colorOf = (i) => (i >= lo && i < hi && sm && Math.abs(pts[i][0] - sm.midx) < sm.d ? C.strip : i >= lo && i < hi ? "#9fb0d3" : C.pt);
    } else colorOf = (i) => (i >= lo && i < hi ? "#ffffff" : C.pt);
  }
  ctx.globalAlpha = 0.9;
  for (let i = 0; i < n; i++) dot(pts[i], colorOf(i), r0);
  ctx.globalAlpha = 1;
  if (best) { seg(best.pair[0], best.pair[1], C.best, 2); ring(best.pair[0], C.best, r0 + 3); ring(best.pair[1], C.best, r0 + 3); }
  if (cur && cur.type === "improve") { seg(cur.pair[0], cur.pair[1], C.strip, 3); ring(cur.pair[0], C.strip, r0 + 4); ring(cur.pair[1], C.strip, r0 + 4); }
  if (V.k === V.ev.length - 1 && V.final) {  // final answer in its own colour
    const [a, b] = V.final.pair;
    seg(a, b, C.final, 3.5); ring(a, C.final, r0 + 5); ring(b, C.final, r0 + 5);
    ctx.fillStyle = C.final; ctx.font = "bold 13px sans-serif";
    ctx.fillText("d = " + V.final.d.toFixed(4), X(a[0]) + 10, Y(a[1]) - 10);
  }
  if (V.hover >= 0) ring(pts[V.hover], "#fff", r0 + 4);
  ctx.restore();
  vinfo(cur);
}

function pf(p) { return `(${p[0]}, ${p[1]})`; }
function vinfo(cur) {
  const tot = V.ev.length;
  $("#vCount").textContent = `step ${Math.max(V.k + 1, 0)} / ${tot}`;
  let t;
  if (!cur) t = `All ${V.pts.length.toLocaleString()} points are shown, already sorted by x. Press <b>Play</b> or <b>Step</b> to begin.`;
  else if (cur.type === "split") t = `<b>Divide:</b> ${(cur.hi - cur.lo).toLocaleString()} points are split at x = ${cur.midx} into a left half (${cur.mid - cur.lo}) and a right half (${cur.hi - cur.mid}).`;
  else if (cur.type === "base") t = `<b>Base case:</b> only ${cur.hi - cur.lo} points, so brute force. Closest here: ${pf(cur.pair[0])} and ${pf(cur.pair[1])}, d = ${cur.d.toFixed(3)}.`;
  else if (cur.type === "strip") t = `<b>Combine:</b> best distance from the two halves is &delta; = ${cur.d.toFixed(3)}. ${cur.size} point(s) lie within &delta; of the dividing line x = ${cur.midx}. Only these can form a closer pair across the line.`;
  else t = `<b>Better pair across the line:</b> ${pf(cur.pair[0])} and ${pf(cur.pair[1])}, d = ${cur.d.toFixed(3)}.`;
  if (V.k === tot - 1 && V.final) t += `<br><b style="color:${C.final}">Done.</b> Closest pair: ${pf(V.final.pair[0])} and ${pf(V.final.pair[1])}, distance ${V.final.d.toFixed(4)}.`;
  $("#vInfo").innerHTML = t + (cur ? `<small>Recursion depth ${cur.depth}</small>` : "");
}

/* controls */
const spd = () => Math.max(1, Math.round(Math.pow($("#vSpeed").value / 100, 2) * 400));
function vbtn() {
  const end = V.k >= V.ev.length - 1;
  $("#vPlay").innerHTML = V.playing ? "&#10074;&#10074; Pause" : V.k >= 0 && !end ? "&#9654; Resume" : end && V.ev.length ? "&#8634; Replay" : "&#9654; Play";
}
function tick(t) {
  if (!V.playing) return;
  V.acc += Math.min((t - V.last) / 1000, 0.1) * spd(); V.last = t;
  while (V.acc >= 1 && V.k < V.ev.length - 1) { V.k++; V.acc--; }
  vdraw();
  if (V.k >= V.ev.length - 1) { V.playing = false; vbtn(); return; }
  requestAnimationFrame(tick);
}
function vplay() {
  if (V.playing) { V.playing = false; vbtn(); return; }   // Pause
  if (V.k >= V.ev.length - 1) V.k = -1;                    // Replay
  V.playing = true; V.acc = 0; V.last = performance.now(); vbtn(); requestAnimationFrame(tick);
}
const vgo = (k) => { V.playing = false; V.k = Math.max(-1, Math.min(V.ev.length - 1, k)); vdraw(); vbtn(); };
$("#vPlay").onclick = vplay;
$("#vStep").onclick = () => vgo(V.k + 1);
$("#vBack").onclick = () => vgo(V.k - 1);
$("#vReset").onclick = () => vgo(-1);
$("#vEnd").onclick = () => vgo(V.ev.length - 1);
window.addEventListener("resize", () => { vlayout(); vdraw(); });

/* zoom / pan / hover */
cv.addEventListener("wheel", (e) => {
  if (!V.b) return; e.preventDefault();
  const m = cv.getBoundingClientRect(), mx = e.clientX - m.left, my = e.clientY - m.top;
  const z2 = Math.max(1, Math.min(40, V.zoom * (e.deltaY < 0 ? 1.18 : 1 / 1.18))), f = z2 / V.zoom, H = cv.clientHeight - PAD;
  V.ox = mx - PAD - (mx - PAD - V.ox) * f;
  V.oy = my - H + (H + V.oy - my) * f; V.zoom = z2; vdraw();
}, {passive: false});
let drag = null;
cv.addEventListener("mousedown", (e) => { drag = {x: e.clientX, y: e.clientY, ox: V.ox, oy: V.oy}; cv.classList.add("drag"); });
window.addEventListener("mouseup", () => { drag = null; cv.classList.remove("drag"); });
cv.addEventListener("dblclick", () => { V.zoom = 1; V.ox = V.oy = 0; vdraw(); });
cv.addEventListener("mousemove", (e) => {
  if (!V.b) return;
  if (drag) { V.ox = drag.ox + e.clientX - drag.x; V.oy = drag.oy + e.clientY - drag.y; vdraw(); return; }
  const m = cv.getBoundingClientRect(), mx = e.clientX - m.left, my = e.clientY - m.top;
  let bi = -1, bd = 100;
  for (let i = 0; i < V.pts.length; i++) {
    const d = (X(V.pts[i][0]) - mx) ** 2 + (Y(V.pts[i][1]) - my) ** 2;
    if (d < bd) { bd = d; bi = i; }
  }
  const tip = $("#tip");
  if (bi !== V.hover) { V.hover = bi; vdraw(); }
  tip.style.display = bi >= 0 ? "block" : "none";
  if (bi >= 0) { tip.textContent = pf(V.pts[bi]); tip.style.left = mx + 12 + "px"; tip.style.top = my + 12 + "px"; }
});
cv.addEventListener("mouseleave", () => { V.hover = -1; $("#tip").style.display = "none"; vdraw(); });

initAlgoPage({
  unit: "points",
  onResult: vsetup,
  render(r) {
    const [a, b] = r.pair;
    return `<div class="metrics">
      ${metric("Total points", r.n.toLocaleString())}
      ${metric("Minimum distance", r.distance.toFixed(4), "good")}
      ${metric("Execution time", fmtMs(r.time_ms))}
      ${metric("Closest pair", `(${a[0]}, ${a[1]}) &harr; (${b[0]}, ${b[1]})`, "wide", true)}
      ${metric("Recursive calls", r.recursive_calls.toLocaleString())}
      ${metric("Distance calculations", r.distance_calcs.toLocaleString())}
      ${metric("Theoretical complexity", r.complexity, "", true)}
      ${verifyMetric(r)}
    </div>`;
  },
});
