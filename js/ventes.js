/* App Ventes (code ADMIN) : chiffres quotidiens du fichier « Projection CA », mis à jour chaque matin depuis Power BI. */
const PIN_KEY = "neuhaus-admin-pin";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf0 = new Intl.NumberFormat("fr-BE", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("fr-BE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const eur = v => v == null || isNaN(v) ? "—" : nf0.format(v) + " €";
const int = v => v == null || isNaN(v) ? "—" : nf0.format(v);
const pc = v => v == null || isNaN(v) ? "—" : nf0.format(v) + " %";
const D0 = iso => new Date(iso + "T00:00:00Z");
const iso = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = D0(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const monday = s => { const d = D0(s); return addDays(s, -((d.getUTCDay() + 6) % 7)); };
const weekNo = s => { const d = D0(s); return isoWeek(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); };
const frDay = s => D0(s).toLocaleDateString("fr-BE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const SERIES = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)", "var(--s6)"];   // couleur fixe par magasin
const PERIODS = [["j", "J-1"], ["w", "Semaine en cours"], ["m", "Mois en cours"], ["ytd", "Depuis septembre"]];

let DATA = null, STORES = [], lastDay = null, firstDay = null, updated = "";
let scope = "ALL", period = "j", view = "ca";
let AUD = null;   // audits (chargés à la première ouverture de l'onglet Analyses)
const HIST = ["ELSENE", "BASCULE", "STOCKEL", "MECHELEN"];   // magasins avec un vrai réalisé 2025

/* ---------- données ---------- */
function prepare(res) {
  STORES = res.stores.map((s, i) => {
    const days = new Map();
    s.rows.forEach(r => days.set(r[0], { d: r[0], ref: r[1], obj: r[2], real: r[3], h: r[4], pay: r[5], tk: r[6], named: r[7], first: r[8], tk1: r[9] == null ? null : r[9] }));
    const done = s.rows.filter(r => r[3] != null).map(r => r[0]);
    return { code: s.code, name: s.name, color: SERIES[i % SERIES.length], days, open: done[0] || null, last: done[done.length - 1] || null };
  });
  lastDay = STORES.map(s => s.last).filter(Boolean).sort().pop();
  firstDay = STORES.map(s => s.rows0 || [...s.days.keys()][0]).sort()[0];
  updated = res.updated || "";
}
const inScope = () => scope === "ALL" ? STORES : STORES.filter(s => s.code === scope);
function range() {
  if (period === "j") return [lastDay, lastDay];
  if (period === "w") return [monday(lastDay), lastDay];
  if (period === "7") return [addDays(lastDay, -6), lastDay];
  if (period === "m") return [lastDay.slice(0, 8) + "01", lastDay];
  if (period === "pm") { const end = addDays(lastDay.slice(0, 8) + "01", -1); return [end.slice(0, 8) + "01", end]; }
  return [firstDay, lastDay];
}
/* Agrège une liste de magasins sur [from, to]. L'objectif et la référence ne comptent qu'à partir de l'ouverture du magasin. */
function agg(stores, from, to) {
  const a = { real: 0, obj: 0, ref: 0, tk: 0, realTk: 0, named: 0, first: 0, h: 0, pay: 0, days: 0 };
  stores.forEach(s => {
    if (!s.open) return;
    for (let d = from < s.open ? s.open : from; d <= to && d <= lastDay; d = addDays(d, 1)) {
      const x = s.days.get(d); if (!x) continue;
      a.obj += x.obj || 0; a.ref += x.ref || 0; a.h += x.h || 0; a.pay += x.pay || 0;
      if (x.real != null) { a.real += x.real; a.days++; }
      if (x.tk) { a.tk += x.tk; a.realTk += x.real || 0; a.named += (x.named || 0) * x.tk; a.first += (x.first || 0) * x.tk; }
    }
  });
  a.atv = a.tk ? a.realTk / a.tk : null;
  a.namedP = a.tk ? a.named / a.tk : null; a.firstP = a.tk ? a.first / a.tk : null;
  a.gap = a.obj ? (a.real - a.obj) / a.obj * 100 : null;
  a.vsRef = a.ref ? (a.real - a.ref) / a.ref * 100 : null;
  a.payP = a.real ? a.pay / a.real * 100 : null;
  return a;
}
const delta = (v, unit) => v == null || isNaN(v) ? '<span class="flat">—</span>' : `<span class="${v > 0.05 ? "up" : v < -0.05 ? "down" : "flat"}">${v > 0.05 ? "▲ +" : v < -0.05 ? "▼ −" : "= "}${nf1.format(Math.abs(v))} ${unit || "%"}</span>`;
const gapPill = v => { if (v == null || isNaN(v)) return '<span class="cell na">—</span>'; const k = v >= 0 ? "ok" : v >= -10 ? "warn" : "bad"; return `<span class="cell ${k}">${v >= 0 ? "✓ +" : v >= -10 ? "⚠ −" : "✗ −"}${nf1.format(Math.abs(v))} %</span>`; };

/* ---------- séries pour les graphiques ---------- */
function buckets(stores, from, to, weekly) {
  const out = [];
  if (weekly) for (let w = monday(from); w <= to; w = addDays(w, 7)) {
    const a = agg(stores, w < from ? from : w, addDays(w, 6) > to ? to : addDays(w, 6));
    out.push({ label: "S" + weekNo(w), title: "Semaine " + weekNo(w) + " (du " + frDay(w) + ")", a });
  } else for (let d = from; d <= to; d = addDays(d, 1)) {
    out.push({ label: String(D0(d).getUTCDate()), title: frDay(d), a: agg(stores, d, d) });
  }
  return out;
}
/* semaines complètes depuis le début (la semaine en cours n'est gardée que si elle va au moins jusqu'au samedi) */
function fullWeeks(stores) {
  const out = [];
  for (let w = monday(firstDay); w <= lastDay; w = addDays(w, 7)) {
    if (addDays(w, 5) > lastDay) break;
    out.push({ label: "S" + weekNo(w), title: "Semaine " + weekNo(w) + " (du " + frDay(w) + ")", a: agg(stores, w < firstDay ? firstDay : w, addDays(w, 6)) });
  }
  return out;
}

/* ---------- graphiques SVG ---------- */
function niceMax(v) { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }
function frame(el, H, max, fmt) {
  const W = Math.max(el.clientWidth, 280), m = { l: 52, r: 12, t: 10, b: 24 };
  const y = v => m.t + (H - m.t - m.b) * (1 - v / max);
  let g = "";
  for (let i = 0; i <= 4; i++) { const v = max * i / 4; g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`; }
  return { W, H, m, y, g };
}
function xLabels(items, x, H, W) {
  const step = Math.ceil(items.length / Math.max(Math.floor((W - 64) / 34), 1));
  return items.map((it, i) => i % step ? "" : `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(it.label)}</text>`).join("");
}
const tip = $("#tip");
function showTip(html, ev) {
  tip.innerHTML = html; tip.hidden = false;
  const p = ev.touches ? ev.touches[0] : ev, w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(Math.max(p.clientX + 14, 6), innerWidth - w - 6) + "px";
  tip.style.top = Math.max(p.clientY - h - 12, 6) + "px";
}
function hover(el, n, x0, bw, tipFor, mark) {
  const svg = el.querySelector("svg"), ov = svg.querySelector(".ov");
  const move = ev => { const r = svg.getBoundingClientRect(), p = ev.touches ? ev.touches[0] : ev; const i = Math.min(n - 1, Math.max(0, Math.floor((p.clientX - r.left - x0) / bw))); mark(i); showTip(tipFor(i), ev); };
  const out = () => { tip.hidden = true; mark(-1); };
  ov.addEventListener("mousemove", move); ov.addEventListener("mouseleave", out);
  ov.addEventListener("touchstart", move, { passive: true }); ov.addEventListener("touchmove", move, { passive: true }); ov.addEventListener("touchend", out);
}
/* barres (réalisé) + trait d'objectif optionnel */
function barChart(el, items, val, target, fmt, tipFor, color) {
  if (!el) return;
  const max = niceMax(Math.max(...items.map(it => Math.max(val(it) || 0, target ? target(it) || 0 : 0))));
  const f = frame(el, 260, max, fmt), n = items.length, bw = (f.W - f.m.l - f.m.r) / n, w = Math.max(Math.min(bw - 2, 36), 2);
  const x = i => f.m.l + bw * (i + .5), base = f.y(0);
  let s = "";
  items.forEach((it, i) => {
    const v = val(it) || 0, h = base - f.y(v), r = Math.min(4, w / 2, h);
    if (h > 0) s += `<path class="bar" data-i="${i}" fill="${color}" d="M${x(i) - w / 2},${base}V${base - h + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${base}z"/>`;
    if (target && target(it) > 0) s += `<line x1="${x(i) - w / 2 - 1}" x2="${x(i) + w / 2 + 1}" y1="${f.y(target(it))}" y2="${f.y(target(it))}" stroke="var(--fg)" stroke-width="2.5"/>`;
  });
  el.innerHTML = `<svg height="${f.H}" viewBox="0 0 ${f.W} ${f.H}" role="img">${f.g}${s}${xLabels(items, x, f.H, f.W)}<rect class="ov" x="${f.m.l}" y="0" width="${f.W - f.m.l - f.m.r}" height="${f.H}" fill="transparent"/></svg>`;
  hover(el, n, f.m.l, bw, tipFor, i => el.querySelectorAll(".bar").forEach(b => b.style.opacity = i < 0 || +b.dataset.i === i ? 1 : .45));
}
/* lignes (une ou plusieurs séries, un seul axe) */
function lineChart(el, items, series, fmt, tipFor) {
  if (!el) return;
  const all = series.flatMap(s => s.vals).filter(v => v != null && !isNaN(v));
  const max = niceMax(Math.max(...all, 0)), f = frame(el, 260, max, fmt), n = items.length, bw = (f.W - f.m.l - f.m.r) / n;
  const x = i => f.m.l + bw * (i + .5);
  let s = "";
  series.forEach(se => {
    let d = "", pen = false;
    se.vals.forEach((v, i) => { if (v == null || isNaN(v)) { pen = false; return; } d += (pen ? "L" : "M") + x(i) + "," + f.y(v); pen = true; });
    s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    const li = se.vals.length - 1;
    if (se.vals[li] != null) s += `<circle cx="${x(li)}" cy="${f.y(se.vals[li])}" r="4" fill="${se.color}" stroke="var(--surface)" stroke-width="2"/>`;
  });
  el.innerHTML = `<svg height="${f.H}" viewBox="0 0 ${f.W} ${f.H}" role="img">${f.g}${s}<line class="cross" y1="${f.m.t}" y2="${f.y(0)}" stroke="var(--axis)" stroke-width="1" visibility="hidden"/>${xLabels(items, x, f.H, f.W)}<rect class="ov" x="${f.m.l}" y="0" width="${f.W - f.m.l - f.m.r}" height="${f.H}" fill="transparent"/></svg>`;
  const cross = el.querySelector(".cross");
  hover(el, n, f.m.l, bw, tipFor, i => { if (i < 0) cross.setAttribute("visibility", "hidden"); else { cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible"); } });
}

/* ---------- écran ---------- */
function loginView(msg) {
  $("#app").innerHTML = `
  <div class="stack" style="max-width:420px">
    <p class="eyebrow">Accès réservé</p>
    <h1>Mot de passe administrateur</h1>
    <input id="pin" class="pin" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" placeholder="mot de passe">
    <button class="btn-primary btn-wide" id="go">Voir les ventes</button>
    <div id="flash" class="note err" ${msg ? "" : "hidden"}>${esc(msg || "")}</div>
  </div>`;
  const submit = () => { const v = $("#pin").value.trim(); if (v) load(v); };
  $("#go").onclick = submit; $("#pin").onkeydown = e => { if (e.key === "Enter") submit(); }; $("#pin").focus();
}
async function load(pin) {
  $("#app").innerHTML = `<p class="muted">Chargement des chiffres…</p>`;
  try {
    DATA = await api("sales", { pin });
    try { sessionStorage.setItem(PIN_KEY, pin); } catch (e) {}
    prepare(DATA);
    if (!lastDay) { $("#app").innerHTML = `<p class="note">Aucun chiffre réalisé dans le fichier de projection.</p>`; return; }
    render();
  } catch (e) { try { sessionStorage.removeItem(PIN_KEY); } catch (x) {} loginView(e.message); }
}

const viewSeg = () => `<div class="seg" role="group" aria-label="Vue">${[["ca", "Analyse CA"], ["tk", "Tickets"], ["atv", "ATV"], ["rent", "Rentabilité*"], ["hyp", "Hypothèses"]].map(v => `<button data-v="${v[0]}" aria-pressed="${view === v[0]}">${v[1]}</button>`).join("")}</div>`;
function bindCommon() {
  document.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { view = b.dataset.v; if (view === "hist" && scope !== "ALL" && !HIST.includes(scope)) scope = "ALL"; render(); });
  document.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { period = b.dataset.p; render(); });
  document.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { scope = b.dataset.s; render(); });
  document.querySelectorAll("[data-store]").forEach(r => r.onclick = () => { scope = scope === r.dataset.store ? "ALL" : r.dataset.store; render(); });
  $("#logout").onclick = () => { try { sessionStorage.removeItem(PIN_KEY); } catch (e) {} DATA = null; loginView(); };
}
/* ---------- vue principale : les 6 magasins (4 existants, puis les 2 nouveaux) ---------- */
/* CA, tickets et ticket moyen de la période, contre N-1 (mêmes jours, magasins existants) et contre l'objectif (CA). */
function mainRow(stores, from, to) {
  const a = agg(stores, from, to), hist = stores.filter(s => HIST.includes(s.code));
  const o = { real: a.real, obj: a.obj, tk: a.tk, atv: a.atv, days: a.days, r25: null, t25: null, atv25: null };
  if (hist.length === stores.length && hist.length) {
    let r25 = 0, t25 = 0, rc = 0, tc = 0;
    hist.forEach(s => { for (let d = from; d <= to && d <= lastDay; d = addDays(d, 1)) { const x = s.days.get(d); if (!x || x.real == null) continue; r25 += x.ref || 0; t25 += x.tk1 || 0; if (x.tk1 && x.ref) { rc += x.ref; tc += x.tk1; } } });
    o.r25 = r25; o.t25 = t25; o.atv25 = tc ? rc / tc : null;
  }
  return o;
}
const dEur = (v, dec) => v == null || isNaN(v) ? '<span class="cell na">—</span>' : `<span class="cell ${v >= 0 ? "ok" : "bad"}">${v >= 0 ? "+" : "−"}${(dec ? nf1 : nf0).format(Math.abs(v))} €</span>`;
const dInt = v => v == null || isNaN(v) ? '<span class="cell na">—</span>' : `<span class="cell ${v >= 0 ? "ok" : "bad"}">${v >= 0 ? "+" : "−"}${nf0.format(Math.abs(v))}</span>`;
const eur1 = v => v == null || isNaN(v) ? "—" : nf1.format(v) + " €";
function renderMain() {
  let [from, to] = range(); const perName = PERIODS.find(p => p[0] === period)[1];
  $("#hdr").textContent = "Données au " + frDay(lastDay);
  // Semaine en cours : du lundi au dimanche de la semaine d'aujourd'hui ; le réalisé s'arrête au dernier jour connu.
  const isW = period === "w", today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });
  const wkFrom = monday(today), wkTo = addDays(wkFrom, 6);
  if (isW) { from = wkFrom; to = lastDay < wkTo ? lastDay : wkTo; }
  const objWeek = list => list.reduce((t, s) => { for (let d = wkFrom; d <= wkTo; d = addDays(d, 1)) { const x = s.days.get(d); if (x) t += x.obj || 0; } return t; }, 0);
  // J-1 : objectif du jour (J) et du lendemain (J+1), par magasin
  const isJ = period === "j", dJ = today, dJ1 = addDays(today, 1);
  const objDay = (list, d) => list.reduce((t, s) => { const x = s.days.get(d); return t + (x && x.obj || 0); }, 0);
  const shortDay = d => D0(d).toLocaleDateString("fr-BE", { weekday: "short", day: "numeric", timeZone: "UTC" });
  const left = Math.max(0, Math.round((D0(wkTo) - D0(to < wkFrom ? addDays(wkFrom, -1) : to)) / 864e5));
  const OLD = STORES.filter(s => HIST.includes(s.code)), NEW = STORES.filter(s => !HIST.includes(s.code));
  const COLS = {
    ca: isW ? ["Réalisé", "CA N-1", "Δ vs N-1", "Objectif à date", "Δ vs objectif", "Objectif semaine", "Reste à réaliser"] : isJ ? ["CA J-1", "CA N-1", "Δ vs N-1", "Objectif J-1", "Δ vs objectif", "Objectif J · " + shortDay(dJ), "Objectif J+1 · " + shortDay(dJ1)] : ["CA", "CA N-1", "Δ vs N-1", "Objectif", "Δ vs objectif"],
    tk: ["Tickets", "Tickets N-1", "Δ vs N-1"],
    atv: ["ATV", "ATV N-1", "Δ vs N-1"]
  }[view];
  const restCell = (o, ow) => !ow ? "—" : ow - (o.days ? o.real : 0) > 0 ? `<b>${eur(ow - (o.days ? o.real : 0))}</b>` : '<span class="cell ok">✓ atteint</span>';
  const cells = (o, list) => view === "ca"
    ? (w => `<td class="n"><b>${o.days ? eur(o.real) : "—"}</b></td><td class="n">${o.r25 == null ? "—" : eur(o.r25)}</td><td class="n">${dEur(o.r25 == null || !o.days ? null : o.real - o.r25)}</td><td class="n">${o.obj ? eur(o.obj) : "—"}</td><td class="n">${dEur(o.obj && o.days ? o.real - o.obj : null)}</td>${isW ? `<td class="n">${w ? eur(w) : "—"}</td><td class="n">${restCell(o, w)}</td>` : ""}${isJ ? [dJ, dJ1].map(d => { const v = objDay(list, d); return `<td class="n">${v ? eur(v) : "—"}</td>`; }).join("") : ""}`)(isW ? objWeek(list) : 0)
    : view === "tk"
    ? `<td class="n"><b>${o.tk ? int(o.tk) : "—"}</b></td><td class="n">${o.t25 ? int(o.t25) : "—"}</td><td class="n">${dInt(o.t25 && o.tk ? o.tk - o.t25 : null)}</td>`
    : `<td class="n"><b>${eur1(o.atv)}</b></td><td class="n">${eur1(o.atv25)}</td><td class="n">${dEur(o.atv != null && o.atv25 != null ? o.atv - o.atv25 : null, true)}</td>`;
  const line = (label, list, cls) => `<tr${cls ? ` class="${cls}"` : ""}><td>${label}</td>${cells(mainRow(list, from, to), list)}</tr>`;
  const head = `<thead><tr><th>Magasin</th>${COLS.map(c => `<th class="n">${c}</th>`).join("")}</tr></thead>`;
  const block = (title, list, totalLabel) => `<tr class="sec"><td colspan="${COLS.length + 1}">${title}</td></tr>
    ${list.map(s => line(dot(s), [s])).join("")}
    ${line(totalLabel, list, "total")}`;
  const title = { ca: "Chiffre d'affaires (HTVA)", tk: "Nombre de tickets", atv: "Ticket moyen (ATV)" }[view];
  $("#app").innerHTML = `
  <div class="stack">
    <div class="filters">
      ${viewSeg()}
      <div class="seg" role="group" aria-label="Période">${PERIODS.map(p => `<button data-p="${p[0]}" aria-pressed="${p[0] === period}">${p[1]}</button>`).join("")}</div>
    </div>
    <div class="stack" style="gap:4px"><p class="eyebrow">${isW ? "Semaine du " + frDay(wkFrom) + " au " + frDay(wkTo) + " · " + (to < wkFrom ? "aucun jour réalisé" : "réalisé jusqu'au " + frDay(to)) + " · " + (left ? left + (left > 1 ? " jours restants" : " jour restant") : "semaine complète") : esc(perName) + " · " + (from === to ? frDay(to) : "du " + frDay(from) + " au " + frDay(to))}</p><h2>${title}</h2></div>
    <div class="card"><div class="tbl big"><table>${head}<tbody>
      ${block("4 magasins existants", OLD, "Total existants")}
      ${block("2 nouveaux magasins", NEW, "Total nouveaux")}
      ${line("Groupe (6 magasins)", STORES, "total grp")}
    </tbody></table></div></div>
    <p style="text-align:right;font-size:.85rem"><button class="link" id="logout">Se déconnecter</button></p>
  </div>`;
  bindCommon();
}
function render() {
  if (view === "ca" || view === "tk" || view === "atv") return renderMain();
  if (view === "hist") return renderHist();
  if (view === "ana") return renderAna();
  if (view === "rent") return renderRent();
  if (view === "hyp") return renderHyp();
  const [from, to] = range(), sel = inScope(), A = agg(sel, from, to);
  const scopeName = scope === "ALL" ? "Groupe (6 magasins)" : sel[0].name;
  const perName = PERIODS.find(p => p[0] === period)[1];
  $("#hdr").textContent = "Données au " + frDay(lastDay);
  // comparaison du CA : réalisé N-1 (mêmes jours l'an dernier), uniquement sur les magasins qui ont un historique
  const selH = sel.filter(s => HIST.includes(s.code)), N1 = aggH(selH, from, to), T1 = aggT(selH, from, to);
  const n1Line = v => v == null ? "" : `<span class="delta">${delta(v)} <span class="muted" style="font-weight:400">${n1Label}</span></span>`;
  const n1Label = scope === "ALL" ? "vs N-1 (4 magasins)" : selH.length ? "vs N-1" : "pas de N-1 pour ce magasin";
  const rows = STORES.map(s => ({ s, a: agg([s], from, to) }));
  const T = agg(STORES, from, to);
  const cFrom = period === "j" || period === "7" ? addDays(to, -13) : from;
  const weekly = Math.round((D0(to) - D0(cFrom)) / 864e5) > 35;
  const B = buckets(sel, cFrom, to, weekly);
  const WK = fullWeeks(sel);
  const perStore = STORES.map(s => ({ name: s.name, color: s.color, vals: fullWeeks([s]).map(b => b.a.days ? b.a.real : null) }));
  const daily = []; for (let d = to; d >= from && daily.length < 31; d = addDays(d, -1)) daily.push({ d, a: agg(sel, d, d) });
  const UP = upcoming(sel);
  const AL = alerts(sel), LD = landingAll(sel), monthName = D0(lastDay).toLocaleDateString("fr-BE", { month: "long", timeZone: "UTC" });

  $("#app").innerHTML = `
  <div class="stack">
    <div class="filters">
      ${viewSeg()}
      <div class="seg" role="group" aria-label="Période">${PERIODS.map(p => `<button data-p="${p[0]}" aria-pressed="${p[0] === period}">${p[1]}</button>`).join("")}</div>
      <div class="seg" role="group" aria-label="Magasin"><button data-s="ALL" aria-pressed="${scope === "ALL"}">Groupe</button>${STORES.map(s => `<button data-s="${s.code}" aria-pressed="${scope === s.code}">${esc(s.name)}</button>`).join("")}</div>
    </div>
    <div class="stack" style="gap:4px"><p class="eyebrow">${esc(perName)} · du ${frDay(from)} au ${frDay(to)}</p><h2>${esc(scopeName)}</h2></div>

    <div class="stack" style="gap:8px">
      <p class="eyebrow">À retenir aujourd'hui</p>
      <div class="alerts">${AL.length ? AL.map(alertCard).join("") : `<div class="alert ok" style="cursor:default"><span class="ic">✓</span><span><b>Rien à signaler</b><small>Aucun magasin ne décroche sur les derniers jours.</small></span></div>`}</div>
    </div>

    <div class="kpis">
      <div class="card kpi"><span class="eyebrow">CA réalisé (HTVA)</span><b>${eur(A.real)}</b><span class="delta">${delta(N1.pct)} <span class="muted" style="font-weight:400">${n1Label}</span></span></div>
      <div class="card kpi"><span class="eyebrow">Écart vs objectif</span><b>${A.gap == null ? "—" : (A.gap >= 0 ? "+" : "−") + nf1.format(Math.abs(A.gap)) + " %"}</b><span class="delta">${delta(A.obj ? A.real - A.obj : null, "€").replace(/(\d),\d /, "$1 ")} <span class="muted" style="font-weight:400">objectif ${eur(A.obj)}</span></span></div>
      <div class="card kpi"><span class="eyebrow">Tickets</span><b>${int(A.tk)}</b>${n1Line(T1.tkPct)}</div>
      <div class="card kpi"><span class="eyebrow">Ticket moyen</span><b>${A.atv == null ? "—" : nf1.format(A.atv) + " €"}</b>${n1Line(T1.atvPct)}</div>
      <div class="card kpi"><span class="eyebrow">Tickets nommés</span><b>${pc(A.namedP)}</b><span class="muted" style="font-size:.85rem">dont 1er nommé ${pc(A.firstP)}</span></div>
    </div>

    <div class="card stack">
      <div class="row" style="justify-content:space-between"><h3>Atterrissage de ${esc(monthName)}</h3>
        <div class="legend"><span><i style="background:var(--s1)"></i>Réalisé</span><span><i style="background:var(--s1);opacity:.35"></i>Projection</span><span><i class="tick" style="width:3px;height:14px"></i>Objectif du mois</span></div></div>
      <p class="hint">Où chaque magasin va finir le mois s'il garde son rythme actuel par rapport à l'objectif, et ce qu'il doit vendre par jour ouvert pour l'atteindre.</p>
      <div>${LD.L.map(landingRow).join("")}${LD.L.length > 1 ? landingRow(LD.T) : ""}</div>
    </div>

    ${upcomingCard(UP, scopeName)}

    <div class="card stack">
      <h3>Magasins : ${esc(perName.toLowerCase())}</h3>
      <div class="tbl"><table>
        <thead><tr><th>Magasin</th><th class="n">CA réalisé</th><th class="n">Objectif</th><th class="n">Écart</th><th class="n">Tickets</th><th class="n">Ticket moyen</th><th class="n">Nommés</th><th class="n">1er nommé</th><th class="n">Payroll / CA</th></tr></thead>
        <tbody>${rows.map(r => `<tr data-store="${r.s.code}" class="${scope === r.s.code ? "sel" : ""}"><td><span class="legend"><span><i style="background:${r.s.color}"></i>${esc(r.s.name)}</span></span></td><td class="n"><b>${eur(r.a.real)}</b></td><td class="n">${eur(r.a.obj)}</td><td class="n">${gapPill(r.a.gap)}</td><td class="n">${int(r.a.tk)}</td><td class="n">${r.a.atv == null ? "—" : nf1.format(r.a.atv) + " €"}</td><td class="n">${pc(r.a.namedP)}</td><td class="n">${pc(r.a.firstP)}</td><td class="n">${r.a.payP == null ? "—" : nf1.format(r.a.payP) + " %"}</td></tr>`).join("")}
        <tr class="total"><td>Groupe</td><td class="n">${eur(T.real)}</td><td class="n">${eur(T.obj)}</td><td class="n">${gapPill(T.gap)}</td><td class="n">${int(T.tk)}</td><td class="n">${T.atv == null ? "—" : nf1.format(T.atv) + " €"}</td><td class="n">${pc(T.namedP)}</td><td class="n">${pc(T.firstP)}</td><td class="n">${T.payP == null ? "—" : nf1.format(T.payP) + " %"}</td></tr></tbody>
      </table></div>
      <p class="muted" style="font-size:.85rem">Clique sur un magasin pour le détailler. Écart : ✓ objectif atteint, ⚠ jusqu'à −10 %, ✗ au-delà. L'objectif d'un magasin compte à partir de son premier jour de vente.</p>
    </div>

    <div class="card stack">
      <div class="row" style="justify-content:space-between"><h3>CA réalisé et objectif, par ${weekly ? "semaine" : "jour"}</h3>
        <div class="legend"><span><i style="background:var(--s1)"></i>Réalisé</span><span><i class="tick"></i>Objectif</span></div></div>
      <div class="chart" id="c1"></div>
    </div>

    <div class="card stack">
      <div class="row" style="justify-content:space-between"><h3>Évolution du CA par semaine et par magasin</h3>
        <div class="legend">${STORES.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</div></div>
      <div class="chart" id="c2"></div>
      <p class="muted" style="font-size:.85rem">Semaines complètes uniquement.</p>
    </div>

    <div class="charts2">
      <div class="card stack"><h3>Ticket moyen par semaine (€)</h3><div class="chart" id="c3"></div></div>
      <div class="card stack"><h3>Nombre de tickets par semaine</h3><div class="chart" id="c4"></div></div>
    </div>

    <div class="card stack">
      <h3>Détail par jour : ${esc(scopeName)}</h3>
      <div class="tbl"><table>
        <thead><tr><th>Jour</th><th class="n">CA réalisé</th><th class="n">Objectif</th><th class="n">Écart</th><th class="n">Tickets</th><th class="n">Ticket moyen</th><th class="n">Nommés</th></tr></thead>
        <tbody>${daily.map(x => `<tr><td>${frDay(x.d)}</td><td class="n"><b>${x.a.days ? eur(x.a.real) : "—"}</b></td><td class="n">${eur(x.a.obj)}</td><td class="n">${x.a.days ? gapPill(x.a.gap) : '<span class="cell na">—</span>'}</td><td class="n">${x.a.tk ? int(x.a.tk) : "—"}</td><td class="n">${x.a.atv == null ? "—" : nf1.format(x.a.atv) + " €"}</td><td class="n">${pc(x.a.namedP)}</td></tr>`).join("")}</tbody>
      </table></div>
    </div>
    <p class="muted" style="font-size:.85rem">Source : fichier « Projection CA 2026-2027 », alimenté chaque matin depuis Power BI (CA hors TVA). ${updated ? "Lu le " + esc(updated) + "." : ""} <a href="dashboard.html">Tableau de bord des audits</a> · <a href="facturation.html">Demandes de facture</a> · <button class="link" id="logout">Se déconnecter</button></p>
  </div>`;

  bindCommon();

  const k = v => v >= 1000 ? new Intl.NumberFormat("fr-BE", { maximumFractionDigits: 1 }).format(v / 1000) + " k" : nf0.format(v);
  barChart($("#c1"), B, b => b.a.days ? b.a.real : 0, b => b.a.obj, k,
    i => `<b>${esc(B[i].title)}</b><br>Réalisé : <b>${B[i].a.days ? eur(B[i].a.real) : "—"}</b><br>Objectif : ${eur(B[i].a.obj)}${B[i].a.days && B[i].a.gap != null ? "<br>Écart : " + (B[i].a.gap >= 0 ? "+" : "−") + nf1.format(Math.abs(B[i].a.gap)) + " %" : ""}${B[i].a.tk ? "<br>" + int(B[i].a.tk) + " tickets · " + nf1.format(B[i].a.atv) + " €" : ""}`, "var(--s1)");
  lineChart($("#c2"), WK, perStore, k,
    i => `<b>${esc(WK[i].title)}</b><br>` + perStore.map(s => ({ s, v: s.vals[i] })).filter(x => x.v != null).sort((a, b) => b.v - a.v).map(x => `<i style="background:${x.s.color}"></i>${esc(x.s.name)} : <b>${eur(x.v)}</b>`).join("<br>"));
  const col = scope === "ALL" ? "var(--s1)" : sel[0].color;
  lineChart($("#c3"), WK, [{ name: "Ticket moyen", color: col, vals: WK.map(b => b.a.atv) }], v => nf0.format(v) + " €",
    i => `<b>${esc(WK[i].title)}</b><br>Ticket moyen : <b>${WK[i].a.atv == null ? "—" : nf1.format(WK[i].a.atv) + " €"}</b>`);
  barChart($("#c4"), WK, b => b.a.tk, null, k, i => `<b>${esc(WK[i].title)}</b><br>Tickets : <b>${int(WK[i].a.tk)}</b>`, col);
  barChart($("#u1"), UP.days, x => x.obj, x => x.ref, k,
    i => { const x = UP.days[i]; return `<b>${esc(frDay(x.d))}</b><br>Objectif : <b>${eur(x.obj)}</b><br>Réf. N-1 : ${eur(x.ref)}${x.proj != null ? "<br>Au rythme actuel : " + eur(x.proj) : ""}`; }, col);
}

/* ---------- à venir : objectifs des 2 prochaines semaines ----------
   Objectif = colonne D du fichier ; réf. N-1 = colonne C ; « au rythme actuel » = objectif × taux de réalisation du mois en cours du magasin. */
function upcoming(stores) {
  const from = addDays(lastDay, 1), to = addDays(monday(from), from === monday(from) ? 13 : 20);   // fin de la semaine en cours + les 2 semaines suivantes
  const L = landingAll(STORES).L, rate = s => { const l = L.find(x => x.s === s); return l && l.rate != null ? l.rate : null; };
  const sum = (ss, a, b) => { const o = { obj: 0, ref: 0, proj: 0, projOk: true, n: 0 }; ss.forEach(s => { const r = rate(s); eachDay(s, a, b, x => { if (!(x.obj > 0)) return; o.obj += x.obj; o.ref += x.ref || 0; if (r == null) o.projOk = false; else o.proj += x.obj * r; o.n++; }); }); if (!o.projOk) o.proj = null; o.vsRef = o.ref ? (o.obj - o.ref) / o.ref * 100 : null; return o; };
  const weeks = [];
  for (let w = monday(from); w <= to; w = addDays(w, 7)) {
    const a = w < from ? from : w, b = addDays(w, 6) > to ? to : addDays(w, 6);
    const lbl = (a === w && b === addDays(w, 6) ? "S" : a === w ? "Début S" : "Fin S") + weekNo(w);
    weeks.push({ a, b, label: lbl, sub: D0(a).getUTCDate() + (a === b ? "" : "–" + D0(b).getUTCDate()) + " " + MONTHS[+b.slice(5, 7) - 1], t: sum(stores, a, b) });
  }
  const days = []; for (let d = from; d <= to; d = addDays(d, 1)) { const t = sum(stores, d, d); days.push({ d, label: String(D0(d).getUTCDate()), obj: t.obj, ref: t.ref, proj: t.proj, vsRef: t.vsRef, n: t.n }); }
  const per = stores.map(s => ({ s, rate: rate(s), w: weeks.map(wk => sum([s], wk.a, wk.b)), tot: sum([s], from, to) }));
  return { from, to, weeks, days, per, tot: sum(stores, from, to), any: days.some(x => x.obj > 0) };
}
function upcomingCard(U, scopeName) {
  if (!U.any) return `<div class="card stack"><h3>À venir : 2 prochaines semaines</h3><p class="note">Pas d'objectif dans le fichier de projection pour cette période.</p></div>`;
  const rp = r => r == null ? "—" : nf0.format(r * 100) + " %";
  return `<div class="card stack">
      <div class="row" style="justify-content:space-between"><h3>À venir : objectifs des 2 prochaines semaines</h3>
        <div class="legend"><span><i style="background:var(--s1)"></i>Objectif</span><span><i class="tick"></i>Réf. N-1</span></div></div>
      <p class="hint">Du ${frDay(U.from)} au ${frDay(U.to)} · ${esc(scopeName)}. « Au rythme actuel » applique à l'objectif le taux de réalisation du mois en cours de chaque magasin.</p>
      <div class="kpis">${U.weeks.map(w => `<div class="card kpi"><span class="eyebrow">${esc(w.label)} · ${esc(w.sub)}</span><b>${eur(w.t.obj)}</b><span class="muted" style="font-size:.85rem">au rythme actuel ${eur(w.t.proj)} · réf. N-1 ${eur(w.t.ref)}</span></div>`).join("")}</div>
      <div class="chart" id="u1"></div>
      <div class="tbl"><table>
        <thead><tr><th>Magasin</th>${U.weeks.map(w => `<th class="n">${esc(w.label)}<br><span class="muted" style="font-weight:400">${esc(w.sub)}</span></th>`).join("")}<th class="n">Total</th><th class="n">Réalisation du mois</th><th class="n">Au rythme actuel</th></tr></thead>
        <tbody>${U.per.map(p => `<tr data-store="${p.s.code}"><td>${dot(p.s)}</td>${p.w.map(x => `<td class="n">${eur(x.obj)}</td>`).join("")}<td class="n"><b>${eur(p.tot.obj)}</b></td><td class="n">${rp(p.rate)}</td><td class="n">${eur(p.tot.proj)}</td></tr>`).join("")}
        ${U.per.length > 1 ? `<tr class="total"><td>Total</td>${U.weeks.map(w => `<td class="n">${eur(w.t.obj)}</td>`).join("")}<td class="n">${eur(U.tot.obj)}</td><td class="n">${U.tot.obj && U.tot.proj != null ? rp(U.tot.proj / U.tot.obj) : "—"}</td><td class="n">${eur(U.tot.proj)}</td></tr>` : ""}</tbody>
      </table></div>
      <details><summary class="muted" style="cursor:pointer">Détail jour par jour</summary>
      <div class="tbl"><table>
        <thead><tr><th>Jour</th><th class="n">Objectif</th><th class="n">Réf. N-1</th><th class="n">Objectif vs N-1</th><th class="n">Au rythme actuel</th></tr></thead>
        <tbody>${U.days.map(x => `<tr><td>${frDay(x.d)}</td><td class="n"><b>${x.n ? eur(x.obj) : "fermé"}</b></td><td class="n">${x.n ? eur(x.ref) : "—"}</td><td class="n">${x.n ? signed(x.vsRef) : "—"}</td><td class="n">${x.n ? eur(x.proj) : "—"}</td></tr>`).join("")}</tbody>
      </table></div></details>
    </div>`;
}

/* ---------- onglet « 2026 vs 2025 » : 4 magasins historiques, réalisé contre réalisé ----------
   Le 2025 est la colonne « CA réf. N-1 » du fichier : le réalisé du même magasin, même jour de semaine, 52 semaines plus tôt (HTVA).
   On ne compare que les jours où un réalisé 2026 non nul est saisi (même règle que l'onglet Synthèse du fichier). */
function aggH(stores, from, to) {
  const a = { r26: 0, r25: 0, days: 0 };
  stores.forEach(s => { for (let d = from; d <= to && d <= lastDay; d = addDays(d, 1)) { const x = s.days.get(d); if (!x || !x.real) continue; a.r26 += x.real; a.r25 += x.ref || 0; a.days++; } });
  a.diff = a.r26 - a.r25; a.pct = a.r25 ? a.diff / a.r25 * 100 : null;
  return a;
}
/* Tickets et ticket moyen contre N-1 : uniquement les jours où les tickets des deux années sont connus (colonne « Nb tickets N-1 »). */
function aggT(stores, from, to) {
  const a = { t26: 0, t25: 0, r26: 0, r25: 0 };
  stores.forEach(s => { for (let d = from; d <= to && d <= lastDay; d = addDays(d, 1)) { const x = s.days.get(d); if (!x || !x.tk || !x.tk1 || !x.real || !x.ref) continue; a.t26 += x.tk; a.t25 += x.tk1; a.r26 += x.real; a.r25 += x.ref; } });
  a.tkPct = a.t25 ? (a.t26 - a.t25) / a.t25 * 100 : null;
  a.atvPct = a.t25 && a.t26 && a.r25 ? ((a.r26 / a.t26) / (a.r25 / a.t25) - 1) * 100 : null;
  return a;
}
const signed = v => v == null || isNaN(v) ? "—" : (v >= 0 ? "+" : "−") + nf1.format(Math.abs(v)) + " %";
const signedEur = v => v == null || isNaN(v) ? "—" : (v >= 0 ? "+" : "−") + nf0.format(Math.abs(v)) + " €";
const evoPill = v => { if (v == null || isNaN(v)) return '<span class="cell na">—</span>'; const k = v >= 0 ? "ok" : v >= -5 ? "warn" : "bad"; return `<span class="cell ${k}">${signed(v)}</span>`; };
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
function renderHist() {
  const H = STORES.filter(s => HIST.includes(s.code));
  const sel = scope === "ALL" ? H : H.filter(s => s.code === scope);
  const [from, to] = range(), A = aggH(sel, from, to);
  const scopeName = scope === "ALL" ? "4 magasins historiques" : sel[0].name;
  const perName = PERIODS.find(p => p[0] === period)[1];
  $("#hdr").textContent = "Données au " + frDay(lastDay);
  const rows = H.map(s => ({ s, a: aggH([s], from, to) })), T = aggH(H, from, to);
  // mois depuis le début du fichier
  const months = []; for (let m = firstDay.slice(0, 7); m <= lastDay.slice(0, 7);) { months.push(m); const [y, mm] = m.split("-").map(Number); m = mm === 12 ? (y + 1) + "-01" : y + "-" + String(mm + 1).padStart(2, "0"); }
  const mEnd = m => { const [y, mm] = m.split("-").map(Number); return iso(new Date(Date.UTC(y, mm, 0))); };
  const mRows = months.map(m => ({ m, label: MONTHS[+m.slice(5) - 1] + " " + m.slice(0, 4), part: mEnd(m) > lastDay, per: H.map(s => aggH([s], m + "-01", mEnd(m))), tot: aggH(sel, m + "-01", mEnd(m)), all: aggH(H, m + "-01", mEnd(m)) }));
  // semaines complètes depuis le début
  const WK = []; for (let w = monday(firstDay); w <= lastDay; w = addDays(w, 7)) { if (addDays(w, 5) > lastDay) break; WK.push({ label: "S" + weekNo(w), title: "Semaine " + weekNo(w) + " (du " + frDay(w) + ")", a: aggH(sel, w < firstDay ? firstDay : w, addDays(w, 6)) }); }
  // cumul jour par jour depuis le 1er sept.
  const CU = []; let c26 = 0, c25 = 0; for (let d = firstDay; d <= lastDay; d = addDays(d, 1)) { const a = aggH(sel, d, d); if (!a.days) continue; c26 += a.r26; c25 += a.r25; CU.push({ label: String(D0(d).getUTCDate()), title: frDay(d), c26, c25 }); }
  const col = scope === "ALL" ? "var(--s1)" : sel[0].color;

  $("#app").innerHTML = `
  <div class="stack">
    <div class="filters">
      ${viewSeg()}
      <div class="seg" role="group" aria-label="Période">${PERIODS.map(p => `<button data-p="${p[0]}" aria-pressed="${p[0] === period}">${p[1]}</button>`).join("")}</div>
      <div class="seg" role="group" aria-label="Magasin"><button data-s="ALL" aria-pressed="${scope === "ALL"}">4 magasins</button>${H.map(s => `<button data-s="${s.code}" aria-pressed="${scope === s.code}">${esc(s.name)}</button>`).join("")}</div>
    </div>
    <div class="stack" style="gap:4px"><p class="eyebrow">Réalisé 2026 vs réalisé 2025 · ${esc(perName)} · du ${frDay(from)} au ${frDay(to)}</p><h2>${esc(scopeName)}</h2></div>

    <div class="kpis">
      <div class="card kpi"><span class="eyebrow">Réalisé 2026 (HTVA)</span><b>${eur(A.r26)}</b><span class="muted" style="font-size:.85rem">${int(A.days)} jour(s)-magasin comparés</span></div>
      <div class="card kpi"><span class="eyebrow">Réalisé 2025, mêmes jours</span><b>${eur(A.r25)}</b><span class="muted" style="font-size:.85rem">même jour de semaine, 52 sem. plus tôt</span></div>
      <div class="card kpi"><span class="eyebrow">Évolution</span><b>${signed(A.pct)}</b><span class="muted" style="font-size:.85rem">${signedEur(A.diff)} vs 2025</span></div>
    </div>

    <div class="card stack">
      <h3>Par magasin : ${esc(perName.toLowerCase())}</h3>
      <div class="tbl"><table>
        <thead><tr><th>Magasin</th><th class="n">Réalisé 2026</th><th class="n">Réalisé 2025</th><th class="n">Écart (€)</th><th class="n">Évolution</th></tr></thead>
        <tbody>${rows.map(r => `<tr data-store="${r.s.code}" class="${scope === r.s.code ? "sel" : ""}"><td><span class="legend"><span><i style="background:${r.s.color}"></i>${esc(r.s.name)}</span></span></td><td class="n"><b>${eur(r.a.r26)}</b></td><td class="n">${eur(r.a.r25)}</td><td class="n">${signedEur(r.a.diff)}</td><td class="n">${evoPill(r.a.pct)}</td></tr>`).join("")}
        <tr class="total"><td>4 magasins</td><td class="n">${eur(T.r26)}</td><td class="n">${eur(T.r25)}</td><td class="n">${signedEur(T.diff)}</td><td class="n">${evoPill(T.pct)}</td></tr></tbody>
      </table></div>
      <p class="muted" style="font-size:.85rem">Clique sur un magasin pour le détailler. Évolution : ✓ en croissance, orange jusqu'à −5 %, rouge au-delà.</p>
    </div>

    <div class="card stack">
      <h3>Historique mois par mois (évolution 2026 vs 2025)</h3>
      <div class="tbl"><table>
        <thead><tr><th>Mois</th>${H.map(s => `<th class="n">${esc(s.name)}</th>`).join("")}<th class="n">4 magasins</th><th class="n">Réalisé 2026</th><th class="n">Réalisé 2025</th></tr></thead>
        <tbody>${mRows.map(x => `<tr><td>${esc(x.label)}${x.part ? ' <span class="muted">(en cours)</span>' : ""}</td>${x.per.map(a => `<td class="n">${evoPill(a.pct)}</td>`).join("")}<td class="n"><b>${signed(x.all.pct)}</b></td><td class="n">${eur(x.all.r26)}</td><td class="n">${eur(x.all.r25)}</td></tr>`).join("")}
        <tr class="total"><td>Depuis le 1er sept.</td>${H.map(s => `<td class="n">${signed(aggH([s], firstDay, lastDay).pct)}</td>`).join("")}<td class="n">${signed(aggH(H, firstDay, lastDay).pct)}</td><td class="n">${eur(aggH(H, firstDay, lastDay).r26)}</td><td class="n">${eur(aggH(H, firstDay, lastDay).r25)}</td></tr></tbody>
      </table></div>
    </div>

    <div class="card stack">
      <div class="row" style="justify-content:space-between"><h3>CA par semaine : 2026 contre 2025</h3>
        <div class="legend"><span><i style="background:${col}"></i>Réalisé 2026</span><span><i class="tick"></i>Réalisé 2025</span></div></div>
      <div class="chart" id="h1"></div>
      <p class="muted" style="font-size:.85rem">Semaines complètes uniquement.</p>
    </div>

    <div class="card stack">
      <div class="row" style="justify-content:space-between"><h3>Cumul depuis le 1er septembre</h3>
        <div class="legend"><span><i style="background:${col}"></i>2026</span><span><i style="background:var(--axis)"></i>2025</span></div></div>
      <div class="chart" id="h2"></div>
    </div>
    <p class="muted" style="font-size:.85rem">Périmètre : Université, Bascule, Stockel et Mechelen, les seuls magasins avec un vrai réalisé 2025. Le 2025 vient de la colonne « CA réf. N-1 » du fichier de projection (même jour de semaine, 52 semaines plus tôt, HTVA) ; seuls les jours avec un réalisé 2026 sont comparés. Wemmel et Brasschaat sont suivis dans l'onglet Objectifs. ${updated ? "Lu le " + esc(updated) + "." : ""} <a href="dashboard.html">Tableau de bord des audits</a> · <button class="link" id="logout">Se déconnecter</button></p>
  </div>`;
  bindCommon();
  const k = v => v >= 1000 ? new Intl.NumberFormat("fr-BE", { maximumFractionDigits: 1 }).format(v / 1000) + " k" : nf0.format(v);
  barChart($("#h1"), WK, b => b.a.r26, b => b.a.r25, k,
    i => `<b>${esc(WK[i].title)}</b><br>2026 : <b>${eur(WK[i].a.r26)}</b><br>2025 : ${eur(WK[i].a.r25)}<br>Évolution : <b>${signed(WK[i].a.pct)}</b>`, col);
  lineChart($("#h2"), CU, [{ name: "2025", color: "var(--axis)", vals: CU.map(c => c.c25) }, { name: "2026", color: col, vals: CU.map(c => c.c26) }], k,
    i => `<b>${esc(CU[i].title)}</b><br>Cumul 2026 : <b>${eur(CU[i].c26)}</b><br>Cumul 2025 : ${eur(CU[i].c25)}<br>Évolution : <b>${signed(CU[i].c25 ? (CU[i].c26 - CU[i].c25) / CU[i].c25 * 100 : null)}</b>`);
}

let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (DATA && lastDay) render(); }, 200); });
let saved = null; try { saved = sessionStorage.getItem(PIN_KEY); } catch (e) {}
if (saved) load(saved); else loginView();

