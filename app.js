(() => {
"use strict";
const $ = s => document.querySelector(s);
const el = (tag, attrs, ...kids) => { const n = document.createElement(tag); if (attrs) for (const k in attrs) { if (k === "class") n.className = attrs[k]; else if (k === "text") n.textContent = attrs[k]; else if (k.startsWith("on")) n.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) n.setAttribute(k, attrs[k]); } for (const c of kids) if (c !== null && c !== undefined) n.append(c.nodeType ? c : document.createTextNode(String(c))); return n; };
const safeUrl = u => (typeof u === "string" && /^https:\/\//i.test(u)) ? u : null;
const store = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k,v){ try { localStorage.setItem(k,v); } catch(e){} } };
const root = document.documentElement;
const dark = () => root.getAttribute("data-theme") === "dark";
const FAMC = { tech:["#257de0","#338ced"], nrm:["#f47230","#e76624"], rel:["#00b894","#00a888"], anc:["#f2a600","#d28e05"], eso:["#ee7fac","#e24d8b"], fra:["#008a17","#0aac23"], pol:["#6a4ce2","#9887ef"], hate:["#ec4647","#eb6263"] };
function T(){ return dark()
  ? { mode:"dark", bg:"#000000", ink:"#f2f1ed", ink2:"#a9a7a0", dim:"#3a3936", ev:"#6d6b65", theme:"#a9a7a0", agency:"#d9d7d0", lin:"#8a8880", auto:"#4a4945", conn:"#4a4945", person:"#d8b46a", ment:"#6f8aa8", ctx:"#3b3a37", hi:"#f2f1ed", hot:"#ffb347", cold:"#5aa9ff", warm:"#ff7a45", hState:"#4cc9f0", hTheme:"#c9a074", hAgency:"#b5e48c" }
  : { mode:"light", bg:"#ffffff", ink:"#111110", ink2:"#6b6b67", dim:"#dedcd5", ev:"#b4b1a9", theme:"#6b6b67", agency:"#2b2a28", lin:"#7d7b75", auto:"#c9c7c0", conn:"#c9c7c0", person:"#a87a1e", ment:"#4f6d8f", ctx:"#d7d5cf", hi:"#111110", hot:"#d9480f", cold:"#1c6fd1", warm:"#e8590c", hState:"#0b84a5", hTheme:"#8a5a2b", hAgency:"#5c8a1f" }; }
let TH = T();
const famColor = f => FAMC[f] ? FAMC[f][dark() ? 1 : 0] : TH.ink2;
const TYPE_LABEL = { GOV:"Government / state", WAR:"War / conflict", LAW:"Policy / law", ECON:"Economy / investment", MKT:"Market swing / anomaly", TECH:"Technology / science", CULT:"Culture / society", SOC:"Society / social movements" };
const TYPE_ORDER = ["GOV","WAR","LAW","ECON","MKT","TECH","CULT","SOC"];
const EV_LABEL = { D:"Documented", R:"Reported", A:"Alleged" };
const ST_LABEL = { A:"Active", D:"Defunct", R:"Revived", U:"Unclear" };
const HUBK = { state:"States & regions", theme:"Themes", agency:"Intelligence agencies" };
const REFK = { gov:"Government", court:"Court", archive:"Archive", academic:"Scholarly", press:"Press", ngo:"Watchdog / NGO", encyclopedia:"Encyclopedia", book:"Book", other:"Source" };
const ERAS = [["pre","Prehistoric","before 3000 BCE"],["anc","Ancient","3000 BCE–500"],["med","Medieval","500–1500"],["em","Early modern","1500–1800"],["mod","Modern","1800–1945"],["con","Contemporary","1945–now"],["und","Undated",""]];
const eraOf = y => y === null || y === undefined ? "und" : y < -3000 ? "pre" : y < 500 ? "anc" : y < 1500 ? "med" : y < 1800 ? "em" : y < 1945 ? "mod" : "con";
const fmtYear = y => y === null || y === undefined ? "—" : y < 0 ? (Math.abs(y).toLocaleString() + " BCE") : String(y);
const rgb = h => window.AtlasEngine.hexToRgb(h);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function hash(s){ let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }

// link kinds: physics weight w, rest length d, layer
const LK = {
  L: { label:"Lineage / schism", w:1.6, d:26, layer:"lin" },
  l: { label:"Tradition (family) link", w:0.45, d:40, layer:"auto" },
  P: { label:"Person moving between groups", w:0.9, d:32, layer:"people" },
  M: { label:"Named in this group's record", w:0.5, d:40, layer:"xref" },
  W: { label:"Encyclopedia cross-reference", w:0.45, d:42, layer:"xref" },
  R: { label:"Origin / base in this state or region", w:0.05, d:95, layer:"hub" },
  T: { label:"Theme in this group's profile", w:0.04, d:95, layer:"hub" },
  H: { label:"Data point tagged with this hub", w:0.3, d:30, layer:"events" },
};
const isHubKind = k => k === "R" || k === "T" || k[0] === "X";
const isTypeKind = k => TYPE_LABEL[k] !== undefined;

const MODES = [
  { id:"nbody", gl:"∴", group:"Layouts", t:"N-body field", d:"Spring–electrical n-body physics: every node repels like an electric charge (Coulomb's law, Barnes–Hut octree) and every link pulls like a spring (Hooke's law), inside a weak harmonic well that keeps unlinked nodes near the core. The simulation runs in a background thread; Reheat raises the temperature, as in simulated annealing." },
  { id:"orbits", gl:"◎", group:"Layouts", t:"Kepler orbits", d:"Each family is a star system. Its groups orbit the family's center with angular speed ∝ r^−3/2 (Kepler's third law), so inner groups circle faster. Older groups orbit farther out; context hubs sit at the shared barycenter." },
  { id:"spacetime", gl:"⟿", group:"Layouts", t:"Spacetime worldlines", d:"A spacetime diagram: the long axis is time, log-compressed so 100,000 BCE to 2026 fits; each family holds a sector around it. Defunct groups draw a worldline from founding to end, like particles in a Minkowski diagram." },
  { id:"cones", gl:"⧖", group:"Layouts", t:"Light cones (causal sets)", d:"Causal set theory models spacetime as a partial order of events. Here lineage and people moving between groups define the order: select a group to light its causal past (ancestors, blue) and causal future (descendants, warm) inside its two light cones." },
  { id:"descent", gl:"⇣", group:"Layouts", t:"Lineage potential", d:"Height is fixed by generation in the lineage graph, as in a uniform gravitational field: root traditions on top, offshoots below. Charge and springs arrange each layer sideways. Groups without lineage are hidden here." },
  { id:"modes", gl:"∿", group:"Layouts", t:"Normal modes", d:"Coordinates are the three slowest vibration modes of the whole network treated as a mass–spring lattice (eigenvectors of the normalized graph Laplacian), rank-scaled for legibility. Groups that move together in these modes sit together." },
  { id:"hyper", gl:"◌", group:"Layouts", t:"Hyperbolic lens", d:"The n-body layout mapped into a Poincaré ball around the selected node: distance r becomes R·tanh(r/R). The neighborhood stays large while the rest compresses toward the horizon. Click any node to move the lens." },
  { id:"sphere", gl:"◍", group:"Layouts", t:"Celestial sphere", d:"Stand at the center of the network and look out. Every node is projected onto a sphere by its direction in the n-body layout, like stars on the celestial sphere; lineage and people links become constellations. Drag to look around." },
  { id:"flat", gl:"□", group:"Layouts", t:"Flat field", d:"The same n-body physics confined to a plane, for reading many labels at once." },
  { id:"heat", gl:"♨", group:"Dynamics", t:"Heat diffusion", d:"The heat equation on the network (∂u/∂t = −Lu, the graph Laplacian). Heat starts at the selected group and spreads along every link in view; brightness is temperature. It shows how far and how fast influence can travel from one group. Click a node to restart from it." },
  { id:"sync", gl:"≋", group:"Dynamics", t:"Synchronization (Kuramoto)", d:"Each group is an oscillator with its own natural frequency, coupled to its neighbors (the Kuramoto model of fireflies and power grids). Raise the coupling and tightly linked clusters fall into step. The order parameter r measures how synchronized the whole network is." },
  { id:"circuit", gl:"⏛", group:"Dynamics", t:"Electrical circuit", d:"Every link is a resistor (Kirchhoff's laws). One amp is pushed from a source group to a sink group; the current shows every path that carries influence between them, and the effective resistance measures how strongly they are connected (lower = more and shorter paths). Click to set the source, shift-click to set the sink." },
  { id:"walk", gl:"⇝", group:"Dynamics", t:"Random walks (Markov flow)", d:"Hundreds of walkers hop along links at random, with occasional teleports (the PageRank Markov chain). Where they pile up is the network's stationary distribution: a measure of which groups the web of connections keeps returning to." },
];
const PHYS = new Set(["nbody","flat","descent"]), KIN = new Set(["orbits","spacetime","cones","modes","hyper","sphere"]), DYN = new Set(["heat","sync","circuit","walk"]);
const S = { fams:new Set(), eras:new Set(ERAS.map(e=>e[0])), st:new Set(["A","D","R","U"]), types:new Set(TYPE_ORDER), ev:new Set(["D","R","A"]), hubK:new Set(["state","theme","agency"]),
            lin:true, auto:true, people:true, xref:true, hubs:true, events:false, ctxAlways:false, hl:"", view:"graph", sel:null, hover:null, hoverLink:null, hist:[], label:2, mode:"nbody", isolate:false, fog:true, rotate:false, charge:30 };
let D, DET, EN = null, NODE = {}, NODES = [], LINKS = [], CONS = [], byGroupCons = {}, byEntCons = {}, byHubCons = {}, LINP = {}, LINC = {}, intelGroups = new Set(), ADJ = {}, PEOPLE = [], XREF = [], byGroupPeople = {}, byGroupXref = {};
const vis = { g:new Set(), h:new Set(), e:new Set(), conOk:new Set(), gh:new Set(), eh:new Set() };
let nbSnapshot = null, FOCUS = null;

new MutationObserver(() => applyTheme()).observe(root, { attributes:true, attributeFilter:["data-theme"] });
function webglOK(){ try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch(e) { return false; } }
Promise.all([fetch("data/graph.json").then(r=>r.json()), fetch("data/details.json").then(r=>r.json())]).then(([g, d]) => { D = g; DET = d; init(); }).catch(err => { $("#loading").textContent = "Could not load data: " + err; console.error(err); });

// ---------------- init ----------------
function init(){
  D.fam.forEach(f => S.fams.add(f[0]));
  CONS = DET.cons.map((c, i) => ({ i, g:c[0], type:c[1], e:c[2], region:c[3], year:c[4], rel:c[5], desc:c[6], src:c[7], hubs:c[8], ev:c[9], ctx:c[10] || "", refs:c[11] || [] }));
  for (const c of CONS) { (byGroupCons[c.g] ||= []).push(c); (byEntCons[c.e] ||= []).push(c); for (const h of c.hubs) (byHubCons[h] ||= []).push(c); }
  for (const l of DET.lin) { (LINP[l[0]] ||= []).push(l); (LINC[l[1]] ||= []).push(l); }
  PEOPLE = DET.people || []; XREF = DET.xref || [];
  PEOPLE.forEach((p, pi) => { for (const r of p[3]) (byGroupPeople[r[0]] ||= []).push(pi); });
  XREF.forEach((x, xi) => { (byGroupXref[x[0]] ||= []).push(xi); (byGroupXref[x[1]] ||= []).push(xi); });
  for (const h of Object.keys(byHubCons)) if (DET.hubs[h] && DET.hubs[h][1] === "agency") for (const c of byHubCons[h]) intelGroups.add(c.g);
  for (const n of D.nodes) {
    const [id, label, kind, sub, st, yr, x2, y2, tx, ty, size, flags, cat, p3, sp, depth, endYear] = n;
    const o = { id, label, kind, sub, st, yr, size, flags, cat, era: kind === "g" ? eraOf(yr) : null, p3, sp, depth: depth === undefined ? -1 : depth, endYear: endYear === undefined ? null : endYear, x: p3[0], y: p3[1], z: p3[2], color:[1,1,1,1] };
    o.val = kind === "g" ? Math.pow(size, 2.2) / 6 : kind === "h" ? Math.pow(size, 2.2) / 5 : Math.pow(size, 2) / 8;
    o.baseSize = kind === "g" ? Math.min(20, 4.6 * Math.cbrt(o.val)) : kind === "h" ? Math.min(28, 6.8 * Math.cbrt(o.val)) : 3.4 * Math.cbrt(o.val);
    o.shape = kind === "e" ? 2 : 0; o.size = o.baseSize;
    NODE[id] = o; NODES.push(o); ADJ[id] = [];
  }
  let k = 0;
  for (const e of D.edges) {
    const [s, t, kind, ci] = e; if (!NODE[s] || !NODE[t]) continue;
    const l = { id:"l" + (k++), s, t, kind, ci: ci === undefined ? -1 : ci };
    LINKS.push(l); ADJ[s].push(l); ADJ[t].push(l);
  }
  buildModes(); buildFilters(); buildLegend();
  if (!webglOK()) { $("#loading").remove(); $("#nogl").style.display = "grid"; recompute(); wireUI(); return; }
  makeEngine();
  recompute(true);
  setMode("nbody", true);
  setTimeout(() => fitCore(1200), 2200);
  wireUI();
  $("#loading").remove();
  const h = decodeURIComponent(location.hash.slice(1)); if (h && NODE[h]) setTimeout(() => select(h, true, true), 1200);
}

