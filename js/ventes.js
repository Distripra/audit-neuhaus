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
const PERIODS = [["j", "Dernier jour"], ["7", "7 jours"], ["m", "Mois en cours"], ["pm", "Mois précédent"], ["ytd", "Depuis le 1er sept."]];

let DATA = null, STORES = [], lastDay = null, firstDay = null, updated = "";
let scope = "ALL", period = "m", view = "obj";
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

const viewSeg = () => `<div class="seg" role="group" aria-label="Vue"><button data-v="obj" aria-pressed="${view === "obj"}">Objectifs (6 magasins)</button><button data-v="hist" aria-pressed="${view === "hist"}">2026 vs 2025 (4 magasins)</button></div>`;
function bindCommon() {
  document.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { view = b.dataset.v; if (view === "hist" && scope !== "ALL" && !HIST.includes(scope)) scope = "ALL"; render(); });
  document.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { period = b.dataset.p; render(); });
  document.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { scope = b.dataset.s; render(); });
  document.querySelectorAll("[data-store]").forEach(r => r.onclick = () => { scope = scope === r.dataset.store ? "ALL" : r.dataset.store; render(); });
  $("#logout").onclick = () => { try { sessionStorage.removeItem(PIN_KEY); } catch (e) {} DATA = null; loginView(); };
}
function render() {
  if (view === "hist") return renderHist();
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

  $("#app").innerHTML = `
  <div class="stack">
    <div class="filters">
      ${viewSeg()}
      <div class="seg" role="group" aria-label="Période">${PERIODS.map(p => `<button data-p="${p[0]}" aria-pressed="${p[0] === period}">${p[1]}</button>`).join("")}</div>
      <div class="seg" role="group" aria-label="Magasin"><button data-s="ALL" aria-pressed="${scope === "ALL"}">Groupe</button>${STORES.map(s => `<button data-s="${s.code}" aria-pressed="${scope === s.code}">${esc(s.name)}</button>`).join("")}</div>
    </div>
    <div class="stack" style="gap:4px"><p class="eyebrow">${esc(perName)} · du ${frDay(from)} au ${frDay(to)}</p><h2>${esc(scopeName)}</h2></div>

    <div class="kpis">
      <div class="card kpi"><span class="eyebrow">CA réalisé (HTVA)</span><b>${eur(A.real)}</b><span class="delta">${delta(N1.pct)} <span class="muted" style="font-weight:400">${n1Label}</span></span></div>
      <div class="card kpi"><span class="eyebrow">Écart vs objectif</span><b>${A.gap == null ? "—" : (A.gap >= 0 ? "+" : "−") + nf1.format(Math.abs(A.gap)) + " %"}</b><span class="delta">${delta(A.obj ? A.real - A.obj : null, "€").replace(/(\d),\d /, "$1 ")} <span class="muted" style="font-weight:400">objectif ${eur(A.obj)}</span></span></div>
      <div class="card kpi"><span class="eyebrow">Tickets</span><b>${int(A.tk)}</b>${n1Line(T1.tkPct)}</div>
      <div class="card kpi"><span class="eyebrow">Ticket moyen</span><b>${A.atv == null ? "—" : nf1.format(A.atv) + " €"}</b>${n1Line(T1.atvPct)}</div>
      <div class="card kpi"><span class="eyebrow">Tickets nommés</span><b>${pc(A.namedP)}</b><span class="muted" style="font-size:.85rem">dont 1er nommé ${pc(A.firstP)}</span></div>
    </div>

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