/* ====================== analyses complémentaires ====================== */
const openDay = x => x && x.real > 0;
const monthEnd = d => { const [y, m] = d.split("-").map(Number); return iso(new Date(Date.UTC(y, m, 0))); };
const WD = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"], WDL = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const wdIdx = d => (D0(d).getUTCDay() + 6) % 7;
const eachDay = (s, from, to, fn) => { for (let d = from; d <= to; d = addDays(d, 1)) { const x = s.days.get(d); if (x) fn(x, d); } };
const dot = s => `<span class="legend"><span><i style="background:${s.color}"></i>${esc(s.name)}</span></span>`;

/* ---------- atterrissage du mois en cours ----------
   Projection = réalisé à ce jour + objectif des jours restants × taux de réalisation du mois (réalisé / objectif à ce jour).
   Les objectifs journaliers portent déjà la saisonnalité, donc la projection aussi. */
function finishLanding(o) {
  o.obj = o.objTD + o.objRest; o.rate = o.objTD ? o.real / o.objTD : null;
  if (o.proj == null) o.proj = o.rate == null ? null : o.real + o.objRest * o.rate;
  o.gap = o.obj && o.proj != null ? (o.proj - o.obj) / o.obj * 100 : null;
  o.need = o.daysRest ? Math.max(o.obj - o.real, 0) / o.daysRest : null; o.plan = o.daysRest ? o.objRest / o.daysRest : null;
  return o;
}
function landing(s) {
  if (!s.open) return null;
  const m0 = lastDay.slice(0, 8) + "01", o = { s, real: 0, objTD: 0, objRest: 0, daysRest: 0 };
  eachDay(s, m0 < s.open ? s.open : m0, lastDay, x => { o.real += x.real || 0; o.objTD += x.obj || 0; });
  eachDay(s, addDays(lastDay, 1), monthEnd(lastDay), x => { if (x.obj > 0) { o.objRest += x.obj; o.daysRest++; } });
  return finishLanding(o);
}
function landingAll(stores) {
  const L = stores.map(landing).filter(Boolean), t = { s: null, real: 0, objTD: 0, objRest: 0, daysRest: 0, proj: 0 };
  L.forEach(l => { t.real += l.real; t.objTD += l.objTD; t.objRest += l.objRest; t.proj += l.proj || 0; t.daysRest = Math.max(t.daysRest, l.daysRest); });
  return { L, T: finishLanding(t) };
}
function landingRow(l) {
  const max = Math.max(l.obj, l.proj || 0, 1) * 1.06, w = v => Math.max(0, Math.min(100, v / max * 100)).toFixed(1) + "%", col = l.s ? l.s.color : "var(--fg)";
  const need = l.daysRest ? (l.real >= l.obj ? "Objectif du mois déjà atteint." : `Pour atteindre l'objectif : <b>${eur(l.need)} par jour</b> sur les ${l.daysRest} jours ouverts restants (prévu : ${eur(l.plan)}).`) : "Mois terminé.";
  return `<div class="lrow${l.s ? "" : " tot"}"${l.s ? ` data-store="${l.s.code}"` : ""}>
    <div>${l.s ? dot(l.s) : "<b>Total</b>"}</div>
    <div class="track" title="Réalisé ${eur(l.real)} · projection ${eur(l.proj)} · objectif ${eur(l.obj)}"><span class="proj" style="width:${w(l.proj || 0)};background:${col}"></span><span class="fill" style="width:${w(l.real)};background:${col}"></span><span class="goal" style="left:${w(l.obj)}"></span></div>
    <div class="n">${gapPill(l.gap)}</div>
    <div class="sub">Réalisé <b>${eur(l.real)}</b> · projection fin de mois <b>${eur(l.proj)}</b> · objectif ${eur(l.obj)}. ${need}</div>
  </div>`;
}