// ---------------- engine ----------------
let overGraph = false, downAt = null, lastMouse = null, pickQueued = false;
function makeEngine(){
  EN = new window.AtlasEngine($("#graph"), $("#labels"));
  EN.setTheme(TH.bg, dark()); EN.setFog(S.fog); applyLabelInk();
  EN.onSettled = () => { if (S.mode === "nbody") nbSnapshot = snap(); };
  const cv = EN.renderer.domElement;
  cv.addEventListener("pointermove", e => { lastMouse = e; overGraph = true; moveTip(e); if (!pickQueued) { pickQueued = true; requestAnimationFrame(doPick); } });
  cv.addEventListener("pointerleave", () => { overGraph = false; S.hoverLink = null; hideTip(); if (S.hover) { S.hover = null; refreshStyles(false); } });
  cv.addEventListener("pointerdown", e => { downAt = { x:e.clientX, y:e.clientY, t:performance.now() }; });
  cv.addEventListener("pointerup", e => {
    if (!downAt) return; const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y); downAt = null; if (moved > 5) return;
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const i = EN.pick(mx, my);
    if (i >= 0) { const id = EN.nodes[i].id; if (S.mode === "circuit") { if (e.shiftKey) DYNS.circuitSink = id; else DYNS.circuitSource = id; select(id, true, false); startDynamics(); return; } if (S.mode === "heat") { select(id, true, false); startDynamics(); return; } select(id, true, true); return; }
    const k = EN.pickLink(mx, my, 4, l => linkShown(l.ref));
    if (k >= 0) { openLink(EN.links[k].ref); return; }
    clearSelection();
  });
}
function doPick(){
  pickQueued = false; if (!lastMouse || !EN || !overGraph) return;
  const r = EN.renderer.domElement.getBoundingClientRect(), mx = lastMouse.clientX - r.left, my = lastMouse.clientY - r.top;
  const i = EN.pick(mx, my); const id = i >= 0 ? EN.nodes[i].id : null;
  if (id !== S.hover) { S.hover = id; EN.renderer.domElement.style.cursor = id ? "pointer" : "grab"; refreshStyles(false); }
  if (id) { S.hoverLink = null; showTip(NODE[id]); return; }
  const k = EN.pickLink(mx, my, 4, l => linkShown(l.ref)); const l = k >= 0 ? EN.links[k].ref : null;
  if (l !== S.hoverLink) { S.hoverLink = l; refreshHighlight(); }
  if (l) { EN.renderer.domElement.style.cursor = "pointer"; showLinkTip(l); } else { EN.renderer.domElement.style.cursor = "grab"; hideTip(); }
}
function clearSelection(){ if (S.sel) { pinSel(null); S.sel = null; S.hist = []; closePanel(); refreshStyles(true); if (S.mode === "hyper") setMode("hyper", true); if (S.mode === "cones") drawCones(); if (S.isolate) recompute(); } }
const snap = () => Object.fromEntries(NODES.map(n => [n.id, [n.x, n.y, n.z]]));
function fitCore(ms){
  if (!EN || !EN.nodes.length) return;
  const ns = EN.nodes; let cx = 0, cy = 0, cz = 0; for (const n of ns) { cx += n.x; cy += n.y; cz += n.z; } cx /= ns.length; cy /= ns.length; cz /= ns.length;
  const d = ns.map(n => Math.hypot(n.x - cx, n.y - cy, n.z - cz)).sort((a, b) => a - b); const lim = d[Math.floor(d.length * 0.85)] || Infinity;
  EN.fit(n => Math.hypot(n.x - cx, n.y - cy, n.z - cz) <= lim, ms || 900, 1.05);
}

// ---------------- visibility ----------------
function nodeAllowed(id){ const n = NODE[id]; if (n.kind === "g") { if (!vis.g.has(id)) return false; if (S.mode === "descent" && n.depth < 0) return false; return true; } if (S.mode === "descent") return false; return n.kind === "h" ? vis.h.has(id) : vis.e.has(id); }
function linkAllowed(l){
  if (!nodeAllowed(l.s) || !nodeAllowed(l.t)) return false;
  const k = l.kind;
  if (k === "L") return S.lin || S.mode === "descent";
  if (k === "l") return S.auto || S.mode === "descent";
  if (S.mode === "descent") return false;
  if (k === "P") return S.people;
  if (k === "M" || k === "W") return S.xref;
  if (k === "R" || k === "T") return S.hubs && !S.events && S.hubK.has(NODE[l.t].sub);
  if (k === "H") return S.events && S.hubs && vis.eh.has(l.s + "|" + l.t);
  if (k[0] === "X") return !S.events && vis.gh.has(l.s + "|" + l.t);
  return S.events && vis.conOk.has(l.ci);
}
function linkShown(l){ // drawn right now (hub links only on focus unless 'always')
  if (!l) return false; if (!isHubKind(l.kind)) return true; if (S.ctxAlways) return true;
  const c = S.sel || S.hover; return !!c && (l.s === c || l.t === c);
}
function recompute(first){
  vis.g.clear(); vis.h.clear(); vis.e.clear(); vis.conOk.clear(); vis.gh.clear(); vis.eh.clear();
  for (const n of NODES) if (n.kind === "g" && S.fams.has(n.sub) && S.eras.has(n.era) && S.st.has(n.st)) vis.g.add(n.id);
  for (const c of CONS) {
    if (!vis.g.has(c.g) || !S.types.has(c.type) || !S.ev.has(c.ev)) continue;
    vis.conOk.add(c.i); if (S.events) vis.e.add(c.e);
    for (const h of c.hubs) { const hk = DET.hubs[h] && DET.hubs[h][1]; if (!S.hubs || !S.hubK.has(hk)) continue; vis.h.add(h); vis.gh.add(c.g + "|" + h); vis.eh.add(c.e + "|" + h); }
  }
  if (S.hubs && !S.events) for (const l of LINKS) if ((l.kind === "R" || l.kind === "T") && vis.g.has(l.s) && S.hubK.has(NODE[l.t].sub)) vis.h.add(l.t);
  if (S.isolate && S.sel) { const keep = neighborhood(S.sel); for (const set of [vis.g, vis.h, vis.e]) for (const id of [...set]) if (!keep.has(id)) set.delete(id); }
  if (S.view === "list") renderList(); if (S.view === "conns") renderConns();
  if (!EN) { updateCounts(); return; }
  const nodes = NODES.filter(n => nodeAllowed(n.id));
  const idx = new Map(nodes.map((n, i) => [n.id, i]));
  const links = []; for (const l of LINKS) if (linkAllowed(l)) links.push({ s: idx.get(l.s), t: idx.get(l.t), ref: l, color:[0,0,0,0] });
  EN.setGraph(nodes, links);
  updateCounts();
  if (!first) { if (PHYS.has(S.mode)) startPhysics(0.5); else if (DYN.has(S.mode)) startDynamics(); else setMode(S.mode, true); }
  refreshStyles(true);
}
function neighborhood(id){ const s = new Set([id]); for (const l of ADJ[id] || []) s.add(l.s === id ? l.t : l.s); return s; }

// ---------------- physics ----------------
function startPhysics(alpha){
  const ns = EN.nodes, N = ns.length, cs = S.charge;
  const str = new Float32Array(N); ns.forEach((n, i) => str[i] = n.kind === "h" ? -cs * 3 : n.kind === "e" ? -cs / 4 : -cs);
  const L = EN.links.length, ls = new Int32Array(L), lt = new Int32Array(L), ld = new Float32Array(L), lw = new Float32Array(L);
  EN.links.forEach((l, k) => { const kind = l.ref.kind; const spec = LK[kind] || (kind[0] === "X" ? { w:0.03, d:70 } : { w:0.25, d:20 }); ls[k] = l.s; lt[k] = l.t; ld[k] = spec.d; lw[k] = spec.w; });
  let fixY = null;
  if (S.mode === "descent") { fixY = new Float32Array(N); ns.forEach((n, i) => fixY[i] = n.depth >= 0 ? (5 - n.depth) * 70 : NaN); }
  if (S.mode === "flat") for (const n of ns) n.z = 0;
  if (S.mode !== "flat") for (const n of ns) if (!isFinite(n.z)) n.z = (hash(n.id + "z") - 0.5) * 80;
  EN.simInit({ dims: S.mode === "flat" ? 2 : 3, str, ls, lt, ld, lw, alpha, fixY, gather:1 });
  if (S.sel && EN.idx.has(S.sel)) EN.simPin(EN.idx.get(S.sel), true);
  EN.simStart(alpha);
}
function pinSel(id){ if (!EN || !PHYS.has(S.mode)) return; EN.simUnpinAll(); if (id && EN.idx.has(id)) EN.simPin(EN.idx.get(id), true); }

// ---------------- styles ----------------
function hubColor(n){ return n.sub === "state" ? TH.hState : n.sub === "agency" ? TH.hAgency : TH.hTheme; }
function baseColor(n){ return n.kind === "g" ? famColor(n.sub) : n.kind === "h" ? hubColor(n) : TH.ev; }
function hlMatch(id){ const n = NODE[id]; if (!S.hl || n.kind !== "g") return true; if (S.hl === "bay") return !!(n.flags & 2); if (S.hl === "machine") return !!(n.flags & 1); if (S.hl === "intel") return intelGroups.has(id); if (S.hl === "people") return !!byGroupPeople[id]; return true; }
function linkBase(l){
  const k = l.kind; const bg = rgb(TH.bg);
  if (k === "L") return [...rgb(TH.lin), 0.38];
  if (k === "l") return [...rgb(TH.auto), 0.26];
  if (k === "P") return [...rgb(TH.person), 0.5];
  if (k === "M" || k === "W") return [...rgb(TH.ment), 0.32];
  if (isHubKind(k)) return [...rgb(TH.ctx), 0.35];
  return [...rgb(TH.conn), 0.4];
}
let DEGV = null;
function degreeInView(){ DEGV = new Map(); for (const l of EN.links) { DEGV.set(l.s, (DEGV.get(l.s) || 0) + 1); DEGV.set(l.t, (DEGV.get(l.t) || 0) + 1); } }
const hubThin = l => { const d = Math.max(DEGV.get(l.s) || 1, DEGV.get(l.t) || 1); return Math.max(0.18, Math.min(1, 2.6 / Math.sqrt(d))); };
function refreshStyles(full){
  if (!EN) return;
  if (full || !DEGV) degreeInView();
  if (DYN.has(S.mode) && DYNS.active) { refreshHighlight(); updateLabels(); return; } // dynamics own the colors
  const c = S.sel || S.hover; FOCUS = c ? neighborhood(c) : null;
  const dimRGB = rgb(TH.dim), bg = rgb(TH.bg);
  for (const n of EN.nodes) {
    let col = rgb(baseColor(n)), a = 1;
    if (FOCUS && !FOCUS.has(n.id)) col = dimRGB; else if (!FOCUS && S.hl && n.kind === "g" && !hlMatch(n.id)) col = dimRGB;
    if (S.mode === "cones" && CONE.past) { if (n.id === S.sel) col = rgb(TH.hi); else if (CONE.past.has(n.id)) col = rgb(TH.cold); else if (CONE.future.has(n.id)) col = rgb(TH.warm); else col = dimRGB; }
    n.color = [col[0], col[1], col[2], a]; n.size = n.baseSize * (n.id === c ? (n.kind === "h" ? 1.1 : 1.3) : 1);
  }
  for (const l of EN.links) {
    const r = l.ref; let col;
    if (!linkShown(r)) col = [0, 0, 0, 0];
    else if (FOCUS) col = (r.s === c || r.t === c) ? [0, 0, 0, 0] : [...dimRGB, 0.22];
    else if (S.hl && (!hlMatch(r.s) || !hlMatch(r.t))) col = [...dimRGB, 0.3];
    else { col = linkBase(r); col[3] *= hubThin(l); }
    l.color = col;
  }
  EN.restyle(); refreshHighlight(); updateLabels();
}
function refreshHighlight(){ // fat lines for the focus node's links and the hovered link
  if (!EN) return; const c = S.sel || S.hover; const list = [];
  if (!(DYN.has(S.mode) && DYNS.active && S.mode === "circuit")) {
    const bgc = rgb(TH.bg), soft = h => mix(rgb(h), bgc, 0.35);
    const mine = []; for (const l of EN.links) { const r = l.ref; if (c && (r.s === c || r.t === c) && linkShown(r)) mine.push(l); }
    const busy = mine.length > 36;
    for (const l of mine) { const r = l.ref; const col = soft(r.kind === "P" ? TH.person : r.kind === "M" || r.kind === "W" ? TH.ment : TH.hi);
      if (busy && isHubKind(r.kind)) { l.color = [...col, 0.22]; continue; } // many hub links: keep them as faint hairlines
      list.push({ s:l.s, t:l.t, color: col }); }
    if (busy) EN.restyle();
    if (S.hoverLink) { const k = EN.links.findIndex(l => l.ref === S.hoverLink); if (k >= 0) list.push({ s:EN.links[k].s, t:EN.links[k].t, color: rgb(TH.hi) }); }
    EN.hiMat.linewidth = list.length > 60 ? 0.8 : 1.0; EN.setHighlight(list.slice(0, 120));
  }
  setFlow(list);
}
// particles that flow along the highlighted links (direction: from the focus node outward)
let flowState = null;
function setFlow(list){
  if (DYN.has(S.mode) && DYNS.active) return;
  if (!list.length) { if (flowState) { EN.setParticles(0); flowState = null; } return; }
  const per = list.length > 40 ? 1 : 2, n = Math.min(160, list.length * per); const P = EN.setParticles(n, 3.2);
  const c = S.sel || S.hover, ci = c ? EN.idx.get(c) : -1;
  flowState = { P, segs: list.slice(0, Math.ceil(n / per)).map(l => l.s === ci ? [l.s, l.t, l.color] : [l.t, l.s, l.color]), t0: performance.now() };
}
const flowHook = now => {
  if (!flowState || !EN) return false; const { P, segs } = flowState; const pos = EN.pos; const t = (now - flowState.t0) / 1000;
  let k = 0;
  for (let si = 0; si < segs.length; si++) { const [a, b, col] = segs[si]; for (let j = 0; j < 2; j++) { if (k >= P.size.length) break; const f = ((t * 0.45 + j / 2 + si * 0.137) % 1); P.pos[k*3] = pos[a*3] + (pos[b*3] - pos[a*3]) * f; P.pos[k*3+1] = pos[a*3+1] + (pos[b*3+1] - pos[a*3+1]) * f; P.pos[k*3+2] = pos[a*3+2] + (pos[b*3+2] - pos[a*3+2]) * f; P.col[k*4] = col[0]; P.col[k*4+1] = col[1]; P.col[k*4+2] = col[2]; P.col[k*4+3] = 0.85 * Math.sin(Math.PI * f); k++; } }
  P.commit(); return true;
};