/* ---------- alertes : ce qui mérite un coup d'œil, sur les derniers jours ---------- */
function alerts(stores) {
  const out = [], L = landingAll(STORES).L;
  stores.forEach(s => {
    if (!s.open) return;
    const od = [];
    for (let d = lastDay; d >= s.open && od.length < 3; d = addDays(d, -1)) { const x = s.days.get(d); if (openDay(x) && x.obj > 0) od.unshift((x.real - x.obj) / x.obj * 100); }
    if (od.length === 3 && od.every(g => g < -10)) out.push({ k: "bad", s, t: "3 jours de suite à plus de 10 % sous l'objectif", d: od.map(signed).join(" · ") });
    if (od.length === 3 && od.every(g => g >= 0)) out.push({ k: "ok", s, t: "3 jours de suite au-dessus de l'objectif", d: od.map(signed).join(" · ") });
    const l = L.find(x => x.s === s);
    if (l && l.daysRest && l.gap != null && l.gap < -10) out.push({ k: "bad", s, t: "Fin de mois projetée à " + signed(l.gap) + " de l'objectif", d: "projection " + eur(l.proj) + " pour un objectif de " + eur(l.obj) });
    const a7 = agg([s], addDays(lastDay, -6), lastDay), a28 = agg([s], addDays(lastDay, -34), addDays(lastDay, -7));
    if (a7.namedP != null && a28.namedP != null && a7.namedP < a28.namedP - 5) out.push({ k: "warn", s, t: "Tickets nommés en baisse", d: pc(a7.namedP) + " sur 7 jours, contre " + pc(a28.namedP) + " les 4 semaines d'avant" });
    if (a7.payP != null && a28.payP != null && a7.payP > a28.payP + 5) out.push({ k: "warn", s, t: "Payroll qui pèse plus lourd", d: nf1.format(a7.payP) + " % du CA sur 7 jours, contre " + nf1.format(a28.payP) + " % les 4 semaines d'avant" });
    if (HIST.includes(s.code)) { const h = aggH([s], addDays(lastDay, -6), lastDay); if (h.pct != null && h.pct < -10) out.push({ k: "warn", s, t: "7 derniers jours à " + signed(h.pct) + " vs N-1", d: eur(h.r26) + " contre " + eur(h.r25) + " l'an dernier" }); }
  });
  // une carte par magasin, la plus grave en premier
  const ord = { bad: 0, warn: 1, ok: 2 }, by = new Map();
  out.sort((a, b) => ord[a.k] - ord[b.k]).forEach(a => { if (!by.has(a.s)) by.set(a.s, { k: a.k, s: a.s, items: [] }); by.get(a.s).items.push(a); });
  return [...by.values()].sort((a, b) => ord[a.k] - ord[b.k]);
}
const alertCard = a => `<button class="alert ${a.k}" data-store="${a.s.code}"><span class="ic">${a.k === "bad" ? "✗" : a.k === "warn" ? "⚠" : "✓"}</span><span><b>${esc(a.s.name)}</b>${a.items.map(x => `<span class="it">${esc(x.t)}<small>${esc(x.d)}</small></span>`).join("")}</span></button>`;

/* ---------- barres horizontales ---------- */
const hbar = (v, max, col) => `<div class="track thin"><span class="fill" style="width:${max > 0 && v > 0 ? Math.max(v / max * 100, 1).toFixed(1) : 0}%;background:${col}"></span></div>`;
const dbar = (v, max, col) => { const w = max > 0 && v ? Math.min(Math.abs(v) / max * 50, 50) : 0; return `<div class="dbar"><i style="${v >= 0 ? "left:50%" : "right:50%"};width:${w.toFixed(1)}%;background:${col};border-radius:${v >= 0 ? "0 4px 4px 0" : "4px 0 0 4px"}"></i></div>`; };

/* ---------- profil par jour de semaine (depuis le début du fichier) ---------- */
function weekdayProfile(stores) {
  const byDate = new Map();
  stores.forEach(s => eachDay(s, firstDay, lastDay, (x, d) => { if (!openDay(x)) return; const o = byDate.get(d) || { real: 0, obj: 0, h: 0, tk: 0, realTk: 0 }; o.real += x.real; o.obj += x.obj || 0; o.h += x.h || 0; if (x.tk) { o.tk += x.tk; o.realTk += x.real; } byDate.set(d, o); }));
  const W = WD.map((label, i) => ({ label, title: WDL[i], n: 0, real: 0, obj: 0, h: 0, tk: 0, realTk: 0 }));
  byDate.forEach((o, d) => { const w = W[wdIdx(d)]; w.n++; w.real += o.real; w.obj += o.obj; w.h += o.h; w.tk += o.tk; w.realTk += o.realTk; });
  W.forEach(w => { w.avg = w.n ? w.real / w.n : null; w.avgTk = w.n ? w.tk / w.n : null; w.atv = w.tk ? w.realTk / w.tk : null; w.perH = w.h ? w.real / w.h : null; w.gap = w.obj ? (w.real - w.obj) / w.obj * 100 : null; });
  return W;
}