// ---------------- labels ----------------
const LABEL_TOP = [0, 40, 90, 180, 360];
function updateLabels(){
  if (!EN) return;
  const topN = LABEL_TOP[S.label], list = [], c = S.sel || S.hover;
  const groups = EN.nodes.map((n, i) => [n, i]).filter(([n]) => n.kind === "g");
  if (DYN.has(S.mode) && DYNS.active && DYNS.labelScore) {
    groups.map(([n, i]) => [n, i, DYNS.labelScore(i)]).sort((a, b) => b[2] - a[2]).slice(0, Math.max(25, topN / 2)).forEach(([n, i, s]) => list.push({ i, text:n.label, kind:"g", prio: 500 + s }));
  } else if (topN) {
    groups.sort((a, b) => b[0].size - a[0].size).slice(0, topN).forEach(([n, i]) => list.push({ i, text:n.label, kind:"g", prio: n.size * 10 }));
    if (S.label >= 2) EN.nodes.map((n, i) => [n, i]).filter(([n]) => n.kind === "h").sort((a, b) => b[0].size - a[0].size).slice(0, Math.round(topN / 4)).forEach(([n, i]) => list.push({ i, text:n.label, kind:"h", prio: 40 + n.size * 10 }));
  }
  if (S.hl && !FOCUS) groups.filter(([n]) => hlMatch(n.id)).slice(0, 60).forEach(([n, i]) => list.push({ i, text:n.label, kind:"g", prio: 300 }));
  if (S.mode === "cones" && CONE.past) for (const id of [...CONE.past, ...CONE.future]) { const i = EN.idx.get(id); if (i !== undefined) list.push({ i, text: NODE[id].label, kind:"g", prio: 2000, color: CONE.past.has(id) ? TH.cold : TH.warm }); }
  if (c) { for (const id of neighborhood(c)) { if (id === c) continue; const i = EN.idx.get(id); if (i !== undefined) list.push({ i, text: NODE[id].label, kind: NODE[id].kind === "h" ? "h" : "g", prio: 1e4 + NODE[id].size }); } const i = EN.idx.get(c); if (i !== undefined) list.push({ i, text: NODE[c].label, kind:"hi", prio:1e7, force:true }); }
  // one label per node: keep the highest-priority entry
  const best = new Map(); for (const L of list) { if (L.i === undefined) continue; const b = best.get(L.i); if (!b || L.prio > b.prio) best.set(L.i, L); }
  const dedup = [...best.values()]; for (const x of EXTRA_LABELS) dedup.push(x);
  list.length = 0; list.push(...dedup);
  $("#labN").textContent = topN ? String(topN) : "off";
  EN.setLabels(list);
}
let EXTRA_LABELS = [];
function applyLabelInk(){ if (!EN) return; EN.labelInk = TH.ink; EN.labelInk2 = TH.ink2; EN.labelHalo = TH.bg; const f = getComputedStyle(document.body).getPropertyValue("--f-body"); if (f) EN.labelFont = f.trim(); EN.labelsDirty = true; }

// ---------------- models ----------------
const FAMI = () => Object.fromEntries(D.fam.map((f, i) => [f[0], i]));
const timeX = y => { const v = -Math.log10(2050 - y); return (v + 5.009) / 3.629 * 1500 - 750; };
let animHook = null, orbitParams = null, orbitPaused = false;
function setHook(h){ if (animHook) EN.frameHooks = EN.frameHooks.filter(x => x !== animHook); animHook = h; if (h) EN.frameHooks.push(h); }
function setMode(m, quiet){
  if (!EN) { S.mode = m; return; }
  const prev = S.mode; if (PHYS.has(prev) && prev !== "descent" && EN.nodes.length) nbSnapshot = snap();
  S.mode = m; setHook(null); stopDynamics(); EN.clearExtras(); EXTRA_LABELS = []; CONE.past = null;
  EN.controls.enableZoom = true; EN.setFog(S.fog); if (EN.camera.fov !== 45) EN.setFov(45);
  document.querySelectorAll(".mode").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === m)));
  if ((prev === "descent") !== (m === "descent")) { recompute(true); }
  renderModeCard();
  if (PHYS.has(m)) {
    EN.simStop();
    if (prev !== m && !PHYS.has(prev) && nbSnapshot && m !== "descent") { for (const n of EN.nodes) { const p = nbSnapshot[n.id]; if (p) { n.x = p[0]; n.y = p[1]; n.z = p[2]; } } EN._syncPositions(); }
    startPhysics(prev === m ? 0.3 : 1);
    if (!quiet || prev !== m) { if (m === "flat") EN.tweenCamera({ x:0, y:0, z:1500 }, { x:0, y:0, z:0 }, 900); setTimeout(() => fitCore(900), m === "flat" ? 1500 : 1100); }
    refreshStyles(true); return;
  }
  EN.simStop();
  if (DYN.has(m)) { // dynamics run on the n-body layout
    const base = nbSnapshot || Object.fromEntries(NODES.map(n => [n.id, n.p3]));
    const target = {}; for (const n of NODES) target[n.id] = base[n.id] || n.p3;
    tweenTo(target, prev === "nbody" || DYN.has(prev) ? 1 : 900, () => { startDynamics(); if (!quiet && !PHYS.has(prev) && !DYN.has(prev)) fitCore(900); });
    return;
  }
  const target = targetsFor(m);
  tweenTo(target, 900, () => {
    if (m === "orbits") startOrbits();
    if (m === "spacetime" || m === "cones") drawSpacetime();
    if (m === "cones") drawCones();
    if (m === "sphere") enterSphere();
    if (!quiet || prev !== m) frameFor(m);
    refreshStyles(true);
  });
}
function frameFor(m){
  const views = { orbits: { x: 0, y: 1250, z: 1450 }, spacetime: { x: 0, y: 380, z: 1750 }, cones: { x: 0, y: 380, z: 1750 }, hyper: { x: 0, y: 240, z: 1250 } };
  if (m === "sphere") return; const v = views[m]; if (v) EN.tweenCamera(v, { x: 0, y: 0, z: 0 }, 1000); else fitCore(900);
}
function tweenTo(target, dur, done){
  const from = EN.nodes.map(n => [n.x, n.y, n.z]); const to = EN.nodes.map(n => target[n.id] || [n.x, n.y, n.z]);
  const t0 = performance.now();
  setHook(now => { const p = Math.min(1, (now - t0) / dur), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    EN.nodes.forEach((n, i) => { const a = from[i], b = to[i]; n.x = a[0] + (b[0] - a[0]) * e; n.y = a[1] + (b[1] - a[1]) * e; n.z = a[2] + (b[2] - a[2]) * e; });
    EN._syncPositions(); if (p >= 1) { setHook(null); done && done(); } return true; });
}
function targetsFor(m){
  const T = {}, fi = FAMI(), F = D.fam.length;
  if (m === "modes") { for (const n of NODES) T[n.id] = [n.sp[0] * 9, n.sp[1] * 9, n.sp[2] * 9]; return T; }
  if (m === "hyper") {
    const base = nbSnapshot || Object.fromEntries(NODES.map(n => [n.id, n.p3]));
    const c = S.sel && base[S.sel] ? base[S.sel] : [0, 0, 0]; const R = 260, OUT = 520;
    for (const n of NODES) { const p = base[n.id] || n.p3; const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; const r = Math.hypot(d[0], d[1], d[2]) || 1e-6; const k = OUT * Math.tanh(r / R) / r; T[n.id] = [d[0] * k, d[1] * k, d[2] * k]; }
    return T;
  }
  if (m === "sphere") {
    const base = nbSnapshot || Object.fromEntries(NODES.map(n => [n.id, n.p3]));
    let cx = 0, cy = 0, cz = 0, k = 0; for (const n of EN.nodes) { const p = base[n.id] || n.p3; cx += p[0]; cy += p[1]; cz += p[2]; k++; } cx /= k || 1; cy /= k || 1; cz /= k || 1;
    for (const n of NODES) { const p = base[n.id] || n.p3; let d = [p[0] - cx, p[1] - cy, p[2] - cz]; let r = Math.hypot(d[0], d[1], d[2]); if (r < 1e-3) { d = [hash(n.id) - .5, hash(n.id + "y") - .5, hash(n.id + "z") - .5]; r = Math.hypot(...d); } const R = n.kind === "h" ? 560 : 640; T[n.id] = [d[0] / r * R, d[1] / r * R, d[2] / r * R]; }
    return T;
  }
  if (m === "spacetime" || m === "cones") {
    const hs = NODES.filter(x => x.kind === "h");
    for (const n of NODES) {
      if (n.kind === "g") { const a = (fi[n.sub] + 0.15 + 0.7 * hash(n.id)) / F * Math.PI * 2, r = 150 + 170 * hash(n.id + "r"); const x = n.yr === null ? -820 - 40 * hash(n.id + "x") : timeX(n.yr); T[n.id] = [x, Math.cos(a) * r, Math.sin(a) * r]; }
      else if (n.kind === "e") { const a = hash(n.id) * Math.PI * 2, r = 40 + 60 * hash(n.id + "r"); T[n.id] = [n.yr === null ? -820 : timeX(n.yr), Math.cos(a) * r, Math.sin(a) * r]; }
      else { const i = hs.indexOf(n); const a = i / hs.length * Math.PI * 2; T[n.id] = [timeX(2026) + 140, Math.cos(a) * 260, Math.sin(a) * 260]; }
    }
    return T;
  }
  if (m === "orbits") {
    orbitParams = {};
    const byFam = {}; for (const n of NODES) if (n.kind === "g") (byFam[n.sub] ||= []).push(n);
    const centers = {}; D.fam.forEach((f, i) => { const a = i / F * Math.PI * 2; centers[f[0]] = [Math.cos(a) * 760, (i % 2 ? 1 : -1) * 60, Math.sin(a) * 760]; });
    for (const f in byFam) { const arr = byFam[f].slice().sort((a, b) => (b.yr === null ? 1e9 : b.yr) - (a.yr === null ? 1e9 : a.yr)); arr.forEach((n, i) => { const r = 34 + 13 * Math.sqrt(i * 3.2); orbitParams[n.id] = { c: centers[f], r, inc: (hash(n.id + "i") - 0.5) * 0.9, node: hash(n.id + "n") * Math.PI * 2, ph: hash(n.id + "p") * Math.PI * 2, w: 9.0 * Math.pow(r, -1.5) }; }); }
    const hs = NODES.filter(x => x.kind === "h"); hs.forEach((n, i) => { const k = (i + 0.5) / hs.length, yk = 1 - 2 * k, rr = Math.sqrt(1 - yk * yk), th = i * 2.399963; orbitParams[n.id] = { fixed: [Math.cos(th) * rr * 150, yk * 150, Math.sin(th) * rr * 150] }; });
    for (const n of NODES) if (n.kind === "e") { const c0 = (byEntCons[n.id] || [])[0]; orbitParams[n.id] = { follow: c0 ? c0.g : null, off: [(hash(n.id) - .5) * 30, (hash(n.id + "y") - .5) * 30, (hash(n.id + "z") - .5) * 30] }; }
    for (const n of NODES) T[n.id] = orbitPos(n, 0);
    return T;
  }
  return T;
}
function orbitPos(n, t){
  const p = orbitParams[n.id]; if (!p) return [n.x || 0, n.y || 0, n.z || 0];
  if (p.fixed) return p.fixed;
  if (p.follow) { const b = orbitParams[p.follow] ? orbitPos(NODE[p.follow], t) : [0, 0, 0]; return [b[0] + p.off[0], b[1] + p.off[1], b[2] + p.off[2]]; }
  const a = p.ph + p.w * t; let x = Math.cos(a) * p.r, y, z = Math.sin(a) * p.r;
  y = z * Math.sin(p.inc); z = z * Math.cos(p.inc);
  const xr = x * Math.cos(p.node) - z * Math.sin(p.node), zr = x * Math.sin(p.node) + z * Math.cos(p.node);
  return [p.c[0] + xr, p.c[1] + y, p.c[2] + zr];
}
function startOrbits(){
  let last = performance.now(), t = 0;
  setHook(now => { if (!orbitPaused) t += (now - last) / 1000; last = now; if (orbitPaused) return false; for (const n of EN.nodes) { const p = orbitPos(n, t); n.x = p[0]; n.y = p[1]; n.z = p[2]; } EN._syncPositions(); return true; });
}
function lineObj(pts, color, opacity){ const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent:true, opacity })); }
function drawSpacetime(){
  EN.addExtra(lineObj([timeX(-100000), 0, 0, timeX(2026) + 60, 0, 0], TH.ink2, 0.5));
  const ticks = [[-100000,"100,000 BCE"],[-10000,"10,000 BCE"],[-3000,"3000 BCE"],[0,"1 CE"],[1000,"1000"],[1500,"1500"],[1800,"1800"],[1900,"1900"],[1950,"1950"],[2000,"2000"]];
  const tp = []; EXTRA_LABELS = [];
  for (const [y, txt] of ticks) { const x = timeX(y); tp.push(x, -8, 0, x, 8, 0); EXTRA_LABELS.push({ x, y:-360, z:0, text:txt, kind:"tick", prio:50 }); }
  EN.addExtra(lineObj(tp, TH.ink2, 0.5));
  const F = D.fam.length; D.fam.forEach(([f, name], i) => { const a = (i + 0.5) / F * Math.PI * 2; EXTRA_LABELS.push({ x: timeX(-100000) - 60, y: Math.cos(a) * 340, z: Math.sin(a) * 340, text: name.split(",")[0], kind:"sector", prio:45 }); });
  const per = {};
  for (const n of EN.nodes) { if (n.kind !== "g" || n.endYear === null || n.yr === null || n.endYear <= n.yr) continue; (per[n.sub] ||= []).push(n); }
  for (const f in per) { const pts = []; for (const n of per[f]) pts.push(timeX(n.yr), n.y, n.z, timeX(Math.min(n.endYear, 2026)), n.y, n.z); EN.addExtra(lineObj(pts, famColor(f), 0.5)); }
  updateLabels();
}
// causal sets: lineage + people links give a partial order (earlier → later)
const CONE = { past:null, future:null, cones:[] };
function causal(id, dir){ // dir = 'past' follows parents and earlier people-links; 'future' children and later
  const out = new Set(), stack = [id];
  while (stack.length) { const x = stack.pop();
    const next = [];
    if (dir === "past") { for (const l of LINP[x] || []) next.push(l[1]); } else { for (const l of LINC[x] || []) next.push(l[0]); }
    for (const pi of byGroupPeople[x] || []) { const rows = PEOPLE[pi][3]; const k = rows.findIndex(r => r[0] === x); if (dir === "past" && k > 0) next.push(rows[k - 1][0]); if (dir === "future" && k >= 0 && k < rows.length - 1) next.push(rows[k + 1][0]); }
    for (const y of next) if (y !== id && !out.has(y) && NODE[y]) { out.add(y); stack.push(y); }
  }
  return out;
}
function drawCones(){
  for (const c of CONE.cones) { EN.scene.remove(c); c.geometry.dispose(); c.material.dispose(); } CONE.cones = [];
  CONE.past = null; CONE.future = null;
  if (!S.sel || NODE[S.sel].kind !== "g") { renderModeCard(); refreshStyles(true); return; }
  CONE.past = causal(S.sel, "past"); CONE.future = causal(S.sel, "future");
  const n = NODE[S.sel]; const x0 = n.x;
  const mk = (len, color, dirSign) => { const h = Math.max(30, len); const g = new THREE.ConeGeometry(Math.min(380, h * 0.42), h, 48, 1, true); const m = new THREE.MeshBasicMaterial({ color, transparent:true, opacity: dark() ? 0.05 : 0.07, depthWrite:false, side:THREE.DoubleSide }); const c = new THREE.Mesh(g, m); c.rotation.z = dirSign > 0 ? Math.PI / 2 : -Math.PI / 2; c.position.set(x0 - dirSign * h / 2, n.y, n.z); EN.scene.add(c); CONE.cones.push(c); };
  mk(x0 - timeX(-100000) + 40, TH.cold, 1); mk(timeX(2026) + 40 - x0, TH.warm, -1);
  renderModeCard(); refreshStyles(true);
}
function enterSphere(){
  EN.setFog(false); EN.setFov(70); EN.controls.enableZoom = false;
  EN.tweenCamera({ x:0, y:0, z:1 }, { x:0, y:0, z:0 }, 900);
}

// ---------------- dynamics (heat, sync, circuit, walks) ----------------
const DYNS = { active:false, circuitSource:null, circuitSink:null, K:1.4, speed:1, paused:false, labelScore:null, info:{} };
function graphCSR(){ // weighted adjacency of what is in view
  const N = EN.nodes.length, deg = new Float64Array(N), cnt = new Int32Array(N + 1);
  const W = l => { const k = l.ref.kind; return k === "L" ? 1 : k === "P" ? 0.9 : k === "l" ? 0.5 : k === "M" || k === "W" ? 0.6 : isHubKind(k) ? 0.15 : 0.5; };
  for (const l of EN.links) { cnt[l.s + 1]++; cnt[l.t + 1]++; }
  for (let i = 0; i < N; i++) cnt[i + 1] += cnt[i];
  const nb = new Int32Array(cnt[N]), w = new Float64Array(cnt[N]), fill = cnt.slice(0, N);
  for (const l of EN.links) { const ww = W(l); nb[fill[l.s]] = l.t; w[fill[l.s]++] = ww; nb[fill[l.t]] = l.s; w[fill[l.t]++] = ww; deg[l.s] += ww; deg[l.t] += ww; }
  return { N, off:cnt, nb, w, deg };
}
function pickDefaultSource(G){ let best = 0; for (let i = 0; i < G.N; i++) if (EN.nodes[i].kind === "g" && G.deg[i] > G.deg[best]) best = i; return best; }
function stopDynamics(){ DYNS.active = false; DYNS.labelScore = null; if (EN) { EN.frameHooks = EN.frameHooks.filter(h => h !== dynHook); EN.setParticles(0); EN.setHighlight([]); } }
let dynHook = null;
function startDynamics(){
  if (!EN) return; stopDynamics(); DYNS.active = true; flowState = null; EN.setParticles(0);
  const G = graphCSR(), N = G.N; const famRGB = EN.nodes.map(n => rgb(baseColor(n))); const dimRGB = rgb(TH.dim);
  const selI = S.sel && EN.idx.has(S.sel) ? EN.idx.get(S.sel) : -1;
  if (S.mode === "heat") {
    const src = selI >= 0 ? selI : pickDefaultSource(G); let u = new Float64Array(N), nu = new Float64Array(N); u[src] = 1; let t = 0;
    const hot = rgb(TH.hot), white = rgb(TH.hi);
    DYNS.info = { src, t:0, warm:0 }; DYNS.labelScore = i => u[i] / (umax || 1);
    let umax = 1;
    dynHook = () => {
      if (DYNS.paused) return false;
      for (let s = 0; s < 3 * DYNS.speed; s++) { for (let i = 0; i < N; i++) { let acc = 0; const d = G.deg[i]; if (d > 0) { for (let k = G.off[i]; k < G.off[i + 1]; k++) acc += G.w[k] * (u[G.nb[k]] - u[i]); nu[i] = u[i] + 0.3 * acc / d; } else nu[i] = u[i]; } [u, nu] = [nu, u]; t += 0.3; }
      umax = 0; for (let i = 0; i < N; i++) if (i !== src && u[i] > umax) umax = u[i]; umax = Math.max(umax, 1e-9);
      let warm = 0;
      for (let i = 0; i < N; i++) { const v = i === src ? 1 : Math.min(1, Math.pow(u[i] / umax, 0.35)); if (v > 0.2) warm++; const c = v > 0.85 ? mix(hot, white, (v - 0.85) / 0.15) : mix(dimRGB, hot, v / 0.85); const n = EN.nodes[i]; n.color = [c[0], c[1], c[2], 1]; n.size = n.baseSize * (0.75 + 0.9 * v); }
      DYNS.info = { src, t, warm }; EN.restyle(); if ((t | 0) % 6 === 0) updateLabels(); updateDynCard(); return true;
    };
  } else if (S.mode === "sync") {
    const th = new Float64Array(N), om = new Float64Array(N); for (let i = 0; i < N; i++) { th[i] = hash(EN.nodes[i].id + "θ") * Math.PI * 2; om[i] = 1.2 + 1.2 * (hash(EN.nodes[i].id + "ω") - 0.5); }
    let frame = 0; DYNS.labelScore = i => G.deg[i];
    dynHook = () => {
      if (DYNS.paused) return false;
      const dt = 0.03 * DYNS.speed;
      for (let s = 0; s < 2; s++) { const nth = new Float64Array(N); for (let i = 0; i < N; i++) { let acc = 0; const d = G.deg[i]; if (d > 0) for (let k = G.off[i]; k < G.off[i + 1]; k++) acc += G.w[k] * Math.sin(th[G.nb[k]] - th[i]); nth[i] = th[i] + dt * (om[i] + (d > 0 ? DYNS.K * acc / d : 0)); } th.set(nth); }
      let re = 0, im = 0, cnt = 0; const famSync = {};
      for (let i = 0; i < N; i++) { const n = EN.nodes[i]; const b = 0.5 + 0.5 * Math.cos(th[i]); const c = mix(dimRGB, famRGB[i], 0.25 + 0.75 * b); n.color = [c[0], c[1], c[2], 1]; n.size = n.baseSize * (0.8 + 0.45 * b); if (G.deg[i] > 0) { re += Math.cos(th[i]); im += Math.sin(th[i]); cnt++; if (n.kind === "g") { const f = famSync[n.sub] ||= [0, 0, 0]; f[0] += Math.cos(th[i]); f[1] += Math.sin(th[i]); f[2]++; } } }
      const r = cnt ? Math.hypot(re, im) / cnt : 0; let bestF = null, bestR = -1; for (const f in famSync) { const v = famSync[f]; const rr = Math.hypot(v[0], v[1]) / v[2]; if (v[2] > 8 && rr > bestR) { bestR = rr; bestF = f; } }
      DYNS.info = { r, bestF, bestR }; EN.restyle(); if (++frame % 10 === 0) updateDynCard(); return true;
    };
  } else if (S.mode === "circuit") {
    let s = DYNS.circuitSource && EN.idx.has(DYNS.circuitSource) ? EN.idx.get(DYNS.circuitSource) : (selI >= 0 ? selI : pickDefaultSource(G));
    // component of s
    const comp = new Int32Array(N).fill(-1); const q = [s]; comp[s] = 0; let ci = 0; const members = [s];
    while (ci < q.length) { const x = q[ci++]; for (let k = G.off[x]; k < G.off[x + 1]; k++) { const y = G.nb[k]; if (comp[y] < 0) { comp[y] = 0; q.push(y); members.push(y); } } }
    let t = DYNS.circuitSink && EN.idx.has(DYNS.circuitSink) ? EN.idx.get(DYNS.circuitSink) : -1;
    if (t < 0 || comp[t] < 0 || t === s) { // farthest strongly connected group: highest degree among the farther half
      const dist = new Int32Array(N).fill(-1); dist[s] = 0; const qq = [s]; let qi = 0; while (qi < qq.length) { const x = qq[qi++]; for (let k = G.off[x]; k < G.off[x + 1]; k++) { const y = G.nb[k]; if (dist[y] < 0) { dist[y] = dist[x] + 1; qq.push(y); } } }
      let best = -1, bs = -1; for (const i of members) if (i !== s && EN.nodes[i].kind === "g") { const sc = G.deg[i] * Math.min(dist[i], 4); if (sc > bs) { bs = sc; best = i; } } t = best;
    }
    if (t < 0) { DYNS.info = { s, t:-1, R:NaN }; updateDynCard(); return; }
    DYNS.circuitSource = EN.nodes[s].id; DYNS.circuitSink = EN.nodes[t].id;
    // solve L v = b on the component with conjugate gradients (grounded mean)
    const idxs = members, M = idxs.length, loc = new Int32Array(N).fill(-1); idxs.forEach((g, k) => loc[g] = k);
    const b = new Float64Array(M); b[loc[s]] = 1; b[loc[t]] = -1;
    const Lx = (x, out) => { for (let a = 0; a < M; a++) { const g = idxs[a]; let acc = G.deg[g] * x[a]; for (let k = G.off[g]; k < G.off[g + 1]; k++) acc -= G.w[k] * x[loc[G.nb[k]]]; out[a] = acc; } };
    const v = new Float64Array(M), r = b.slice(), p = r.slice(), Ap = new Float64Array(M); let rr = r.reduce((a, x) => a + x * x, 0);
    for (let it = 0; it < 600 && rr > 1e-12; it++) { Lx(p, Ap); const pAp = p.reduce((a, x, k) => a + x * Ap[k], 0); if (Math.abs(pAp) < 1e-18) break; const al = rr / pAp; for (let k = 0; k < M; k++) { v[k] += al * p[k]; r[k] -= al * Ap[k]; } const nr = r.reduce((a, x) => a + x * x, 0); const be = nr / rr; rr = nr; for (let k = 0; k < M; k++) p[k] = r[k] + be * p[k]; }
    const R = v[loc[s]] - v[loc[t]];
    const pot = new Float64Array(N).fill(NaN); idxs.forEach((g, k) => pot[g] = v[k]); const vs = pot[s], vt = pot[t];
    const cur = EN.links.map(l => { if (isNaN(pot[l.s]) || isNaN(pot[l.t])) return 0; const k = l.ref.kind; const w = k === "L" ? 1 : k === "P" ? 0.9 : k === "l" ? 0.5 : k === "M" || k === "W" ? 0.6 : isHubKind(k) ? 0.15 : 0.5; return w * (pot[l.s] - pot[l.t]); });
    const cmax = Math.max(1e-9, ...cur.map(Math.abs));
    const warm = rgb(TH.warm), cold = rgb(TH.cold), mid = rgb(TH.dim);
    EN.nodes.forEach((n, i) => { let c; if (isNaN(pot[i])) c = mid; else { const z = (pot[i] - (vs + vt) / 2) / ((vs - vt) / 2 || 1); c = z > 0 ? mix(mid, warm, Math.min(1, z)) : mix(mid, cold, Math.min(1, -z)); } if (i === s || i === t) c = rgb(TH.hi); n.color = [c[0], c[1], c[2], 1]; n.size = n.baseSize * (i === s || i === t ? 1.6 : 1); });
    EN.links.forEach((l, k) => { const a = Math.abs(cur[k]) / cmax; l.color = a > 0.004 ? [...mix(rgb(TH.dim), rgb(TH.hot), Math.min(1, Math.sqrt(a))), 0.25 + 0.6 * Math.sqrt(a)] : [0, 0, 0, 0]; });
    EN.restyle();
    const order = cur.map((c, k) => [Math.abs(c), k]).sort((a, b) => b[0] - a[0]).filter(x => x[0] / cmax > 0.02).slice(0, 120);
    EN.setHighlight(order.slice(0, 80).map(([a, k]) => ({ s: EN.links[k].s, t: EN.links[k].t, color: mix(rgb(TH.dim), rgb(TH.hot), Math.min(1, 0.35 + Math.sqrt(a / cmax))) })));
    const segs = order.map(([a, k]) => { const l = EN.links[k]; return cur[k] > 0 ? [l.s, l.t, a / cmax] : [l.t, l.s, a / cmax]; });
    const P = EN.setParticles(Math.min(700, segs.length * 4), 6); const t0 = performance.now(); const hotc = rgb(TH.hot);
    DYNS.info = { s, t, R, top: order.slice(0, 6).map(([a, k]) => [EN.links[k], a / cmax]), comp: M };
    DYNS.labelScore = i => isNaN(pot[i]) ? 0 : Math.abs(pot[i] - (vs + vt) / 2) / Math.abs(vs - vt || 1) + (i === s || i === t ? 10 : 0);
    dynHook = now => { if (DYNS.paused) return false; const pos = EN.pos, tt = (now - t0) / 1000; let q2 = 0; for (let si = 0; si < segs.length; si++) { const [a, b2, mag] = segs[si]; for (let j = 0; j < 4 && q2 < P.size.length; j++) { const f = (tt * (0.15 + 0.6 * mag) * DYNS.speed + j / 4 + si * 0.113) % 1; P.pos[q2*3] = pos[a*3] + (pos[b2*3] - pos[a*3]) * f; P.pos[q2*3+1] = pos[a*3+1] + (pos[b2*3+1] - pos[a*3+1]) * f; P.pos[q2*3+2] = pos[a*3+2] + (pos[b2*3+2] - pos[a*3+2]) * f; P.col[q2*4] = hotc[0]; P.col[q2*4+1] = hotc[1]; P.col[q2*4+2] = hotc[2]; P.col[q2*4+3] = (0.35 + 0.65 * mag) * Math.sin(Math.PI * f); q2++; } } P.commit(); return true; };
    updateDynCard();
  } else if (S.mode === "walk") {
    // PageRank stationary distribution (power iteration, teleport 0.15)
    let pr = new Float64Array(N).fill(1 / N), nx2 = new Float64Array(N);
    for (let it = 0; it < 60; it++) { nx2.fill(0.15 / N); let dangling = 0; for (let i = 0; i < N; i++) { const d = G.deg[i]; if (d === 0) { dangling += pr[i]; continue; } for (let k = G.off[i]; k < G.off[i + 1]; k++) nx2[G.nb[k]] += 0.85 * pr[i] * G.w[k] / d; } for (let i = 0; i < N; i++) nx2[i] += 0.85 * dangling / N; [pr, nx2] = [nx2, pr]; }
    const pmax = Math.max(...pr);
    EN.nodes.forEach((n, i) => { const v = Math.sqrt(pr[i] / pmax); const c = mix(rgb(TH.dim), famRGB[i], 0.3 + 0.7 * v); n.color = [c[0], c[1], c[2], 1]; n.size = n.baseSize * (0.6 + 1.6 * v); });
    EN.restyle();
    const top = [...pr.keys()].filter(i => EN.nodes[i].kind === "g").sort((a, b) => pr[b] - pr[a]).slice(0, 10); const tot = [...pr.keys()].filter(i => EN.nodes[i].kind === "g").reduce((a, i) => a + pr[i], 0);
    DYNS.info = { top: top.map(i => [i, pr[i] / tot]) }; DYNS.labelScore = i => pr[i] / pmax;
    const cdf = new Float64Array(N); let acc = 0; for (let i = 0; i < N; i++) { acc += pr[i]; cdf[i] = acc; }
    const sample = () => { const r = Math.random() * acc; let lo = 0, hi = N - 1; while (lo < hi) { const m2 = (lo + hi) >> 1; if (cdf[m2] < r) lo = m2 + 1; else hi = m2; } return lo; };
    const next = i => { if (Math.random() < 0.15 || G.deg[i] === 0) return sample(); let r = Math.random() * G.deg[i]; for (let k = G.off[i]; k < G.off[i + 1]; k++) { r -= G.w[k]; if (r <= 0) return G.nb[k]; } return G.nb[G.off[i + 1] - 1]; };
    const W = 700, P = EN.setParticles(W, 6.5), wk = []; for (let j = 0; j < W; j++) { const a = sample(); wk.push({ a, b: next(a), f: Math.random() }); }
    const col = rgb(TH.hot); let last = performance.now();
    dynHook = now => { if (DYNS.paused) { last = now; return false; } const dt = Math.min(0.05, (now - last) / 1000) * DYNS.speed; last = now; const pos = EN.pos;
      for (let j = 0; j < W; j++) { const w2 = wk[j]; w2.f += dt * 1.3; if (w2.f >= 1) { w2.a = w2.b; w2.b = next(w2.a); w2.f = 0; } const tele = !EN.links.length ? false : false; const a = w2.a, b2 = w2.b, f = w2.f; P.pos[j*3] = pos[a*3] + (pos[b2*3] - pos[a*3]) * f; P.pos[j*3+1] = pos[a*3+1] + (pos[b2*3+1] - pos[a*3+1]) * f; P.pos[j*3+2] = pos[a*3+2] + (pos[b2*3+2] - pos[a*3+2]) * f; P.col[j*4] = col[0]; P.col[j*4+1] = col[1]; P.col[j*4+2] = col[2]; P.col[j*4+3] = 0.85; }
      P.commit(); return true; };
    updateDynCard();
  }
  if (dynHook) EN.frameHooks.push(dynHook);
  updateLabels();
}
function updateDynCard(){ const box = $("#dyninfo"); if (!box) return; const I = DYNS.info; box.replaceChildren();
  const lnk = i => { const n = EN.nodes[i]; return n ? el("button", { class:"inl", onclick: () => select(n.id, true, true), text: n.label }) : "—"; };
  if (S.mode === "heat") box.append(el("div", null, "Source: ", lnk(I.src)), el("div", { class:"muted", text: "t = " + (I.t || 0).toFixed(0) + " · " + (I.warm || 0) + " nodes above 20% of peak heat" }));
  if (S.mode === "sync") box.append(el("div", { text: "Order parameter r = " + (I.r || 0).toFixed(3) + (I.r > 0.6 ? " (largely synchronized)" : I.r > 0.3 ? " (partial sync)" : " (incoherent)") }), I.bestF ? el("div", { class:"muted", text: "Most synchronized family: " + (D.fam.find(f => f[0] === I.bestF) || [,""])[1] + " (r = " + I.bestR.toFixed(2) + ")" }) : null);
  if (S.mode === "circuit") { if (I.t < 0) { box.append(el("div", { class:"muted", text:"No sink reachable from this source in view." })); return; }
    box.append(el("div", null, "Source ", lnk(I.s), " → sink ", lnk(I.t)), el("div", { text: "Effective resistance R = " + I.R.toFixed(3) + " (component of " + I.comp + " nodes)" }), el("div", { class:"muted", text:"Highest-current links (the bottlenecks of influence):" }));
    const ul = el("ul", { class:"mini" }); for (const [l, a] of I.top || []) ul.append(el("li", null, el("button", { class:"inl", onclick: () => openLink(l.ref), text: NODE[l.ref.s].label + " — " + NODE[l.ref.t].label }), " · " + Math.round(a * 100) + "%")); box.append(ul); }
  if (S.mode === "walk") { box.append(el("div", { class:"muted", text:"Stationary distribution: share of walkers' time" })); const ul = el("ul", { class:"mini" }); for (const [i, p] of I.top || []) ul.append(el("li", null, lnk(i), " · " + (p * 100).toFixed(1) + "%")); box.append(ul); }
}