/* ---------- audits (même mot de passe administrateur) ---------- */
const ALIAS = { ELSENE: ["elsene", "ixelles", "universit"], BASCULE: ["bascule", "uccle", "ukkel"], STOCKEL: ["stockel", "stokkel"], MECHELEN: ["mechelen", "malines"], WEMMEL: ["wemmel"], BRASSCHAAT: ["brasschaat"] };
const audStore = a => STORES.find(s => s.code === a.code) || STORES.find(s => { const n = (a.name + " " + a.code).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); return (ALIAS[s.code] || []).some(k => n.includes(k)); });
async function loadAudits() {
  AUD = "loading";
  try { const r = await api("dashboard", { pin: sessionStorage.getItem(PIN_KEY) }); AUD = r.audits.filter(a => a.date && a.score != null).map(a => ({ s: audStore(a), w: monday(a.date), date: a.date, score: a.score, nc: a.nc })).filter(a => a.s); }
  catch (e) { AUD = "err"; }
  if (view === "ana" && DATA) render();
}

/* ---------- onglet « Analyses » ---------- */
function renderAna() {
  const [from, to] = range(), sel = inScope();
  const scopeName = scope === "ALL" ? "Groupe (6 magasins)" : sel[0].name;
  const perName = PERIODS.find(p => p[0] === period)[1], per = esc(perName.toLowerCase());
  $("#hdr").textContent = "Données au " + frDay(lastDay);
  if (AUD == null) loadAudits();

  // 1. classement
  const rank = STORES.filter(s => s.open && s.open <= to).map(s => {
    const a = agg([s], from, to); let best = null, worst = null;
    eachDay(s, from < s.open ? s.open : from, to, (x, d) => { if (!openDay(x)) return; if (!best || x.real > best.real) best = { d, real: x.real }; if (!worst || x.real < worst.real) worst = { d, real: x.real }; });
    return { s, a, best, worst, h: HIST.includes(s.code) ? aggH([s], from, to) : null };
  }).filter(r => r.a.days).sort((x, y) => (y.a.gap ?? -1e9) - (x.a.gap ?? -1e9));
  const gMax = Math.max(10, ...rank.map(r => Math.abs(r.a.gap || 0)));

  // 2. productivité
  const prod = STORES.map(s => ({ s, a: agg([s], from, to) })).filter(r => r.a.days), PT = agg(STORES, from, to);
  prod.forEach(r => r.perH = r.a.h ? r.a.real / r.a.h : null);
  const phMax = Math.max(1, ...prod.map(r => r.perH || 0));
  const WP = weekdayProfile(sel);

  // 3. trafic ou panier
  const H = STORES.filter(s => HIST.includes(s.code));
  const deco = t => { if (!t.t25 || !t.t26) return null; const a26 = t.r26 / t.t26, a25 = t.r25 / t.t25; return { t, traf: (t.t26 - t.t25) * a25, pan: (a26 - a25) * t.t26, ca: t.r25 ? (t.r26 - t.r25) / t.r25 * 100 : null }; };
  const dec = H.map(s => ({ s, d: deco(aggT([s], from, to)) })), decT = deco(aggT(H, from, to));
  const dMax = Math.max(1, ...dec.concat([{ d: decT }]).filter(r => r.d).flatMap(r => [Math.abs(r.d.traf), Math.abs(r.d.pan)]));
  const decRow = (label, d, tot) => d ? `<div class="lrow${tot ? " tot" : ""}"><div>${label}</div>
      <div class="stack" style="gap:6px"><div class="duo"><small>Trafic</small>${dbar(d.traf, dMax, "var(--s1)")}<span class="n">${signedEur(d.traf)}</span></div><div class="duo"><small>Panier</small>${dbar(d.pan, dMax, "var(--s4)")}<span class="n">${signedEur(d.pan)}</span></div></div>
      <div class="n">${evoPill(d.ca)}</div>
      <div class="sub">CA ${signed(d.ca)} vs N-1 : tickets <b>${signed(d.t.tkPct)}</b>, ticket moyen <b>${signed(d.t.atvPct)}</b>.</div></div>`
    : `<div class="lrow"><div>${label}</div><div class="muted" style="font-size:.88rem">Pas de tickets N-1 sur cette période.</div><div></div></div>`;

  // 4. jours de semaine : une ligne par magasin
  const heat = STORES.filter(s => s.open).map(s => ({ s, w: weekdayProfile([s]) }));
  const heatRow = (label, w) => { const mx = Math.max(...w.map(x => x.avg || 0)); return `<tr><td style="text-align:left">${label}</td>${w.map(x => x.avg == null ? '<td><span class="muted">—</span></td>' : `<td><span class="hc" title="${x.n} ${x.title}s ouverts" style="background:color-mix(in srgb,var(--s1) ${Math.round(8 + 52 * x.avg / mx)}%,transparent);${x.avg === mx ? "font-weight:700" : ""}">${nf0.format(x.avg)}</span></td>`).join("")}</tr>`; };

  // 5. audits et ventes, semaine par semaine
  const weeks = []; for (let w = monday(lastDay), i = 0; i < 8 && addDays(w, 6) >= firstDay; w = addDays(w, -7), i++) weeks.unshift(w);
  const audCell = (s, w) => {
    const a = agg([s], w < firstDay ? firstDay : w, addDays(w, 6)); if (!a.days) return "<td></td>";
    const list = Array.isArray(AUD) ? AUD.filter(x => x.s === s && x.w === w) : [], au = list.length ? list.reduce((x, y) => y.date >= x.date ? y : x) : null;
    return `<td><span class="cell ${au ? scoreLevel(au.score).k : "na"}" title="${au ? "Audit du " + frDay(au.date) + " · " + au.nc + " non-conformité(s)" : "Pas d'audit cette semaine"}">${au ? Math.round(au.score * 100) + " %" : "—"}</span><small class="${a.gap == null ? "flat" : a.gap >= 0 ? "up" : a.gap >= -10 ? "flat" : "down"}">${a.gap == null ? "" : "CA " + signed(a.gap)}</small></td>`;
  };

  $("#app").innerHTML = `
  <div class="stack">
    <div class="filters">
      ${viewSeg()}
      <div class="seg" role="group" aria-label="Période">${PERIODS.map(p => `<button data-p="${p[0]}" aria-pressed="${p[0] === period}">${p[1]}</button>`).join("")}</div>
      <div class="seg" role="group" aria-label="Magasin"><button data-s="ALL" aria-pressed="${scope === "ALL"}">Groupe</button>${STORES.map(s => `<button data-s="${s.code}" aria-pressed="${scope === s.code}">${esc(s.name)}</button>`).join("")}</div>
    </div>
    <div class="stack" style="gap:4px"><p class="eyebrow">Analyses · ${esc(perName)} · du ${frDay(from)} au ${frDay(to)}</p><h2>${esc(scopeName)}</h2></div>
    <nav class="chips" aria-label="Sections"><a href="#a-rank">🏆 Classement</a><a href="#a-prod">⏱ Productivité</a><a href="#a-deco">🧾 Trafic ou panier</a><a href="#a-week">📅 Jours de la semaine</a><a href="#a-aud">✅ Audits et ventes</a></nav>

    <div class="card stack" id="a-rank">
      <h3>🏆 Classement des magasins : ${per}</h3>
      <p class="hint">Du magasin le plus en avance sur son objectif au plus en retard. La barre part du centre : à droite au-dessus de l'objectif, à gauche en dessous.</p>
      <div>${rank.map((r, i) => `<div class="lrow${scope === r.s.code ? " sel" : ""}" data-store="${r.s.code}">
        <div class="row" style="gap:8px;flex-wrap:nowrap"><span class="rank">${i + 1}</span>${dot(r.s)}</div>
        ${dbar(r.a.gap, gMax, r.s.color)}
        <div class="n">${gapPill(r.a.gap)}</div>
        <div class="sub">CA <b>${eur(r.a.real)}</b> pour un objectif de ${eur(r.a.obj)}${r.h && r.h.pct != null ? " · " + signed(r.h.pct) + " vs N-1" : ""}${r.best && r.a.days > 1 ? ` · meilleur jour : ${frDay(r.best.d)} (${eur(r.best.real)}) · moins bon : ${frDay(r.worst.d)} (${eur(r.worst.real)})` : ""}</div>
      </div>`).join("")}</div>
    </div>

    <div class="card stack" id="a-prod">
      <h3>⏱ Productivité : ${per}</h3>
      <p class="hint">Chiffre d'affaires réalisé par heure prestée (heures du planning) et poids du payroll dans le CA. Plus la barre est longue, plus l'heure travaillée rapporte.</p>
      <div>${prod.map(r => `<div class="lrow${scope === r.s.code ? " sel" : ""}" data-store="${r.s.code}">
        <div>${dot(r.s)}</div>${hbar(r.perH, phMax, r.s.color)}
        <div class="n"><b>${r.perH == null ? "—" : nf0.format(r.perH) + " € / h"}</b></div>
        <div class="sub">${nf0.format(r.a.h)} heures prestées · payroll ${eur(r.a.pay)}, soit <b>${r.a.payP == null ? "—" : nf1.format(r.a.payP) + " %"}</b> du CA</div>
      </div>`).join("")}
      <div class="lrow tot"><div><b>Groupe</b></div><div></div><div class="n"><b>${PT.h ? nf0.format(PT.real / PT.h) + " € / h" : "—"}</b></div><div class="sub">${nf0.format(PT.h)} heures prestées · payroll ${eur(PT.pay)}, soit <b>${PT.payP == null ? "—" : nf1.format(PT.payP) + " %"}</b> du CA</div></div></div>
      <h3 style="font-size:1.1rem;margin-top:6px">CA par heure prestée selon le jour : ${esc(scopeName)}</h3>
      <p class="hint">Depuis le 1er septembre. Un jour nettement plus bas que les autres est un jour sur-staffé, un jour nettement plus haut un jour tendu.</p>
      <div class="chart" id="a1"></div>
    </div>

    <div class="card stack" id="a-deco">
      <div class="row" style="justify-content:space-between"><h3>🧾 Trafic ou panier : ${per}</h3>
        <div class="legend"><span><i style="background:var(--s1)"></i>Effet trafic (nombre de tickets)</span><span><i style="background:var(--s4)"></i>Effet panier (ticket moyen)</span></div></div>
      <p class="hint">D'où vient l'écart de CA avec l'an dernier : plus ou moins de clients (trafic), ou des tickets plus ou moins gros (panier). Barres à droite : gain en euros, à gauche : perte. 4 magasins avec historique.</p>
      <div>${dec.map(r => decRow(dot(r.s), r.d)).join("")}${decRow("<b>Total 4 magasins</b>", decT, true)}</div>
      <p class="muted" style="font-size:.85rem">Calculé sur les jours où les tickets des deux années sont connus (tickets N-1 disponibles depuis fin septembre 2025).</p>
    </div>

    <div class="card stack" id="a-week">
      <h3>📅 Jours de la semaine</h3>
      <p class="hint">CA moyen d'un jour ouvert, depuis le 1er septembre. Plus la case est foncée, plus le jour est fort pour ce magasin ; le meilleur jour est en gras.</p>
      <div class="tbl"><table class="heat">
        <thead><tr><th>Magasin</th>${WD.map(d => `<th style="text-align:center">${d}</th>`).join("")}</tr></thead>
        <tbody>${heat.map(r => heatRow(dot(r.s), r.w)).join("")}</tbody>
      </table></div>
      <h3 style="font-size:1.1rem;margin-top:6px">Le détail pour ${esc(scopeName)}</h3>
      <div class="tbl"><table>
        <thead><tr><th>Jour</th><th class="n">CA moyen</th><th class="n">Écart vs objectif</th><th class="n">Tickets / jour</th><th class="n">Ticket moyen</th><th class="n">CA / heure</th></tr></thead>
        <tbody>${WP.filter(w => w.n).map(w => `<tr><td style="text-transform:capitalize">${w.title}</td><td class="n"><b>${eur(w.avg)}</b></td><td class="n">${gapPill(w.gap)}</td><td class="n">${w.avgTk ? nf0.format(w.avgTk) : "—"}</td><td class="n">${w.atv == null ? "—" : nf1.format(w.atv) + " €"}</td><td class="n">${w.perH == null ? "—" : nf0.format(w.perH) + " €"}</td></tr>`).join("")}</tbody>
      </table></div>
    </div>

    <div class="card stack" id="a-aud">
      <h3>✅ Audits et ventes, semaine par semaine</h3>
      <p class="hint">La pastille est le score de l'audit de la semaine (✓ 90 % et plus, ⚠ 70 à 89 %, ✗ en dessous). En dessous, l'écart du CA de la semaine par rapport à l'objectif. Un magasin bien tenu vend-il mieux ?</p>
      ${AUD === "err" ? `<p class="note err">Les audits n'ont pas pu être chargés. Recharge la page pour réessayer.</p>` : AUD === "loading" || AUD == null ? `<p class="muted">Chargement des audits…</p>` : ""}
      <div class="tbl"><table class="aud">
        <thead><tr><th>Magasin</th>${weeks.map(w => `<th style="text-align:center" title="Semaine du ${frDay(w)}">S${weekNo(w)}</th>`).join("")}</tr></thead>
        <tbody>${STORES.filter(s => s.open).map(s => `<tr><td>${dot(s)}</td>${weeks.map(w => audCell(s, w)).join("")}</tr>`).join("")}</tbody>
      </table></div>
    </div>
    <p class="muted" style="font-size:.85rem">Source : fichier « Projection CA 2026-2027 » et audits hebdomadaires. ${updated ? "Lu le " + esc(updated) + "." : ""} <a href="dashboard.html">Tableau de bord des audits</a> · <a href="facturation.html">Demandes de facture</a> · <button class="link" id="logout">Se déconnecter</button></p>
  </div>`;

  bindCommon();
  barChart($("#a1"), WP.filter(w => w.n), w => w.perH || 0, null, v => nf0.format(v) + " €",
    i => { const w = WP.filter(x => x.n)[i]; return `<b style="text-transform:capitalize">${w.title}</b><br>CA par heure : <b>${w.perH == null ? "—" : nf0.format(w.perH) + " €"}</b><br>CA moyen : ${eur(w.avg)}<br>${w.n} jours ouverts`; }, scope === "ALL" ? "var(--s1)" : sel[0].color);
}

/* ====================== onglet « Rentabilité* » : P&L estimé par magasin ======================
   Estimatif. Méthode :
   - marge brute = CA réalisé HTVA × taux de marge (42 % : marge réelle des comptes d'exploitation 2025-26 et juil.-sept. 2026) ;
   - personnel = coût payroll réel du planning (colonne M du fichier) + provisions (pécule de vacances, prime de fin d'année) ;
   - loyer et autres frais (énergie, administration, rétribution de tiers et assurances, frais d'exploitation) = montants annuels
     des comptes d'exploitation de Dirk, répartis par jour calendrier à partir de l'ouverture du magasin ;
   - EBITDA = marge brute − personnel − loyer − autres frais ; résultat avant impôt = EBITDA − amortissements − charges financières.
   Projection fin d'exercice (31 août) = réalisé à date + objectifs restants × taux de réalisation à date ; personnel restant au coût
   moyen par jour constaté à date ; frais fixes sur l'année complète. Les paramètres se modifient dans l'écran (mémorisés sur l'appareil). */
const RENT_KEY = "neuhaus-rent-params-v6";
const RENT_DEF = {
  margin: 46,            // % — choix de Nicolas (04/12/2026) ; les comptes d'exploitation montrent 41,2 % sur 2025-26 et 42 % sur juil.-sept. 2026
  staffMode: "pct",      // "pct" : personnel = % du CA ; "hours" : heures du planning × coût horaire
  staffPct: 18,          // % du CA — objectif salarial 2026-27
  hourCost: 25,          // €/h — coût réel moyen
  growthRest: 0,
  actProv: 12,           // % ajouté aux frais de personnel réels des comptes mensuels : provision pécule + prime de fin d'année, passée seulement en juin (26,7 k€ en 2026)         // % vs N-1 appliqué aux mois suivants pour les 4 magasins historiques
  // € par mois. local = énergie et entretien, administration, frais d'exploitation (611, 612, 614) ;
  // central = quote-part des frais centraux « rétribution de tiers et assurances » (613, ~22 000 €/mois de juil. à oct. 2026, répartis sur 6 magasins)
  // amortissements = dotation d'octobre 2026 ; charges financières = moyenne juil.-oct. 2026 (situation au 31/10/2026)
  stores: {
    ELSENE:     { rent: 5104, local: 1059, mgmt: 3333, central: 334, amort: 2693, fin: 694 },
    BASCULE:    { rent: 2292, local: 888,  mgmt: 3333, central: 334, amort: 956,  fin: 628 },
    STOCKEL:    { rent: 3747, local: 1044, mgmt: 3333, central: 334, amort: 1383, fin: 642 },
    MECHELEN:   { rent: 3600, local: 931,  mgmt: 3333, central: 334, amort: 2271, fin: 698 },
    WEMMEL:     { rent: 3238, local: 782,  mgmt: 3333, central: 334, amort: 267,  fin: 600 },
    BRASSCHAAT: { rent: 3000, local: 800,  mgmt: 3333, central: 334, amort: 1656, fin: 0, guess: true }
  }
};
const FY_END = "2027-08-31";
/* Frais de personnel réels (comptes 620-629 des situations de Dirk), par magasin et par mois. À compléter à chaque situation. */
const ACT_PAY = {
  "2026-09": { ELSENE: 4531, STOCKEL: 4470, BASCULE: 3923, MECHELEN: 4339, WEMMEL: 5519, BRASSCHAAT: 0 },
  "2026-10": { ELSENE: 7127, STOCKEL: 5369, BASCULE: 5643, MECHELEN: 5890, WEMMEL: 6355, BRASSCHAAT: 5332 }
};
const dim = m => { const [y, mm] = m.split("-").map(Number); return new Date(Date.UTC(y, mm, 0)).getUTCDate(); };
const actDay = (code, d) => { const a = ACT_PAY[d.slice(0, 7)]; return a && a[code] != null ? a[code] / dim(d.slice(0, 7)) : null; };
let RP = null;
function rentParams() {
  if (RP) return RP;
  RP = JSON.parse(JSON.stringify(RENT_DEF));
  try { const v = JSON.parse(localStorage.getItem(RENT_KEY) || "null"); if (v) { ["margin", "staffMode", "staffPct", "hourCost", "growthRest", "actProv"].forEach(k => { if (v[k] != null) RP[k] = v[k]; }); Object.keys(v.stores || {}).forEach(k => { if (RP.stores[k]) Object.assign(RP.stores[k], v.stores[k]); }); } } catch (e) {}
  return RP;
}
const saveRent = () => { try { localStorage.setItem(RENT_KEY, JSON.stringify(RP)); } catch (e) {} };
const perDay = m => m * 12 / 365;
const NOC = { rent: 0, local: 0, mgmt: 0, central: 0, amort: 0, fin: 0 };

/* P&L d'un magasin sur [from, to] (réalisé) */
function pnl(s, from, to) {
  if (!s.open) return null;
  const o = { s, real: 0, h: 0, cal: 0, staffAct: 0, realM: 0, hM: 0, actDays: 0 };
  const f = from < s.open ? s.open : from, t = to < lastDay ? to : lastDay;
  for (let d = f; d <= t; d = addDays(d, 1)) { o.cal++; const x = s.days.get(d), a = actDay(s.code, d); if (a != null) { o.staffAct += a; o.actDays++; } if (x) { o.real += x.real || 0; o.h += x.real ? (x.h || 0) : 0; if (a == null) { o.realM += x.real || 0; o.hM += x.real ? (x.h || 0) : 0; } } }
  return finishPnl(o);
}
function finishPnl(o) {
  const P = rentParams(), c = P.stores[o.s.code] || NOC;
  o.gm = o.real * P.margin / 100;
  const rM = o.realM ?? o.real, hM = o.hM ?? o.h;
  o.staffActP = (o.staffAct || 0) * (1 + (P.actProv || 0) / 100);
  o.staff = o.staffActP + (P.staffMode === "hours" && hM != null ? hM * P.hourCost : rM * P.staffPct / 100);
  o.rent = perDay(c.rent) * o.cal; o.other = perDay((c.local || 0) + (c.central || 0)) * o.cal; o.mgmt = perDay(c.mgmt || 0) * o.cal;
  o.ebitda = o.gm - o.staff - o.rent - o.other - o.mgmt;
  o.below = (perDay(c.amort) + perDay(c.fin)) * o.cal;
  o.res = o.ebitda - o.below;
  o.ebP = o.real ? o.ebitda / o.real * 100 : null; o.resP = o.real ? o.res / o.real * 100 : null;
  // point mort : CA pour un résultat nul (le personnel suit le CA en mode %)
  const varP = P.margin / 100 - (P.staffMode === "hours" ? 0 : P.staffPct / 100);
  o.be = varP > 0 ? (o.rent + o.other + o.mgmt + o.below + (P.staffMode === "hours" ? o.staff : 0)) / varP : null;
  return o;
}
const sumPnl = L => { const t = { s: null, real: 0, ref: 0, gm: 0, staff: 0, rent: 0, other: 0, mgmt: 0, ebitda: 0, below: 0, res: 0, be: 0 }; L.forEach(o => ["real", "ref", "gm", "staff", "rent", "other", "mgmt", "ebitda", "below", "res", "be"].forEach(k => t[k] += o[k] || 0)); t.ebP = t.real ? t.ebitda / t.real * 100 : null; t.resP = t.real ? t.res / t.real * 100 : null; t.vsRef = t.ref ? (t.real - t.ref) / t.ref * 100 : null; return t; };

/* Projection de l'exercice (1er sept. → 31 août) :
   réalisé à date (les faits), puis pour chaque jour restant :
   - scénario « plancher » : le réalisé N-1 du même jour (× 1 + croissance choisie, 0 % par défaut) ;
   - scénario « objectif » : l'objectif du jour (N-1 + 5 %).
   Brasschaat n'a pas de N-1 réel (référence théorique) : son plancher suit son rythme réel depuis l'ouverture vs cette référence. */
const NO_REAL_N1 = ["BRASSCHAAT"];
function pnlYear(s, mode) {
  if (!s.open) return null;
  const P = rentParams();
  let real = 0, refTD = 0, h = 0, cal = 0, refAll = 0, staffAct = 0, realM = 0, hM = 0;
  for (let d = s.open; d <= lastDay; d = addDays(d, 1)) { cal++; const x = s.days.get(d), a = actDay(s.code, d); if (a != null) staffAct += a; if (!x) continue; refAll += x.ref || 0; if (x.real) { real += x.real; refTD += x.ref || 0; h += x.h || 0; if (a == null) { realM += x.real; hM += x.h || 0; } } }
  const idxY = refTD ? real / refTD : 1, f = NO_REAL_N1.includes(s.code) ? idxY : 1 + P.growthRest / 100;
  let rest = 0;
  for (let d = addDays(lastDay, 1); d <= FY_END; d = addDays(d, 1)) { cal++; const x = s.days.get(d); if (!x) continue; refAll += x.ref || 0; rest += mode === "obj" ? (x.obj || 0) : (x.ref || 0) * f; }
  const o = { s, real: real + rest, realTD: real, rest, h: h + (real ? rest * h / real : 0), cal, ref: refAll, f, hist: HIST.includes(s.code), staffAct, realM: realM + rest, hM: hM + (real ? rest * h / real : 0) };
  finishPnl(o); o.vsRef = refAll ? (o.real - refAll) / refAll * 100 : null;
  return o;
}

const money = v => v == null || isNaN(v) ? "—" : (v < 0 ? "−" : "") + nf0.format(Math.abs(v)) + " €";
const resPill = v => v == null || isNaN(v) ? '<span class="cell na">—</span>' : `<span class="cell ${v >= 0 ? "ok" : "bad"}">${v >= 0 ? "+" : "−"}${nf0.format(Math.abs(v))} €</span>`;
const pctS = v => v == null || isNaN(v) ? "—" : (v < 0 ? "−" : "") + nf1.format(Math.abs(v)) + " %";

function renderRent() {
  const P = rentParams(), [from, to] = range(), sel = inScope();
  const scopeName = scope === "ALL" ? "Groupe (6 magasins)" : sel[0].name;
  const perName = PERIODS.find(p => p[0] === period)[1];
  $("#hdr").textContent = "Données au " + frDay(lastDay);
  const rows = STORES.map(s => pnl(s, from, to)).filter(o => o && o.cal), T = sumPnl(rows);
  const A = scope === "ALL" ? T : (rows.find(o => o.s.code === scope) || sumPnl([]));
  const yr = STORES.map(s => pnlYear(s)).filter(Boolean), YT = sumPnl(yr), Y = scope === "ALL" ? YT : (yr.find(o => o.s.code === scope) || sumPnl([]));
  const yo = STORES.map(s => pnlYear(s, "obj")).filter(Boolean), YOT = sumPnl(yo), YO = scope === "ALL" ? YOT : (yo.find(o => o.s.code === scope) || sumPnl([]));
  // cumul hebdomadaire de l'EBITDA estimé depuis le 1er septembre, par magasin
  const WKS = []; for (let w = monday(firstDay); w <= lastDay; w = addDays(w, 7)) WKS.push(w);
  const CW = WKS.map(w => { const e = addDays(w, 6) > lastDay ? lastDay : addDays(w, 6); return { label: "S" + weekNo(w), title: "Cumul au " + frDay(e), e }; });
  const cumSeries = (scope === "ALL" ? STORES : sel).filter(s => s.open).map(s => ({ name: s.name, color: s.color, vals: CW.map(c => c.e < s.open ? null : pnl(s, firstDay, c.e).ebitda) }));
  const cumPos = cumSeries.flatMap(x => x.vals).filter(v => v != null);
  const line = (label, v, pctv, strong) => `<tr${strong ? ' class="total"' : ""}><td>${label}</td><td class="n">${money(v)}</td><td class="n">${pctv == null ? "" : pctS(pctv)}</td></tr>`;
  const detail = o => `<div class="tbl"><table><tbody>
      ${line("CA réalisé HTVA", o.real, null)}
      ${line("Marge brute (" + nf0.format(P.margin) + " %)", o.gm, null)}
      ${line("Personnel (réel des comptes + " + nf0.format(P.actProv) + " % de provisions, puis " + (P.staffMode === "hours" ? "heures × " + nf0.format(P.hourCost) + " €/h" : nf0.format(P.staffPct) + " % du CA") + ")", -o.staff, o.real ? -o.staff / o.real * 100 : null)}
      ${line("Loyer et charges locatives", -o.rent, o.real ? -o.rent / o.real * 100 : null)}
      ${line("Énergie, entretien, administration, assurances, divers", -o.other, o.real ? -o.other / o.real * 100 : null)}
      ${line("Management (Nicolas et Christophe)", -o.mgmt, o.real ? -o.mgmt / o.real * 100 : null)}
      ${line("<b>EBITDA estimé</b>", o.ebitda, o.ebP, true)}
      ${line("Amortissements et charges financières", -o.below, null)}
      ${line("<b>Résultat avant impôt estimé</b>", o.res, o.resP, true)}
    </tbody></table></div>`;
  const inp = (k, f, v) => `<input type="number" inputmode="decimal" step="1" data-rp="${k}" data-f="${f}" value="${v}" style="padding:6px 8px;text-align:right;min-width:80px">`;

  $("#app").innerHTML = `
  <div class="stack">
    <div class="filters">
      ${viewSeg()}
      <div class="seg" role="group" aria-label="Période">${PERIODS.map(p => `<button data-p="${p[0]}" aria-pressed="${p[0] === period}">${p[1]}</button>`).join("")}</div>
      <div class="seg" role="group" aria-label="Magasin"><button data-s="ALL" aria-pressed="${scope === "ALL"}">Groupe</button>${STORES.map(s => `<button data-s="${s.code}" aria-pressed="${scope === s.code}">${esc(s.name)}</button>`).join("")}</div>
    </div>
    <div class="stack" style="gap:4px"><p class="eyebrow">Rentabilité estimée* · ${esc(perName)} · du ${frDay(from)} au ${frDay(to)}</p><h2>${esc(scopeName)}</h2></div>

    <div class="kpis">
      <div class="card kpi"><span class="eyebrow">CA réalisé (HTVA)</span><b>${eur(A.real)}</b><span class="muted" style="font-size:.85rem">marge brute ${eur(A.gm)}</span></div>
      <div class="card kpi"><span class="eyebrow">EBITDA estimé*</span><b>${money(A.ebitda)}</b><span class="muted" style="font-size:.85rem">${pctS(A.ebP)} du CA</span></div>
      <div class="card kpi"><span class="eyebrow">Résultat avant impôt*</span><b>${money(A.res)}</b><span class="muted" style="font-size:.85rem">${pctS(A.resP)} du CA</span></div>
      <div class="card kpi"><span class="eyebrow">Personnel / CA*</span><b>${pctS(A.real ? A.staff / A.real * 100 : null)}</b><span class="muted" style="font-size:.85rem">réel des comptes pour sept.-oct.</span></div>
      <div class="card kpi"><span class="eyebrow">CA du point mort</span><b>${eur(A.be)}</b><span class="muted" style="font-size:.85rem">${A.be ? (A.real >= A.be ? "dépassé de " + eur(A.real - A.be) : "manque " + eur(A.be - A.real)) : ""}</span></div>
      <div class="card kpi"><span class="eyebrow">Projection exercice*</span><b>${money(Y.res)}</b><span class="muted" style="font-size:.85rem">plancher (reste de l'année = N-1) · ${money(YO.res)} si objectif atteint</span></div>
    </div>

    <div class="card stack">
      <h3>Par magasin : ${esc(perName.toLowerCase())}</h3>
      <div class="tbl"><table>
        <thead><tr><th>Magasin</th><th class="n">CA</th><th class="n">Marge brute</th><th class="n">Personnel</th><th class="n">Loyer</th><th class="n">Autres frais</th><th class="n">Management</th><th class="n">EBITDA*</th><th class="n">% CA</th><th class="n">Résultat*</th><th class="n">Point mort</th></tr></thead>
        <tbody>${rows.map(o => `<tr data-store="${o.s.code}" class="${scope === o.s.code ? "sel" : ""}"><td>${dot(o.s)}${P.stores[o.s.code] && P.stores[o.s.code].guess ? ' <span class="muted" title="Frais fixes à confirmer">(?)</span>' : ""}</td><td class="n"><b>${eur(o.real)}</b></td><td class="n">${eur(o.gm)}</td><td class="n">${money(-o.staff)}</td><td class="n">${money(-o.rent)}</td><td class="n">${money(-o.other)}</td><td class="n">${money(-o.mgmt)}</td><td class="n">${resPill(o.ebitda)}</td><td class="n">${pctS(o.ebP)}</td><td class="n">${resPill(o.res)}</td><td class="n">${eur(o.be)}</td></tr>`).join("")}
        <tr class="total"><td>Groupe</td><td class="n">${eur(T.real)}</td><td class="n">${eur(T.gm)}</td><td class="n">${money(-T.staff)}</td><td class="n">${money(-T.rent)}</td><td class="n">${money(-T.other)}</td><td class="n">${money(-T.mgmt)}</td><td class="n">${resPill(T.ebitda)}</td><td class="n">${pctS(T.ebP)}</td><td class="n">${resPill(T.res)}</td><td class="n">${eur(T.be)}</td></tr></tbody>
      </table></div>
      <p class="muted cmt" style="font-size:.85rem">Clique sur un magasin pour le détailler. Point mort : CA qu'il aurait fallu sur la période pour un résultat nul. Les frais fixes comptent par jour calendrier, magasin ouvert ou fermé ; le personnel suit le CA.</p>
    </div>

    <div class="charts2">
      <div class="card stack"><h3>Compte de résultat estimé* : ${esc(perName.toLowerCase())}</h3>${detail(A)}</div>
      <div class="card stack"><h3>Projection plancher de l'exercice (sept. 2026 → août 2027)*</h3>${detail(Y)}
        <p class="muted cmt" style="font-size:.85rem">Réalisé à date, puis chaque jour restant au réalisé N-1 du même jour${P.growthRest ? " " + signed(P.growthRest) : ""}. Brasschaat, sans vrai N-1, au rythme constaté depuis son ouverture. Frais fixes sur 12 mois.</p></div>
    </div>

    <div class="card stack">
      <h3>Projection de l'exercice par magasin* : plancher (reste = N-1) et objectif atteint</h3>
      <div class="tbl"><table>
        <thead><tr><th>Magasin</th><th class="n">CA plancher</th><th class="n">EBITDA*</th><th class="n">Résultat*</th><th class="n">CA si objectif</th><th class="n">EBITDA*</th><th class="n">Résultat*</th></tr></thead>
        <tbody>${yr.map(o => `<tr data-store="${o.s.code}" class="${scope === o.s.code ? "sel" : ""}"><td>${dot(o.s)}</td><td class="n"><b>${eur(o.real)}</b></td><td class="n">${resPill(o.ebitda)}</td><td class="n">${resPill(o.res)}</td>${(q => `<td class="n">${eur(q.real)}</td><td class="n">${resPill(q.ebitda)}</td><td class="n">${resPill(q.res)}</td>`)(yo.find(z => z.s === o.s))}</tr>`).join("")}
        <tr class="total"><td>Groupe</td><td class="n">${eur(YT.real)}</td><td class="n">${resPill(YT.ebitda)}</td><td class="n">${resPill(YT.res)}</td><td class="n">${eur(YOT.real)}</td><td class="n">${resPill(YOT.ebitda)}</td><td class="n">${resPill(YOT.res)}</td></tr></tbody>
      </table></div>
    </div>

    <div class="card stack">
      <div class="row" style="justify-content:space-between"><h3>EBITDA estimé cumulé depuis le 1er septembre*</h3>
        <div class="legend">${cumSeries.map(x => `<span><i style="background:${x.color}"></i>${esc(x.name)}</span>`).join("")}</div></div>
      <div class="chart" id="r1"></div>
      <p class="muted cmt" style="font-size:.85rem">Fin de semaine par fin de semaine. La courbe remonte dans les périodes fortes (Saint-Nicolas, Noël, Pâques) et redescend dans les creux : c'est le cumul qui dit si un magasin gagne de l'argent. ${cumPos.some(v => v < 0) ? "Sous zéro : le magasin n'a pas encore couvert ses frais depuis septembre." : ""}</p>
    </div>

    <details class="card stack">
      <summary><b>Hypothèses (modifiables)</b></summary>
      <div class="row" style="gap:16px;flex-wrap:wrap;margin-top:10px;align-items:flex-end">
        <label>Marge brute (%) ${inp("_", "margin", P.margin)}</label>
        <label>Personnel <select data-rp="_" data-f="staffMode" style="padding:6px 8px"><option value="pct"${P.staffMode === "pct" ? " selected" : ""}>% du CA</option><option value="hours"${P.staffMode === "hours" ? " selected" : ""}>heures du planning × coût horaire</option></select></label>
        <label>Personnel (% du CA) ${inp("_", "staffPct", P.staffPct)}</label>
        <label>Coût horaire (€/h) ${inp("_", "hourCost", P.hourCost)}</label>
        <label>Provisions sur personnel réel (%) ${inp("_", "actProv", P.actProv)}</label>
        <label>Plancher : reste de l'année vs N-1 (%) ${inp("_", "growthRest", P.growthRest)}</label>
      </div>
      <div class="tbl"><table>
        <thead><tr><th>Magasin (€ par mois)</th><th class="n">Loyer</th><th class="n">Frais locaux</th><th class="n">Management</th><th class="n">Autres frais centraux</th><th class="n">Amortissements</th><th class="n">Charges financières</th></tr></thead>
        <tbody>${STORES.map(s => { const c = P.stores[s.code] || {}; return `<tr><td>${dot(s)}${c.guess ? ' <span class="muted">(à confirmer)</span>' : ""}</td><td class="n">${inp(s.code, "rent", c.rent)}</td><td class="n">${inp(s.code, "local", c.local)}</td><td class="n">${inp(s.code, "mgmt", c.mgmt)}</td><td class="n">${inp(s.code, "central", c.central)}</td><td class="n">${inp(s.code, "amort", c.amort)}</td><td class="n">${inp(s.code, "fin", c.fin)}</td></tr>`; }).join("")}</tbody>
      </table></div>
      <div class="row" style="gap:10px"><button id="rp-save" class="btn-primary">Recalculer</button><button id="rp-reset" class="link">Revenir aux valeurs par défaut</button></div>
      <p class="muted cmt" style="font-size:.85rem">Sources : comptes d'exploitation Distripra (exercice juil. 2025 → juin 2026, et juil.-sept. 2026). Loyer = loyers et charges locatives (610) ; frais locaux = énergie et entretien, administration, frais d'exploitation (611, 612, 614) ; compte 613 « rétribution de tiers et assurances » (environ 22 000 € par mois) = management de Nicolas et Christophe (2 × 10 000 € HTVA par mois, soit 240 000 € par an) + environ 2 000 € d'autres frais centraux, répartis à parts égales sur les 6 magasins. Personnel : 18 % du CA, objectif salarial de l'exercice. Brasschaat n'a pas encore de frais dans les comptes : loyer et amortissements provisoires. Vos modifications restent sur cet appareil.</p>
    </details>

    <p class="muted" style="font-size:.85rem">* Estimatif : calculé à partir du CA réel, d'un coût salarial de ${P.staffMode === "hours" ? nf0.format(P.hourCost) + " €/h" : nf0.format(P.staffPct) + " % du CA"} et de la structure de coûts des comptes d'exploitation. Ce n'est pas une situation comptable ; la marge réelle varie selon le mix produits, les promotions et les variations de stock. ${updated ? "Lu le " + esc(updated) + "." : ""} <a href="dashboard.html">Tableau de bord des audits</a> · <button class="link" id="logout">Se déconnecter</button></p>
  </div>`;
  bindCommon();
  document.querySelectorAll("[data-rp]").forEach(i => i.onclick = e => e.stopPropagation());
  $("#rp-save").onclick = () => {
    document.querySelectorAll("[data-rp]").forEach(i => { if (i.dataset.f === "staffMode") { RP.staffMode = i.value; return; } const v = parseFloat(String(i.value).replace(",", ".")); if (isNaN(v)) return; if (i.dataset.rp === "_") RP[i.dataset.f] = v; else { RP.stores[i.dataset.rp][i.dataset.f] = v; if (i.dataset.f === "rent" || i.dataset.f === "amort") delete RP.stores[i.dataset.rp].guess; } });
    saveRent(); render();
  };
  $("#rp-reset").onclick = () => { try { localStorage.removeItem(RENT_KEY); } catch (e) {} RP = null; render(); };
  const k = v => (v < 0 ? "−" : "") + (Math.abs(v) >= 1000 ? new Intl.NumberFormat("fr-BE", { maximumFractionDigits: 1 }).format(Math.abs(v) / 1000) + " k" : nf0.format(Math.abs(v)));
  signedLineChart($("#r1"), CW, cumSeries, k, i => `<b>${esc(CW[i].title)}</b><br>` + cumSeries.map(x => ({ x, v: x.vals[i] })).filter(o => o.v != null).sort((a, b) => b.v - a.v).map(o => `<i style="background:${o.x.color}"></i>${esc(o.x.name)} : <b>${money(o.v)}</b>`).join("<br>"));
}

/* lignes avec axe passant par zéro (valeurs négatives possibles) */
function signedLineChart(el, items, series, fmt, tipFor) {
  if (!el) return;
  const all = series.flatMap(s => s.vals).filter(v => v != null && !isNaN(v));
  const hi = niceMax(Math.max(...all, 1)), lo = -niceMax(Math.max(-Math.min(...all, 0), 0) || 0) || 0;
  const W = Math.max(el.clientWidth, 280), H = 280, m = { l: 56, r: 12, t: 10, b: 24 }, n = items.length, bw = (W - m.l - m.r) / n;
  const y = v => m.t + (H - m.t - m.b) * (hi - v) / (hi - lo || 1), x = i => m.l + bw * (i + .5);
  let g = "";
  for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`; }
  if (lo < 0) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" stroke="var(--axis)" stroke-width="1.5"/>`;
  let s = "";
  series.forEach(se => {
    let d = "", pen = false;
    se.vals.forEach((v, i) => { if (v == null || isNaN(v)) { pen = false; return; } d += (pen ? "L" : "M") + x(i) + "," + y(v); pen = true; });
    s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    const li = se.vals.length - 1; if (se.vals[li] != null) s += `<circle cx="${x(li)}" cy="${y(se.vals[li])}" r="4" fill="${se.color}" stroke="var(--surface)" stroke-width="2"/>`;
  });
  el.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img">${g}${s}<line class="cross" y1="${m.t}" y2="${H - m.b}" stroke="var(--axis)" visibility="hidden"/>${xLabels(items, x, H, W)}<rect class="ov" x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent"/></svg>`;
  const cross = el.querySelector(".cross");
  hover(el, n, m.l, bw, tipFor, i => { if (i < 0) cross.setAttribute("visibility", "hidden"); else { cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible"); } });
}

/* ====================== onglet « Hypothèses » : d'où vient chaque chiffre ======================
   À tenir à jour à chaque changement de calcul. */
function renderHyp() {
  const P = rentParams();
  $("#hdr").textContent = "Données au " + frDay(lastDay);
  const sec = (t, items) => `<div class="card stack"><h3>${t}</h3><div class="tbl"><table><tbody>${items.map(([k, v]) => `<tr><td style="width:28%;vertical-align:top;white-space:normal"><b>${k}</b></td><td style="white-space:normal;line-height:1.45">${v}</td></tr>`).join("")}</tbody></table></div></div>`;
  const st = STORES.map(s => { const c = P.stores[s.code] || {}; return `${esc(s.name)} : loyer ${eur(c.rent)}, frais locaux ${eur(c.local)}, management ${eur(c.mgmt)}, autres frais centraux ${eur(c.central)}, amortissements ${eur(c.amort)}, charges financières ${eur(c.fin)}${c.guess ? " (provisoire)" : ""}`; }).join("<br>");
  $("#app").innerHTML = `
  <div class="stack">
    <div class="filters">${viewSeg()}</div>
    <div class="stack" style="gap:4px"><p class="eyebrow">Comment l'app calcule</p><h2>Hypothèses et sources</h2>
      <p class="muted">Chaque chiffre de l'app, sa définition et sa source. Pour améliorer un calcul, donnez une nouvelle donnée ou corrigez une hypothèse ci-dessous.</p></div>
    ${sec("Sources de données", [
      ["Fichier de projection", "Google Sheet « Projection CA 2026-2027 v2 » (Drive, dossier PILOTAGE 2026/2027), un onglet par magasin, une ligne par jour du 1er sept. 2026 au 31 août 2027."],
      ["Mise à jour", "Chaque matin vers 10 h, le CA, les tickets et les % de tickets nommés de la veille sont repris de Power BI (tâche planifiée sur le PC de Nicolas, Chrome ouvert et connecté à Power BI)."],
      ["Heures et payroll", "Colonnes « Heures prestées » et « Coût payroll réel » du fichier, alimentées par le Planning Distripra."],
      ["Comptes d'exploitation", "Comptes d'exploitation Distripra par magasin, envoyés par Dirk Timmermans : exercice complet au 30/06/2026 et situation au 31/10/2026. Base de la structure de coûts de l'onglet Rentabilité. Contrôle : appliquée à juillet-octobre 2026, la méthode retrouve le résultat comptable (−66 k€ sur 4 mois)."],
      ["Audits", "Google Sheet des audits (onglets Audits et Détail), lu pour l'onglet Analyses."]
    ])}
    ${sec("Chiffre d'affaires", [
      ["CA réalisé", "Ventes du jour hors TVA, par magasin, issues de Power BI. Un jour sans vente (magasin fermé) reste vide."],
      ["CA N-1 (référence)", "Colonne « CA réf. N-1 » : le réalisé hors TVA du même magasin, même jour de semaine, 52 semaines plus tôt. Vrai réalisé pour Université, Bascule, Stockel et Mechelen. Théorique pour Wemmel (ouvert le 20/02/2026, socle Bascule) et Brasschaat (ouvert le 19/10/2026)."],
      ["Objectif", "Colonne « Objectif » : N-1 + 5 % (objectif de croissance de l'exercice, décidé le 04/12/2026). L'objectif d'un magasin ne compte qu'à partir de son premier jour de vente."],
      ["Écart vs objectif", "(Réalisé − objectif) / objectif, sur les jours de la période. ✓ atteint, ⚠ jusqu'à −10 %, ✗ au-delà."],
      ["Comparaison N-1", "Uniquement les jours où un réalisé est saisi, et uniquement sur les 4 magasins avec un vrai N-1."],
      ["Atterrissage du mois", "Réalisé du mois + objectifs des jours restants × taux de réalisation du mois à date."]
    ])}
    ${sec("Tickets et productivité", [
      ["Tickets, ticket moyen", "Nombre de tickets Power BI ; ticket moyen = CA des jours avec tickets / nombre de tickets."],
      ["Tickets nommés, 1er nommé", "% de tickets avec un client identifié, et % de premiers achats identifiés, moyenne pondérée par le nombre de tickets."],
      ["Payroll / CA", "Coût payroll du planning / CA réalisé de la période."],
      ["CA par heure", "CA réalisé / heures prestées du planning."]
    ])}
    ${sec("Rentabilité* (estimatif)", [
      ["Principe", "Un compte de résultat estimé par magasin, recalculé pour la période choisie : CA réel × structure de coûts. Ce n'est pas une situation comptable."],
      ["Marge brute", nf0.format(P.margin) + " % du CA, hypothèse fixée par Nicolas le 04/12/2026. Pour comparaison, les comptes d'exploitation montrent 41,2 % sur 2025-26 et 42 % sur juil.-sept. 2026 (variations de stock comprises)."],
      ["Personnel réel", "Pour les mois déjà clôturés par Dirk (septembre et octobre 2026), l'app prend les frais de personnel réellement comptabilisés par magasin (comptes 620 à 629), majorés de " + nf0.format(P.actProv) + " % : le pécule de vacances et la prime de fin d'année ne sont provisionnés qu'en juin (26,7 k€ en 2026, environ 12 % des frais de personnel). Les mois suivants utilisent l'hypothèse ci-dessous. Septembre 2026 contient un crédit de charges patronales (+2,4 k€ pour le groupe). Source détaillée : Drive › NEUHAUS › 01 Finances & Reporting › CFO Distripra."],
      ["Redevances Neuhaus", "Aucune ligne séparée : tout est compris dans la marge (prix d'achat des produits), confirmé par Nicolas le 04/12/2026."],
      ["Personnel", P.staffMode === "hours" ? "Heures du planning × " + nf0.format(P.hourCost) + " €/h." : nf0.format(P.staffPct) + " % du CA : objectif salarial de l'exercice fixé par Nicolas. Pas de majoration pour provisions (le planning surestime déjà un peu les heures réellement payées). Pour comparaison : 11,9 % du CA sur l'exercice 2025-26 et 17,7 % de juillet à octobre 2026 dans les comptes (620 à 629) ; au-delà d'environ 16 % de personnel, la société devient déficitaire à 42 % de marge (analyse du 30/11/2026)."],
      ["Loyer", "Loyers et charges locatives (compte 610), montant annuel 2025-26 ramené au mois, réparti par jour calendrier."],
      ["Frais locaux", "Énergie et entretien, administration, frais d'exploitation (611, 612, 614) de chaque magasin, moyenne 2025-26."],
      ["Management", "Factures de management de Nicolas et Christophe : 10 000 € HTVA par mois chacun, soit 20 000 € par mois et 240 000 € par an. Frais fixes (pas un % du CA), répartis à parts égales sur les 6 magasins (3 333 € par mois chacun), comptés chaque jour calendrier. Ils sont dans le compte 613 « rétribution de tiers et assurances »."],
      ["Autres frais centraux", "Le reste du compte 613 (assurances, honoraires) : environ 2 000 € par mois pour le groupe de juillet à octobre 2026, répartis à parts égales."],
      ["EBITDA", "Marge brute − personnel − loyer − frais locaux − management − autres frais centraux. Tous les résultats affichés sont donc APRÈS déduction des 240 000 € de management de Nicolas et Christophe."],
      ["Résultat avant impôt", "EBITDA − amortissements (63, dotation d'octobre 2026) − charges financières (moyenne juillet-octobre 2026)."],
      ["Point mort", "CA qu'il aurait fallu sur la période pour un résultat avant impôt nul."],
      ["Projection plancher", "Le réalisé à date est conservé tel quel. Chaque jour restant jusqu'au 31 août 2027 est compté au réalisé N-1 du même jour" + (P.growthRest ? " " + signed(P.growthRest) : "") + ". Brasschaat, sans vrai N-1, suit son rythme réel depuis l'ouverture rapporté à sa référence théorique."],
      ["Projection si objectif atteint", "Même chose, mais chaque jour restant est compté à son objectif (N-1 + 5 %)."],
      ["Frais par jour", "Les frais fixes comptent chaque jour calendrier, magasin ouvert ou fermé, à partir de l'ouverture du magasin : les mois creux pèsent donc lourd et décembre compense."],
      ["Montants actuels par magasin (€/mois)", st],
      ["Modifier", "Bloc « Hypothèses (modifiables) » en bas de l'onglet Rentabilité. Les modifications restent sur l'appareil qui les fait."]
    ])}
    ${sec("À compléter pour fiabiliser", [
      ["Brasschaat", "Loyer réel (aucun loyer n'apparaît encore dans les comptes au 31/10/2026) : valeur provisoire de 3 000 €/mois. Amortissements repris d'octobre 2026."],
      ["Frais centraux (613)", "Confirmer le détail (20 000 € de management + assurances et honoraires) et vérifier qu'aucun salaire de vendeuse n'y passe, pour ne pas compter du personnel deux fois."],
      ["Marge par magasin", "Marge réelle par magasin si disponible (aujourd'hui un taux unique pour tous)."],
      ["Nouvelles situations comptables", "À chaque situation de Dirk, mettre à jour les montants mensuels et la marge."]
    ])}
    <p class="muted" style="font-size:.85rem"><a href="dashboard.html">Tableau de bord des audits</a> · <button class="link" id="logout">Se déconnecter</button></p>
  </div>`;
  bindCommon();
}