// ---------------- mode card ----------------
function buildModes(){
  const box = $("#modes"); box.replaceChildren(); let lastG = null;
  for (const m of MODES) { if (m.group !== lastG) { box.append(el("div", { class:"mgroup", text: m.group === "Layouts" ? "Layouts" : "Dynamics on the network" })); lastG = m.group; }
    box.append(el("button", { class:"mode", "data-mode": m.id, "aria-pressed": String(m.id === S.mode), onclick: () => { setMode(m.id); if (innerWidth < 900) $("#filters").classList.remove("open"); } }, el("span", { class:"gl", text: m.gl }), el("span", { class:"t", text: m.t }), el("span", { class:"d", text: m.d }))); }
  const ab = $("#aboutModes"); ab.replaceChildren(); for (const m of MODES) ab.append(el("li", null, el("b", { text: m.t + ": " }), m.d));
}
let cardHidden = false;
function renderModeCard(){
  const m = MODES.find(x => x.id === S.mode), c = $("#modecard"); c.replaceChildren();
  if (cardHidden) { c.hidden = true; return; } c.hidden = false;
  c.append(el("button", { class:"icon x", "aria-label":"Hide this card", title:"Hide", onclick: () => { cardHidden = true; renderModeCard(); } }, "×"));
  c.append(el("div", { class:"e", text: "Model " + (MODES.indexOf(m) + 1) + " of " + MODES.length }), el("h4", { text: m.t }));
  if (innerWidth <= 900 || DYN.has(m.id) || m.id === "cones" || m.id === "sphere") c.append(el("p", { text: m.d }));
  const ctl = el("div", { class:"ctl" });
  if (PHYS.has(m.id)) {
    ctl.append(el("button", { class:"btn", onclick: () => startPhysics(0.8), text:"Reheat" }));
    const r = el("input", { type:"range", min:"8", max:"120", value: String(S.charge), "aria-label":"Charge (repulsion)" });
    r.addEventListener("input", () => { S.charge = +r.value; startPhysics(0.5); });
    ctl.append(el("div", { class:"range" }, el("span", { text:"Charge" }), r));
  }
  if (m.id === "orbits") ctl.append(el("button", { class:"btn", onclick: ev => { orbitPaused = !orbitPaused; ev.target.textContent = orbitPaused ? "Resume orbits" : "Pause orbits"; }, text: orbitPaused ? "Resume orbits" : "Pause orbits" }));
  if (m.id === "hyper") ctl.append(el("span", { class:"muted", style:"font-size:12px", text: S.sel ? "Lens centered on " + NODE[S.sel].label : "Lens centered on the whole network. Click a node to re-center." }));
  if (m.id === "cones") { if (!S.sel) ctl.append(el("span", { class:"muted", style:"font-size:12px", text:"Select a group to draw its light cones." })); else if (CONE.past) { const first = [...CONE.past].sort((a, b) => (NODE[a].yr ?? 1e9) - (NODE[b].yr ?? 1e9))[0]; ctl.append(el("span", { style:"font-size:12px", text: NODE[S.sel].label + ": causal past " + CONE.past.size + " groups" + (first ? " (earliest " + NODE[first].label + ")" : "") + ", causal future " + CONE.future.size + "." })); } }
  if (DYN.has(m.id)) {
    ctl.append(el("button", { class:"btn", onclick: () => startDynamics(), text: m.id === "circuit" ? "Recompute" : "Restart" }));
    ctl.append(el("button", { class:"btn", onclick: ev => { DYNS.paused = !DYNS.paused; ev.target.textContent = DYNS.paused ? "Resume" : "Pause"; }, text: DYNS.paused ? "Resume" : "Pause" }));
    const sp = el("input", { type:"range", min:"0.2", max:"3", step:"0.1", value:String(DYNS.speed), "aria-label":"Speed" }); sp.addEventListener("input", () => DYNS.speed = +sp.value); ctl.append(el("div", { class:"range" }, el("span", { text:"Speed" }), sp));
    if (m.id === "sync") { const kr = el("input", { type:"range", min:"0", max:"4", step:"0.1", value:String(DYNS.K), "aria-label":"Coupling K" }); kr.addEventListener("input", () => DYNS.K = +kr.value); ctl.append(el("div", { class:"range" }, el("span", { text:"Coupling K" }), kr)); }
    if (m.id === "circuit") ctl.append(el("button", { class:"btn", onclick: () => { const a = DYNS.circuitSource; DYNS.circuitSource = DYNS.circuitSink; DYNS.circuitSink = a; startDynamics(); }, text:"Swap source and sink" }));
  }
  if (ctl.childNodes.length) c.append(ctl);
  if (DYN.has(m.id)) c.append(el("div", { id:"dyninfo", class:"dyninfo" }));
}

// ---------------- filters ----------------
function chip(label, count, pressed, onclick, extra){ return el("button", { class:"chip" + (extra ? " " + extra : ""), "aria-pressed": String(pressed), onclick }, ...label, count !== null ? el("span", { class:"c", text: count.toLocaleString() }) : null); }
function buildFilters(){
  const famCount = {}, eraCount = {}, stCount = {}, tyCount = {}, evCount = {}, hubCount = {};
  for (const n of NODES) { if (n.kind !== "g") { if (n.kind === "h") hubCount[n.sub] = (hubCount[n.sub]||0)+1; continue; } famCount[n.sub] = (famCount[n.sub]||0)+1; eraCount[n.era] = (eraCount[n.era]||0)+1; stCount[n.st] = (stCount[n.st]||0)+1; }
  for (const c of CONS) { tyCount[c.type] = (tyCount[c.type]||0)+1; evCount[c.ev] = (evCount[c.ev]||0)+1; }
  const ff = $("#fFam"); ff.replaceChildren();
  for (const [f, name] of D.fam) ff.append(chip([el("span", { class:"dot", style:"background:" + famColor(f) }), el("span", { class:"nm", text: name })], famCount[f]||0, S.fams.has(f), ev => toggleSet(S.fams, f, ev), "fam"));
  const fe = $("#fEra"); fe.replaceChildren(); for (const [k, name, span] of ERAS) { const b = chip([name], eraCount[k]||0, S.eras.has(k), ev => toggleSet(S.eras, k, ev)); if (span) b.title = span; fe.append(b); }
  const fs = $("#fSt"); fs.replaceChildren(); for (const k of ["A","D","R","U"]) fs.append(chip([ST_LABEL[k]], stCount[k]||0, S.st.has(k), ev => toggleSet(S.st, k, ev)));
  const ft = $("#fType"); ft.replaceChildren(); for (const k of TYPE_ORDER) if (tyCount[k] || k !== "SOC") ft.append(chip([TYPE_LABEL[k]], tyCount[k]||0, S.types.has(k), ev => toggleSet(S.types, k, ev)));
  const fv = $("#fEv"); fv.replaceChildren(); for (const k of ["D","R","A"]) fv.append(chip([EV_LABEL[k]], evCount[k]||0, S.ev.has(k), ev => toggleSet(S.ev, k, ev)));
  const fh = $("#fHub"); fh.replaceChildren(); for (const k of ["state","theme","agency"]) fh.append(chip([HUBK[k]], hubCount[k]||0, S.hubK.has(k), ev => toggleSet(S.hubK, k, ev)));
  $("#cLin").textContent = DET.lin.filter(l => !l[4]).length; $("#cAuto").textContent = DET.lin.filter(l => l[4]).length;
  $("#cPeople").textContent = PEOPLE.length + " people"; $("#cXref").textContent = XREF.length;
  $("#cHub").textContent = Object.values(hubCount).reduce((a,b)=>a+b,0); $("#cEv").textContent = Object.keys(DET.ents).length;
  let bay = 0, mc = 0, pp = 0; for (const n of NODES) if (n.kind === "g") { if (n.flags & 2) bay++; if (n.flags & 1) mc++; if (byGroupPeople[n.id]) pp++; }
  $("#cBay").textContent = bay; $("#cMc").textContent = mc; $("#cIntel").textContent = intelGroups.size; $("#cPp").textContent = pp;
}
function toggleSet(set, k, ev){ if (ev && (ev.altKey || ev.shiftKey)) { set.clear(); set.add(k); } else if (set.has(k)) set.delete(k); else set.add(k); buildFilters(); recompute(); }
function setAll(which, on){ const map = { fam:[S.fams, D.fam.map(f=>f[0])], era:[S.eras, ERAS.map(e=>e[0])], type:[S.types, TYPE_ORDER] }[which]; map[0].clear(); if (on) map[1].forEach(v => map[0].add(v)); buildFilters(); recompute(); }
function updateCounts(){
  const tot = NODES.filter(n => n.kind === "g").length; let shown = 0; for (const id of vis.g) if (S.mode !== "descent" || NODE[id].depth >= 0) shown++;
  const links = EN ? EN.links.length : 0;
  $("#count").replaceChildren(el("b", { text: shown.toLocaleString() }), " of " + tot.toLocaleString() + " belief systems", el("br"), vis.h.size + " hubs · " + vis.e.size + " data points · " + links.toLocaleString() + " links in view");
  $("#aboutStats").textContent = tot.toLocaleString() + " belief systems and organizations, " + DET.lin.length + " lineage links, " + PEOPLE.length + " people who connect groups, " + XREF.length + " cross-references, and " + CONS.length + " sourced connections to " + Object.keys(DET.ents).length + " events and " + Object.keys(DET.hubs).length + " context hubs, from the Middle Paleolithic to 2026.";
}

// ---------------- tooltips ----------------
const tip = $("#tip");
function describe(n){ if (n.kind === "g") { const d = DET.groups[n.id]; return [d.catLabel, fmtYear(n.yr), ST_LABEL[n.st]].filter(Boolean).join(" · "); } if (n.kind === "h") return HUBK[n.sub] + " · " + (byHubCons[n.id]||[]).length + " sourced links"; const e = DET.ents[n.id]; return "Data point · " + TYPE_LABEL[e[1]] + (e[2] !== null ? " · " + fmtYear(e[2]) : ""); }
function showTip(n){
  const parts = [el("div", { class:"t", text: n.label }), el("div", { class:"m", text: describe(n) })];
  if (n.kind === "g") { const d = DET.groups[n.id]; if (d.beliefs) parts.push(el("div", { class:"x", text: d.beliefs.length > 150 ? d.beliefs.slice(0, 147) + "…" : d.beliefs })); const pp = byGroupPeople[n.id]; if (pp) parts.push(el("div", { class:"x", text: "People: " + pp.slice(0, 4).map(i => PEOPLE[i][0]).join(", ") + (pp.length > 4 ? " +" + (pp.length - 4) : "") })); }
  const deg = (ADJ[n.id] || []).filter(l => linkAllowed(l)).length; parts.push(el("div", { class:"h", text: deg + " links in view · click for details" }));
  tip.replaceChildren(...parts); tip.style.display = "block"; if (lastMouse) moveTip(lastMouse);
}
function linkInfo(l){
  const s = l.s, t = l.t, k = l.kind;
  if (k === "L" || k === "l") { const rec = (LINP[s] || []).find(x => x[1] === t) || (LINP[t] || []).find(x => x[1] === s); const child = rec ? rec[0] : s, parent = rec ? rec[1] : t; return { head: NODE[child].label + "  ←  " + NODE[parent].label, meta: (rec ? rec[2] : "Lineage") + (rec && rec[3] ? " · " + rec[3] : "") + (k === "l" ? " · tradition match" : ""), body: null }; }
  if (k === "P") { const p = PEOPLE[l.ci]; if (!p) return { head:"Person", meta:"", body:null }; const ra = p[3].find(r => r[0] === s), rb = p[3].find(r => r[0] === t);
    return { head: p[0] + (p[1] ? " (" + p[1] + ")" : ""), meta: "Person linking " + NODE[s].label + " and " + NODE[t].label, body: [ra ? NODE[s].label + ": " + ra[1] + (ra[2] ? " (" + ra[2] + ")" : "") : "", rb ? NODE[t].label + ": " + rb[1] + (rb[2] ? " (" + rb[2] + ")" : "") : "", p[2]].filter(Boolean).join(" · ") }; }
  if (k === "M" || k === "W") { const x = XREF[l.ci]; return { head: NODE[s].label + "  ↔  " + NODE[t].label, meta: LK[k].label, body: x ? x[3] : null }; }
  if (k === "R" || k === "T") return { head: NODE[s].label + "  →  " + NODE[t].label, meta: LK[k].label, body: null };
  if (k === "H") return { head: NODE[s].label + "  →  " + NODE[t].label, meta: "Data point tagged with this " + (NODE[t].sub === "agency" ? "agency" : NODE[t].sub === "state" ? "state / region" : "theme"), body:null };
  if (k[0] === "X") { const cs = (byGroupCons[s] || []).filter(c => c.hubs.includes(t)); return { head: NODE[s].label + "  →  " + NODE[t].label, meta: cs.length + " sourced link" + (cs.length > 1 ? "s" : ""), body: cs[0] ? DET.ents[cs[0].e][0] + ": " + (cs[0].ctx || cs[0].desc) : null }; }
  const c = CONS[l.ci]; return { head: NODE[c.g].label + "  →  " + DET.ents[c.e][0], meta: [TYPE_LABEL[c.type], c.year, EV_LABEL[c.ev]].filter(Boolean).join(" · "), body: c.desc + (c.ctx ? " " + c.ctx : "") };
}
function showLinkTip(l){ const { head, meta, body } = linkInfo(l); const parts = [el("div", { class:"t", text: head }), el("div", { class:"m", text: meta })]; if (body) parts.push(el("div", { class:"x", text: body.length > 260 ? body.slice(0, 257) + "…" : body })); parts.push(el("div", { class:"h", text:"click to open" })); tip.replaceChildren(...parts); tip.style.display = "block"; if (lastMouse) moveTip(lastMouse); }
function openLink(l){ const k = l.kind; if (k === "L" || k === "l" || k === "P" || k === "M" || k === "W") select(l.s, true, true); else if (NODE[l.t].kind === "e" || NODE[l.t].kind === "h") select(l.t, true, true); else select(l.s, true, true); }
function hideTip(){ tip.style.display = "none"; }
function moveTip(e){ if (tip.style.display !== "block") return; const r = $("#stage").getBoundingClientRect(); let x = e.clientX - r.left + 16, y = e.clientY - r.top + 16; const w = tip.offsetWidth, h = tip.offsetHeight; if (x + w > r.width - 8) x = e.clientX - r.left - w - 16; if (y + h > r.height - 8) y = e.clientY - r.top - h - 16; tip.style.left = Math.max(8, x) + "px"; tip.style.top = Math.max(8, y) + "px"; }

// ---------------- selection & panel ----------------
function select(id, pushHist, fly){
  if (!NODE[id]) return;
  if (pushHist && S.sel && S.sel !== id) S.hist.push(S.sel);
  S.sel = id; renderPanel(id);
  if (!nodeAllowed(id)) forceVisible(id);
  if (S.isolate) recompute();
  pinSel(id);
  refreshStyles(true);
  try { history.replaceState(null, "", "#" + encodeURIComponent(id)); } catch(e) {}
  if (S.mode === "hyper") { setMode("hyper", true); setTimeout(() => flyTo(id), 950); }
  else if (S.mode === "cones") { drawCones(); if (fly) flyTo(id); }
  else if (fly) flyTo(id);
  if (S.mode === "hyper") renderModeCard();
}
function flyTo(id){
  if (S.view !== "graph") setView("graph");
  const n = NODE[id]; if (!EN || !EN.idx.has(id)) return;
  if (S.mode === "sphere") { const d = Math.hypot(n.x, n.y, n.z) || 1; EN.tweenCamera({ x: -n.x / d, y: -n.y / d, z: -n.z / d }, { x:0, y:0, z:0 }, 900); return; }
  const panelOpen = $("#panel").classList.contains("open") && innerWidth > 900;
  const dist = 210 + n.baseSize * 6;
  const c3 = EN.camera, dir = c3.position.clone().sub(EN.controls.target).normalize();
  const cam = { x: n.x + dir.x * dist, y: n.y + dir.y * dist, z: n.z + dir.z * dist };
  if (S.mode === "flat") { cam.x = n.x; cam.y = n.y; cam.z = 260; }
  const look = { x: n.x, y: n.y, z: n.z };
  if (panelOpen) { const fwd = new THREE.Vector3(look.x - cam.x, look.y - cam.y, look.z - cam.z).normalize(); const right = fwd.clone().cross(c3.up).normalize();
    const st = $("#stage").getBoundingClientRect(), pw = $("#panel").getBoundingClientRect().width; const perPx = 2 * dist * Math.tan(c3.fov * Math.PI / 360) / Math.max(1, st.height); const shift = (pw / 2) * perPx;
    look.x += right.x * shift; look.y += right.y * shift; look.z += right.z * shift; cam.x += right.x * shift; cam.y += right.y * shift; cam.z += right.z * shift; }
  EN.tweenCamera(cam, look, 1100);
}
function forceVisible(id){
  const n = NODE[id];
  if (n.kind === "g") { S.fams.add(n.sub); S.eras.add(n.era); S.st.add(n.st); if (S.mode === "descent" && n.depth < 0) setMode("nbody"); }
  else if (n.kind === "h") { S.hubs = true; $("#lHub").checked = true; S.hubK.add(n.sub); if (S.mode === "descent") setMode("nbody"); }
  else { S.events = true; $("#lEv").checked = true; if (S.mode === "descent") setMode("nbody"); }
  buildFilters(); recompute();
}
function closePanel(){ $("#panel").classList.remove("open"); try { history.replaceState(null, "", location.pathname + location.search); } catch(e) {} }
function ext(href, text, cls){ const u = safeUrl(href); return u ? el("a", { href: u, target:"_blank", rel:"noopener noreferrer", class: cls || null, text: text + " ↗" }) : null; }
function lookupLinks(name){
  const term = name.replace(/\s*\(.*?\)/g, "").trim(); const q = encodeURIComponent(term);
  return [ ext("https://wikispooks.com/w/index.php?search=" + q, "Wikispooks", "sub"), ext("https://www.cia.gov/readingroom/search/site/" + q, "CIA FOIA", "sub"), ext("https://vault.fbi.gov/search?SearchableText=" + q, "FBI Vault", "sub"), ext("https://nsarchive.gwu.edu/search?search_api_fulltext=" + q, "NSA Archive (GWU)", "sub"), ext("https://www.google.com/search?tbm=nws&q=" + q, "News", "sub"), ext("https://scholar.google.com/scholar?q=" + q, "Scholar", "sub") ];
}
function nodeBtn(id, sub){
  const n = NODE[id]; if (!n) return null;
  const dot = n.kind === "g" ? el("span", { class:"dot", style:"background:" + famColor(n.sub) }) : el("span", { class:"dot", style:"border:1.5px solid " + TH.ink + ";background:none" });
  return el("button", { class:"lnk", onclick: () => select(id, true, true), onmouseenter: () => { S.hover = id; refreshStyles(false); }, onmouseleave: () => { S.hover = null; refreshStyles(false); } }, dot, el("span", { class:"nm", text: n.label }), el("span", { class:"k", text: sub || "" }));
}
function domainOf(u){ try { return new URL(u).hostname.replace(/^www\./, ""); } catch(e) { return ""; } }
function refList(c){
  const box = el("div", { class:"refs" }); const seen = new Set();
  for (const r of c.refs || []) { const u = safeUrl(r[1]); if (!u || seen.has(u)) continue; seen.add(u); box.append(el("a", { href:u, target:"_blank", rel:"noopener noreferrer", class:"ref" }, el("span", { class:"rk", text: REFK[r[2]] || REFK.other }), el("span", { class:"rt", text: r[0] || domainOf(u) }), el("span", { class:"rd", text: domainOf(u) + " ↗" }))); }
  const u = safeUrl(c.src); if (u && !seen.has(u)) box.append(el("a", { href:u, target:"_blank", rel:"noopener noreferrer", class:"ref" }, el("span", { class:"rk", text: /wikipedia\.org/.test(u) ? "Encyclopedia" : "Source" }), el("span", { class:"rt", text: /wikipedia\.org/.test(u) ? "Wikipedia overview" : domainOf(u) }), el("span", { class:"rd", text: domainOf(u) + " ↗" })));
  return box;
}
function connCard(c, showGroup){
  const ent = DET.ents[c.e];
  const head = showGroup ? el("button", { class:"ent", onclick: () => select(c.g, true, true), text: NODE[c.g].label }) : el("button", { class:"ent", onclick: () => select(c.e, true, true), text: ent[0] });
  const meta = [c.year, c.region, c.rel].filter(Boolean).join(" · ");
  const card = el("div", { class:"conn" }, head, el("div", { class:"meta", text: (showGroup ? ent[0] + " · " : "") + meta }), el("p", { text: c.desc }));
  if (c.ctx) card.append(el("p", { class:"ctx" }, el("b", { text:"Why it matters. " }), c.ctx));
  const others = (byEntCons[c.e] || []).filter(x => x.g !== c.g); if (others.length && !showGroup) { const o = el("div", { class:"also" }, "Also tied to this: "); [...new Set(others.map(x => x.g))].slice(0, 6).forEach((g, i) => { if (i) o.append(", "); o.append(el("button", { class:"inl", onclick: () => select(g, true, true), text: NODE[g].label })); }); card.append(o); }
  card.append(refList(c));
  const foot = el("div", { class:"foot" }, el("span", { class:"ev " + c.ev, text: EV_LABEL[c.ev] }));
  for (const h of c.hubs) if (DET.hubs[h]) foot.append(el("button", { class:"hubtag", onclick: () => select(h, true, true), text: DET.hubs[h][0] }));
  card.append(foot); return card;
}
function personCard(pi, here){
  const p = PEOPLE[pi]; const me = p[3].find(r => r[0] === here);
  const card = el("div", { class:"conn person" }, el("div", { class:"ent", text: p[0] + (p[1] ? " · " + p[1] : "") }));
  if (me) card.append(el("div", { class:"meta", text: "Here: " + me[1] + (me[2] ? " (" + me[2] + ")" : "") }));
  if (p[2]) card.append(el("p", { class:"ctx", text: p[2] }));
  const path = el("div", { class:"path" }); p[3].forEach((r, i) => { if (i) path.append(el("span", { class:"arr", text:"→" })); path.append(r[0] === here ? el("span", { class:"here", text: NODE[r[0]].label }) : el("button", { class:"inl", title: r[1] + (r[2] ? " (" + r[2] + ")" : ""), onclick: () => select(r[0], true, true), text: NODE[r[0]].label })); });
  card.append(path); if (p[4]) card.append(el("div", { class:"muted", style:"font-size:11px;margin-top:6px", text:"Matched automatically from founder fields." }));
  return card;
}
function renderPanel(id){
  const n = NODE[id], pb = $("#pbody"); pb.replaceChildren(); $("#panel").classList.add("open"); $("#back").disabled = !S.hist.length; $("#panel").scrollTop = 0;
  if (n.kind === "g") {
    const d = DET.groups[id]; const famName = (D.fam.find(f => f[0] === d.fam) || [,""])[1];
    pb.append(el("div", { class:"eyebrow" }, el("span", { class:"dot", style:"background:" + famColor(d.fam) }), famName), el("h2", { text: d.name }));
    const tags = el("div", { class:"tags" }, el("span", { class:"tag solid", text: d.status }), el("span", { class:"tag", text: d.catLabel }), el("span", { class:"tag", text: d.era }));
    if (d.machine) tags.append(el("span", { class:"tag solid", text:"Machine cult" })); else if ((d.bay||"").startsWith("Yes")) tags.append(el("span", { class:"tag", text:"Bay Area tie" }));
    pb.append(tags);
    const links = el("div", { class:"links" });
    if (d.site) links.append(ext(d.site, "Official site")); else if (d.hate_unlinked) links.append(el("span", { text:"Site not linked (hate group)" }));
    links.append(ext(d.ref, (d.ref || "").includes("wikipedia.org") ? "Wikipedia" : "Reference")); lookupLinks(d.name).forEach(a => a && links.append(a)); pb.append(links);
    const dl = el("dl"); const row = (k, v) => { if (v) dl.append(el("dt", { text: k }), el("dd", { text: v })); };
    row("Tradition", d.trad); row("Founded", d.founded); row("Ended", d.ended); row("Founder / leader", d.founder); row("Origin", d.origin); row("Base / HQ", d.base); row("Size", d.size); row("Beliefs & practices", d.beliefs); row("Events & controversies", d.events); row("Bay Area", d.bay); pb.append(dl);
    if ((d.srcs || []).length) pb.append(el("div", { class:"blk" }, el("h4", null, "Key sources", el("span", { class:"n", text: d.srcs.length })), el("p", { class:"muted", style:"font-size:12px;margin:0 0 6px", text:"The references the encyclopedia's summary of this group cites, traced back to their originals." }), refList({ refs: d.srcs, src: null })));
    const cs = byGroupCons[id] || [], pp = byGroupPeople[id] || [], xs = byGroupXref[id] || [], parents = LINP[id] || [], kids = LINC[id] || [];
    const sum = el("div", { class:"summary" }, el("span", null, el("b", { text: cs.length }), " sourced connections"), el("span", null, el("b", { text: parents.length + kids.length }), " lineage"), el("span", null, el("b", { text: pp.length }), " people"), el("span", null, el("b", { text: xs.length }), " cross-refs"));
    pb.append(sum);
    const b2 = el("div", { class:"blk" }, el("h4", null, "Connections to states, wars, laws, money and culture", el("span", { class:"n", text: cs.length })));
    if (!cs.length) b2.append(el("p", { class:"muted", text:"No sourced connections yet. The lookup links above search government archives, news and scholarship for this group." }));
    for (const t of TYPE_ORDER) { const sub = cs.filter(c => c.type === t); if (!sub.length) continue; const g = el("div", { class:"tgrp" }, el("div", { class:"tl", text: TYPE_LABEL[t] + " · " + sub.length })); sub.forEach(c => g.append(connCard(c, false))); b2.append(g); }
    pb.append(b2);
    if (pp.length) { const b = el("div", { class:"blk" }, el("h4", null, "People who connect it to other groups", el("span", { class:"n", text: pp.length }))); pp.forEach(pi => b.append(personCard(pi, id))); pb.append(b); }
    if (parents.length || kids.length) {
      const b = el("div", { class:"blk" }, el("h4", null, "Lineage", el("span", { class:"n", text: parents.length + kids.length })));
      if (parents.length) { b.append(el("div", { class:"tgrp" }, el("div", { class:"tl", text:"Derives from" }))); parents.forEach(l => b.append(nodeBtn(l[1], l[2] + (l[3] ? " · " + l[3] : "")))); }
      if (kids.length) { b.append(el("div", { class:"tgrp" }, el("div", { class:"tl", text:"Offshoots & successors" }))); kids.slice().sort((a,b)=>NODE[a[0]].label.localeCompare(NODE[b[0]].label)).forEach(l => b.append(nodeBtn(l[0], l[2] + (l[3] ? " · " + l[3] : "")))); }
      pb.append(b);
    }
    if (xs.length) { const b = el("div", { class:"blk" }, el("h4", null, "Cross-references", el("span", { class:"n", text: xs.length }))); xs.forEach(xi => { const x = XREF[xi]; const other = x[0] === id ? x[1] : x[0]; const card = el("div", { class:"conn" }, el("button", { class:"ent", onclick: () => select(other, true, true), text: NODE[other].label }), el("div", { class:"meta", text: (x[2] === "M" ? (x[0] === id ? "Named in this group's record" : "Names this group in its record") : "Encyclopedia cross-reference") })); if (x[3]) card.append(el("p", { class:"ctx", text: x[2] === "M" ? "“" + x[3] + "”" : x[3] })); if ((x[4] || []).length) card.append(refList({ refs: x[4], src: null })); b.append(card); }); pb.append(b); }
  } else if (n.kind === "h") {
    const cs = byHubCons[id] || []; const groups = [...new Set(cs.map(c => c.g))]; const members = (ADJ[id] || []).filter(l => l.kind === "R" || l.kind === "T").map(l => l.s);
    pb.append(el("div", { class:"eyebrow", text: HUBK[n.sub] }), el("h2", { text: n.label }), el("div", { class:"tags" }, el("span", { class:"tag solid", text: groups.length + " groups with sourced links" }), el("span", { class:"tag", text: cs.length + " sourced links" }), members.length ? el("span", { class:"tag", text: members.length + " more by origin or theme" }) : null));
    const links = el("div", { class:"links" }); lookupLinks(n.label).forEach(a => a && links.append(a)); pb.append(links);
    const byT = {}; cs.forEach(c => byT[c.type] = (byT[c.type] || 0) + 1);
    if (cs.length) { const bars = el("div", { class:"bars" }); const mx = Math.max(...Object.values(byT)); for (const t of TYPE_ORDER) if (byT[t]) bars.append(el("div", { class:"bar" }, el("span", { class:"bl", text: TYPE_LABEL[t] }), el("span", { class:"bt" }, el("span", { class:"bf", style:"width:" + (byT[t] / mx * 100) + "%" })), el("span", { class:"bn", text: byT[t] }))); pb.append(el("div", { class:"blk" }, el("h4", null, "What kind of ties"), bars)); }
    const byG = {}; cs.forEach(c => (byG[c.g] ||= []).push(c));
    const b = el("div", { class:"blk" }, el("h4", null, "Linked belief systems", el("span", { class:"n", text: groups.length })));
    groups.sort((a, b) => (byG[b].length - byG[a].length) || NODE[a].label.localeCompare(NODE[b].label)).forEach(g => b.append(nodeBtn(g, byG[g].length + " link" + (byG[g].length > 1 ? "s" : ""))));
    pb.append(b);
    if (members.length) { const b3 = el("div", { class:"blk" }, el("h4", null, n.sub === "state" ? "Founded or based here" : "Profiles that mention this theme", el("span", { class:"n", text: members.length }))); members.slice().sort((a, b) => NODE[a].label.localeCompare(NODE[b].label)).slice(0, 200).forEach(g => b3.append(nodeBtn(g, fmtYear(NODE[g].yr)))); pb.append(b3); }
    const b2 = el("div", { class:"blk" }, el("h4", null, "Evidence", el("span", { class:"n", text: cs.length }))); cs.slice().sort((a, b) => String(a.year).localeCompare(String(b.year))).forEach(c => b2.append(connCard(c, true))); pb.append(b2);
  } else {
    const e = DET.ents[id], cs = byEntCons[id] || [];
    pb.append(el("div", { class:"eyebrow", text: "Data point · " + TYPE_LABEL[e[1]] }), el("h2", { text: e[0] }), el("div", { class:"tags" }, el("span", { class:"tag", text: e[2] !== null ? fmtYear(e[2]) : "Undated" }), el("span", { class:"tag", text: new Set(cs.map(c => c.g)).size + " groups" })));
    const links = el("div", { class:"links" }); lookupLinks(e[0]).forEach(a => a && links.append(a)); pb.append(links);
    const b = el("div", { class:"blk" }, el("h4", null, "Linked belief systems", el("span", { class:"n", text: cs.length }))); cs.forEach(c => b.append(connCard(c, true))); pb.append(b);
  }
}

// ---------------- search ----------------
const fold = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
let INDEX = null, act = -1, hits = [];
function buildIndex(){ INDEX = NODES.map(n => ({ id:n.id, k:n.kind, s: fold(n.label + " " + (n.kind === "g" ? (DET.groups[n.id].trad + " " + DET.groups[n.id].founder + " " + DET.groups[n.id].origin + " " + (byGroupPeople[n.id] || []).map(i => PEOPLE[i][0]).join(" ")) : "")), l: fold(n.label) }));
  PEOPLE.forEach((p, pi) => INDEX.push({ id: "P:" + pi, k:"p", s: fold(p[0] + " " + p[2]), l: fold(p[0]) })); }
function search(q){
  if (!INDEX) buildIndex(); const f = fold(q.trim()); const box = $("#results"); box.replaceChildren(); act = -1; hits = [];
  if (!f) { box.classList.remove("open"); if (S.view === "list") renderList(); if (S.view === "conns") renderConns(); return; }
  const scored = []; for (const it of INDEX) { const i = it.l.indexOf(f); if (i >= 0) scored.push([it, (i === 0 ? 0 : 1) + (it.k === "g" ? 0 : it.k === "p" ? 0.1 : it.k === "h" ? 0.2 : 0.5)]); else if (it.s.includes(f)) scored.push([it, 3]); }
  scored.sort((a, b) => a[1] - b[1] || a[0].l.length - b[0].l.length); hits = scored.slice(0, 30).map(x => x[0].id);
  for (const id of hits) {
    if (id.startsWith("P:")) { const p = PEOPLE[+id.slice(2)]; box.append(el("button", { role:"option", onclick: () => pick(id) }, el("span", { class:"dot", style:"background:" + TH.person }), el("span", { text: p[0] }), el("span", { class:"k", text: "Person · " + p[3].length + " groups" }))); continue; }
    const n = NODE[id]; const dot = n.kind === "g" ? el("span", { class:"dot", style:"background:" + famColor(n.sub) }) : el("span", { class:"dot", style:"border:1.5px solid " + TH.ink2 }); box.append(el("button", { role:"option", onclick: () => pick(id) }, dot, el("span", { text: n.label }), el("span", { class:"k", text: n.kind === "g" ? fmtYear(n.yr) : n.kind === "h" ? HUBK[n.sub] : "Data point" }))); }
  if (!hits.length) box.append(el("div", { class:"muted", style:"padding:10px 12px", text:"No matches" }));
  box.classList.add("open"); if (S.view === "list") renderList(); if (S.view === "conns") renderConns();
}
function pick(id){ $("#results").classList.remove("open"); $("#q").value = ""; $("#q").blur();
  if (id.startsWith("P:")) { const p = PEOPLE[+id.slice(2)]; if (S.view !== "graph") setView("graph"); select(p[3][0][0], true, true); return; }
  if (S.view === "list") setView("graph"); select(id, true, true); }

// ---------------- list ----------------
let sortK = "name", sortDir = 1;
function setView(v){ S.view = v; document.querySelectorAll(".seg button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === v))); $("#stage").classList.toggle("listmode", v === "list"); $("#stage").classList.toggle("connsmode", v === "conns"); if (v === "list") renderList(); if (v === "conns") renderConns(); }
function linkCount(id){ return (byGroupCons[id]||[]).length + (LINP[id]||[]).length + (LINC[id]||[]).length + (byGroupPeople[id]||[]).length + (byGroupXref[id]||[]).length; }
function renderList(){
  const q = fold($("#q").value.trim()); if (!INDEX) buildIndex(); const idx = Object.fromEntries(INDEX.map(x => [x.id, x]));
  const rows = []; for (const id of vis.g) { if (q && !idx[id].s.includes(q)) continue; rows.push(id); }
  const famName = Object.fromEntries(D.fam);
  const val = id => { const n = NODE[id], d = DET.groups[id]; return { name:n.label.toLowerCase(), fam:famName[n.sub], cat:d.catLabel, st:d.status, year: n.yr === null ? 99999 : n.yr, links: linkCount(id) }[sortK]; };
  rows.sort((a, b) => { const va = val(a), vb = val(b); return (va < vb ? -1 : va > vb ? 1 : 0) * sortDir; });
  $("#listTitle").textContent = rows.length.toLocaleString() + " groups"; $("#listSub").textContent = q ? "Matching “" + $("#q").value.trim() + "” in current filters" : "In current filters · click a row for details";
  const frag = document.createDocumentFragment();
  for (const id of rows) { const n = NODE[id], d = DET.groups[id]; frag.append(el("tr", { onclick: () => { S.sel = id; S.hist = []; renderPanel(id); refreshStyles(true); } }, el("td", { class:"n" }, el("span", { class:"dot", style:"background:" + famColor(n.sub) + ";margin-right:8px" }), n.label), el("td", { text: famName[n.sub] }), el("td", { text: d.catLabel }), el("td", { text: d.status }), el("td", { text: d.founded || "—" }), el("td", { class:"num", text: linkCount(id) }))); }
  $("#tbody").replaceChildren(frag);
  document.querySelectorAll("#list thead th").forEach(th => { if (th.dataset.k === sortK) th.setAttribute("aria-sort", sortDir > 0 ? "ascending" : "descending"); else th.removeAttribute("aria-sort"); });
}
// ---------------- connections view ----------------
let connSort = "year", connOpen = new Set();
function renderConns(){
  const q = fold($("#q").value.trim());
  const rows = CONS.filter(c => vis.g.has(c.g) && S.types.has(c.type) && S.ev.has(c.ev) && (!q || fold(NODE[c.g].label + " " + DET.ents[c.e][0] + " " + c.desc + " " + c.ctx + " " + c.region).includes(q)));
  const yr = c => { const m = /(\d{1,4})/.exec(c.year || ""); if (!m) return 99999; let y = +m[1]; if (/bce/i.test(c.year)) y = -y; return y; };
  rows.sort((a, b) => connSort === "year" ? yr(a) - yr(b) : connSort === "group" ? NODE[a.g].label.localeCompare(NODE[b.g].label) : connSort === "type" ? TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) : (b.refs.length + (b.ctx ? 1 : 0)) - (a.refs.length + (a.ctx ? 1 : 0)));
  const box = $("#connsBody"); box.replaceChildren();
  // insight strip
  const byT = {}, byE = {}, byG = {}; for (const c of rows) { byT[c.type] = (byT[c.type] || 0) + 1; (byE[c.e] ||= new Set()).add(c.g); byG[c.g] = (byG[c.g] || 0) + 1; }
  const ins = el("div", { class:"insights" });
  const mx = Math.max(1, ...Object.values(byT)); const bars = el("div", { class:"bars" }); for (const t of TYPE_ORDER) if (byT[t]) bars.append(el("div", { class:"bar" }, el("span", { class:"bl", text: TYPE_LABEL[t] }), el("span", { class:"bt" }, el("span", { class:"bf", style:"width:" + (byT[t] / mx * 100) + "%" })), el("span", { class:"bn", text: byT[t] })));
  ins.append(el("div", { class:"icol" }, el("h5", { text:"By kind of tie" }), bars));
  const te = Object.entries(byE).sort((a, b) => b[1].size - a[1].size).slice(0, 8); const ul = el("ol", { class:"mini" }); te.forEach(([e, gs]) => ul.append(el("li", null, el("button", { class:"inl", onclick: () => { setView("graph"); select(e, true, true); }, text: DET.ents[e][0] }), " · " + gs.size + " groups")));
  ins.append(el("div", { class:"icol" }, el("h5", { text:"Events and institutions shared by most groups" }), ul));
  const tg = Object.entries(byG).sort((a, b) => b[1] - a[1]).slice(0, 8); const ul2 = el("ol", { class:"mini" }); tg.forEach(([g, k]) => ul2.append(el("li", null, el("button", { class:"inl", onclick: () => { S.sel = g; S.hist = []; renderPanel(g); }, text: NODE[g].label }), " · " + k)));
  ins.append(el("div", { class:"icol" }, el("h5", { text:"Most-connected groups" }), ul2));
  const evC = { D:0, R:0, A:0 }; rows.forEach(c => evC[c.ev]++); const withRefs = rows.filter(c => c.refs.length).length;
  ins.append(el("div", { class:"icol" }, el("h5", { text:"Evidence" }), el("p", { text: evC.D + " documented · " + evC.R + " reported · " + evC.A + " alleged" }), el("p", { class:"muted", text: withRefs + " carry primary or independent sources beyond an encyclopedia; " + rows.filter(c => c.ctx).length + " have a written context note." })));
  box.append(ins);
  $("#connsTitle").textContent = rows.length.toLocaleString() + " connections"; $("#connsSub").textContent = q ? "Matching “" + $("#q").value.trim() + "”" : "In current filters · click a row to expand";
  const tbl = el("div", { class:"ctable" });
  for (const c of rows.slice(0, 1500)) {
    const open = connOpen.has(c.i);
    const r = el("div", { class:"crow" + (open ? " open" : ""), onclick: () => { if (connOpen.has(c.i)) connOpen.delete(c.i); else connOpen.add(c.i); renderConns(); } },
      el("span", { class:"cy", text: c.year || "—" }), el("span", { class:"cg" }, el("span", { class:"dot", style:"background:" + famColor(NODE[c.g].sub) }), NODE[c.g].label), el("span", { class:"ct", text: TYPE_LABEL[c.type] }), el("span", { class:"ce", text: c.rel + " · " + DET.ents[c.e][0] }), el("span", { class:"ev " + c.ev, text: EV_LABEL[c.ev] }), el("span", { class:"cs", text: (c.refs.length || 1) + " src" }));
    tbl.append(r);
    if (open) { const d = el("div", { class:"cdet" }); d.append(connCard(c, false)); d.append(el("div", { class:"btnline" }, el("button", { class:"btn", onclick: e => { e.stopPropagation(); setView("graph"); select(c.g, true, true); }, text:"Show the group in 3D" }), el("button", { class:"btn", onclick: e => { e.stopPropagation(); setView("graph"); select(c.e, true, true); }, text:"Show this event in 3D" }))); tbl.append(d); }
  }
  box.append(tbl);
}

// ---------------- legend ----------------
function buildLegend(){
  const lg = $("#legend"); lg.replaceChildren();
  const r1 = el("div", { class:"row" }); for (const [f, name] of D.fam) r1.append(el("span", null, el("span", { class:"sq", style:"background:" + famColor(f) }), name.split(",")[0].split(" &")[0]));
  const r2 = el("div", { class:"row" }, el("span", null, el("span", { class:"sw", style:"background:" + TH.lin }), "Lineage"), el("span", null, el("span", { class:"sw", style:"background:" + TH.person }), "Person"), el("span", null, el("span", { class:"sw", style:"background:" + TH.ment }), "Cross-reference"), el("span", null, el("span", { class:"sq big", style:"background:" + TH.hState }), "State / region"), el("span", null, el("span", { class:"sq big", style:"background:" + TH.hTheme }), "Theme"), el("span", null, el("span", { class:"sq big", style:"background:" + TH.hAgency }), "Agency"), el("span", { class:"muted" }, "Hover anything to read it"));
  lg.append(r1, r2);
}
// ---------------- theme ----------------
function applyTheme(){
  if (TH.mode === (dark() ? "dark" : "light")) return;
  TH = T(); if (!D) return;
  buildFilters(); buildLegend();
  if (EN) { EN.setTheme(TH.bg, dark()); applyLabelInk(); if (S.mode === "spacetime" || S.mode === "cones") { EN.clearExtras(); drawSpacetime(); if (S.mode === "cones") drawCones(); } if (DYN.has(S.mode)) startDynamics(); else refreshStyles(true); }
  if (S.sel) renderPanel(S.sel); if (S.view === "list") renderList(); if (S.view === "conns") renderConns();
}
// ---------------- downloads ----------------
let DL = null; const STANDALONE = !(window.claude && typeof window.claude.use === "function");
(async () => { if (STANDALONE) { document.querySelectorAll(".dlh").forEach(n => n.hidden = false); return; }
  try { DL = await window.claude.use("downloads"); } catch (e) { DL = null; } if (DL) document.querySelectorAll(".dlh").forEach(n => n.hidden = false); })();
const csvCell = v => { const t = v === null || v === undefined ? "" : String(v); return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
function filteredCsv(){ const famName = Object.fromEntries(D.fam); const rows = [["ID","Name","Family","Category","Status","Founded","Year","Tradition","Origin","Base","Official website","Reference URL","Connections","People"]];
  for (const id of vis.g) { const n = NODE[id], d = DET.groups[id]; rows.push([id, d.name, famName[n.sub], d.catLabel, d.status, d.founded, n.yr, d.trad, d.origin, d.base, d.hate_unlinked ? "Not linked (hate group)" : d.site, d.ref, (byGroupCons[id]||[]).length, (byGroupPeople[id]||[]).map(i => PEOPLE[i][0]).join("; ")]); }
  return "\ufeff" + rows.map(r => r.map(csvCell).join(",")).join("\r\n"); }
document.addEventListener("click", async ev => {
  const b = ev.target.closest(".dl"); if (!b) return; const msg = $("#dlmsg"); msg.textContent = "";
  if (STANDALONE) { const a = document.createElement("a"); if (b.dataset.filtered) { a.href = URL.createObjectURL(new Blob([filteredCsv()], { type:"text/csv" })); a.download = "belief-systems-filtered.csv"; } else { a.href = "data/" + b.dataset.file; a.download = "belief-systems-" + b.dataset.file; } document.body.append(a); a.click(); a.remove(); return; }
  if (!DL) return;
  try { let name, data; if (b.dataset.filtered) { name = "belief-systems-filtered.csv"; data = filteredCsv(); } else { name = "belief-systems-" + b.dataset.file; data = await fetch("data/" + b.dataset.file).then(r => { if (!r.ok) throw { code:"fetch" }; return r.blob(); }); }
    await DL.save({ filename: name, data }); msg.textContent = "Saved " + name + "."; }
  catch (e) { const code = e && e.code; if (code === "declined") return; msg.textContent = code === "rate_limited" ? "A save is already waiting for your answer." : "Couldn't save the file here."; }
});
// ---------------- wiring ----------------
function wireUI(){
  document.querySelectorAll(".seg button").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
  document.querySelectorAll("[data-all]").forEach(b => b.addEventListener("click", () => setAll(b.dataset.all, true)));
  document.querySelectorAll("[data-none]").forEach(b => b.addEventListener("click", () => setAll(b.dataset.none, false)));
  const tg = (sel, key) => $(sel).addEventListener("change", e => { S[key] = e.target.checked; recompute(); });
  tg("#lLin", "lin"); tg("#lAuto", "auto"); tg("#lPeople", "people"); tg("#lXref", "xref"); tg("#lHub", "hubs"); tg("#lEv", "events");
  $("#lCtx").addEventListener("change", e => { S.ctxAlways = e.target.checked; refreshStyles(true); });
  document.querySelectorAll('input[name="hl"]').forEach(r => r.addEventListener("change", e => { S.hl = e.target.value; refreshStyles(true); }));
  $("#lab").addEventListener("input", e => { S.label = +e.target.value; updateLabels(); });
  $("#fog").addEventListener("change", e => { S.fog = e.target.checked; if (EN && S.mode !== "sphere") EN.setFog(S.fog); });
  $("#isolate").addEventListener("change", e => { S.isolate = e.target.checked; recompute(); });
  $("#rotate").addEventListener("change", e => { S.rotate = e.target.checked; if (EN) EN.controls.autoRotate = S.rotate; });
  $("#reset").addEventListener("click", () => { D.fam.forEach(f => S.fams.add(f[0])); ERAS.forEach(e => S.eras.add(e[0])); ["A","D","R","U"].forEach(k => S.st.add(k)); TYPE_ORDER.forEach(k => S.types.add(k)); ["D","R","A"].forEach(k => S.ev.add(k)); ["state","theme","agency"].forEach(k => S.hubK.add(k)); Object.assign(S, { lin:true, auto:true, people:true, xref:true, hubs:true, events:false, ctxAlways:false, hl:"", sel:null, hist:[], isolate:false }); ["#lLin","#lAuto","#lPeople","#lXref","#lHub"].forEach(s => $(s).checked = true); $("#lEv").checked = false; $("#lCtx").checked = false; $("#isolate").checked = false; document.querySelector('input[name="hl"][value=""]').checked = true; $("#q").value = ""; closePanel(); buildFilters(); recompute(); setMode("nbody"); });
  $("#zin").addEventListener("click", () => EN && EN.zoomBy(0.65)); $("#zout").addEventListener("click", () => EN && EN.zoomBy(1.5)); $("#zfit").addEventListener("click", () => EN && EN.fit(null, 700, 1.1));
  $("#close").addEventListener("click", () => clearSelection());
  $("#back").addEventListener("click", () => { const p = S.hist.pop(); if (p) select(p, false, true); });
  $("#focus").addEventListener("click", () => S.sel && flyTo(S.sel));
  const q = $("#q");
  q.addEventListener("input", () => search(q.value));
  q.addEventListener("keydown", e => { const btns = [...$("#results").querySelectorAll("button")]; if (e.key === "ArrowDown") act = Math.min(btns.length - 1, act + 1); else if (e.key === "ArrowUp") act = Math.max(0, act - 1); else if (e.key === "Enter") { if (hits.length) pick(hits[Math.max(0, act)]); return; } else if (e.key === "Escape") { $("#results").classList.remove("open"); q.blur(); return; } else return; e.preventDefault(); btns.forEach((b, i) => b.classList.toggle("act", i === act)); btns[act] && btns[act].scrollIntoView({ block:"nearest" }); });
  document.addEventListener("click", e => { if (!e.target.closest(".search")) $("#results").classList.remove("open"); });
  document.addEventListener("keydown", e => { if (e.key === "/" && document.activeElement !== q) { e.preventDefault(); q.focus(); q.select(); } else if (e.key === "Escape" && !$("#about").open) { if ($("#panel").classList.contains("open")) clearSelection(); $("#filters").classList.remove("open"); } });
  document.querySelectorAll("#list thead th").forEach(th => th.addEventListener("click", () => { const k = th.dataset.k; if (sortK === k) sortDir *= -1; else { sortK = k; sortDir = k === "links" ? -1 : 1; } renderList(); }));
  document.querySelectorAll("[data-csort]").forEach(b => b.addEventListener("click", () => { connSort = b.dataset.csort; document.querySelectorAll("[data-csort]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); renderConns(); }));
  $("#themeBtn").addEventListener("click", () => { root.setAttribute("data-theme", dark() ? "light" : "dark"); store.set("bsa-theme", root.getAttribute("data-theme")); });
  $("#aboutBtn").addEventListener("click", () => $("#about").showModal()); $("#aboutClose").addEventListener("click", () => $("#about").close());
  $("#mfilters").addEventListener("click", () => $("#filters").classList.toggle("open"));
  if (EN) EN.frameHooks.push(flowHook);
}
window.__atlas = { select: id => select(id, true, true), mode: m => setMode(m), engine: () => EN, screenOf: id => { if (!EN || !EN.idx.has(id)) return null; const i = EN.idx.get(id); return { x: EN.screen[i*2], y: EN.screen[i*2+1] }; } };
})();
