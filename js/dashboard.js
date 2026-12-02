/* Tableau de bord (code ADMIN) : vue des 7 magasins semaine par semaine. */
const PIN_KEY = "neuhaus-admin-pin";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = x => x == null || isNaN(x) ? "—" : Math.round(x * 100) + "%";
const frDate = iso => iso ? iso.split("-").reverse().join("/") : "";
let D = null, selected = null, nWeeks = 8;

function weekKey(iso) {           // "2026-W47" à partir d'une date ISO
  const d = new Date(iso + "T12:00:00");
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return t.getUTCFullYear() + "-W" + String(isoWeek(d)).padStart(2, "0");
}
function lastWeeks(n) {
  const out = [], d = new Date();
  for (let i = 0; i < n; i++) {
    const x = new Date(d); x.setDate(d.getDate() - 7 * i);
    const iso = x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
    out.unshift(weekKey(iso));
  }
  return out;
}
const cell = x => { const l = scoreLevel(x == null || isNaN(x) ? null : x); return `<span class="cell ${l.k}">${pct(x)}</span>`; };

function loginView(msg) {
  $("#app").innerHTML = `
  <div class="stack" style="max-width:420px">
    <p class="eyebrow">Accès réservé</p>
    <h1>Mot de passe administrateur</h1>
    <input id="pin" class="pin" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" placeholder="mot de passe">
    <button class="btn-primary btn-wide" id="go">Ouvrir le tableau de bord</button>
    <div id="flash" class="note err" ${msg ? "" : "hidden"}>${esc(msg || "")}</div>
  </div>`;
  const submit = () => { const v = $("#pin").value.trim(); if (v) load(v); };
  $("#go").onclick = submit; $("#pin").onkeydown = e => { if (e.key === "Enter") submit(); }; $("#pin").focus();
}

async function load(pin) {
  $("#app").innerHTML = `<p class="muted">Chargement des audits…</p>`;
  try {
    D = await api("dashboard", { pin });
    try { sessionStorage.setItem(PIN_KEY, pin); } catch (e) {}
    D.audits.forEach(a => { a.wk = a.date ? weekKey(a.date) : ""; });
    render();
  } catch (e) {
    try { sessionStorage.removeItem(PIN_KEY); } catch (x) {}
    loginView(e.message);
  }
}

function latestFor(code, wk) {
  const list = D.audits.filter(a => a.code === code && (!wk || a.wk === wk));
  return list.length ? list.reduce((x, y) => (y.date > x.date || (y.date === x.date && y.id > x.id)) ? y : x) : null;
}

function render() {
  const weeks = lastWeeks(nWeeks), cur = weeks[weeks.length - 1];
  const thisWeek = D.stores.map(s => latestFor(s.code, cur)).filter(Boolean);
  const avg = thisWeek.length ? thisWeek.reduce((x, a) => x + (a.score || 0), 0) / thisWeek.length : null;
  const worst = thisWeek.slice().sort((a, b) => (a.score ?? 1) - (b.score ?? 1))[0];
  const ncWeek = thisWeek.reduce((x, a) => x + a.nc, 0);
  const missing = D.stores.filter(s => !latestFor(s.code, cur)).map(s => s.name);
  $("#hdr").textContent = "Semaine " + cur.split("-W")[1];

  $("#app").innerHTML = `
  <div class="stack">
    <div class="kpis">
      <div class="card kpi"><span class="eyebrow">Audits cette semaine</span><b>${thisWeek.length} / ${D.stores.length}</b><span class="muted" style="font-size:.85rem">${missing.length ? "Manquent : " + esc(missing.join(", ")) : "Tous les magasins sont faits"}</span></div>
      <div class="card kpi"><span class="eyebrow">Score moyen</span><b>${pct(avg)}</b><span class="muted" style="font-size:.85rem">sur les audits de la semaine</span></div>
      <div class="card kpi"><span class="eyebrow">Score le plus bas</span><b>${worst ? pct(worst.score) : "—"}</b><span class="muted" style="font-size:.85rem">${worst ? esc(worst.name) : "—"}</span></div>
      <div class="card kpi"><span class="eyebrow">Non-conformités</span><b>${ncWeek}</b><span class="muted" style="font-size:.85rem">cette semaine, tous magasins</span></div>
    </div>

    <div class="card stack">
      <div class="row" style="justify-content:space-between">
        <h3>Score par magasin et par semaine</h3>
        <label class="row" style="gap:6px;font-size:.9rem">Afficher
          <select id="nw" style="width:auto;padding:6px 10px">${[4, 8, 12, 26].map(n => `<option ${n === nWeeks ? "selected" : ""} value="${n}">${n} semaines</option>`).join("")}</select></label>
      </div>
      <div class="tbl"><table>
        <thead><tr><th>Magasin</th>${weeks.map(w => `<th class="n">S${w.split("-W")[1]}</th>`).join("")}</tr></thead>
        <tbody>${D.stores.map(s => `<tr><td><button class="link" data-store="${esc(s.code)}">${esc(s.name)}</button></td>${weeks.map(w => { const a = latestFor(s.code, w); return `<td class="n">${a ? cell(a.score) : '<span class="cell na">—</span>'}</td>`; }).join("")}</tr>`).join("")}</tbody>
      </table></div>
      <p class="muted" style="font-size:.85rem">Vert ≥ 90 %, orange 70–89 %, rouge &lt; 70 %. Clique sur un magasin pour voir son dernier audit.</p>
    </div>

    <div class="card stack">
      <h3>Moyenne par catégorie (${nWeeks} dernières semaines)</h3>
      <div class="tbl"><table>
        <thead><tr><th>Magasin</th>${D.categories.map(c => `<th class="n">${esc(c.replace(" du magasin", "").replace(" Neuhaus", "").replace("Contrôle produits", "Produits"))}</th>`).join("")}</tr></thead>
        <tbody>${D.stores.map(s => {
          const list = D.audits.filter(a => a.code === s.code && weeks.includes(a.wk));
          return `<tr><td>${esc(s.name)}</td>${D.categories.map((c, i) => { const v = list.map(a => a.cats[i]).filter(x => x != null && !isNaN(x)); return `<td class="n">${v.length ? cell(v.reduce((x, y) => x + y, 0) / v.length) : '<span class="cell na">—</span>'}</td>`; }).join("")}</tr>`;
        }).join("")}</tbody>
      </table></div>
    </div>

    <div id="detail"></div>

    <div class="card stack">
      <h3>Derniers audits reçus</h3>
      <div class="tbl"><table>
        <thead><tr><th>Date</th><th>Magasin</th><th>Auditeur</th><th class="n">Score</th><th class="n">NC</th><th class="n">Partiels</th><th class="n">NPS</th><th class="n">CA / objectif</th></tr></thead>
        <tbody>${D.audits.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 25).map(a => `<tr>
          <td>${frDate(a.date)}</td><td><button class="link" data-audit="${esc(a.id)}">${esc(a.name)}</button></td><td>${esc(a.auditor)}</td>
          <td class="n">${cell(a.score)}</td><td class="n">${a.nc}</td><td class="n">${a.pa}</td><td class="n">${esc(a.nps)}</td>
          <td class="n">${a.ca !== "" && a.caObj ? Math.round(Number(a.ca) / Number(a.caObj) * 100) + "%" : "—"}</td></tr>`).join("")}</tbody>
      </table></div>
    </div>
    <p><a href="ventes.html">Ventes des magasins</a> · <a href="facturation.html">Demandes de facture</a> · <button class="link" id="logout">Se déconnecter</button></p>
  </div>`;
  $("#nw").onchange = e => { nWeeks = +e.target.value; render(); };
  document.querySelectorAll("[data-store]").forEach(b => b.onclick = () => showAudit(latestFor(b.dataset.store)));
  document.querySelectorAll("[data-audit]").forEach(b => b.onclick = () => showAudit(D.audits.find(a => a.id === b.dataset.audit)));
  $("#logout").onclick = () => { try { sessionStorage.removeItem(PIN_KEY); } catch (e) {} D = null; loginView(); };
  if (selected) showAudit(D.audits.find(a => a.id === selected), true);
}

function showAudit(a, quiet) {
  const box = $("#detail");
  if (!a) { box.innerHTML = `<div class="card"><p class="muted">Aucun audit pour ce magasin.</p></div>`; return; }
  selected = a.id;
  const iss = (D.issues[a.id] || []).sort((x, y) => (x.status === y.status ? x.n - y.n : x.status === "Non conforme" ? -1 : 1));
  const hist = D.audits.filter(x => x.code === a.code).sort((x, y) => x.date.localeCompare(y.date)).slice(-12);
  box.innerHTML = `
  <div class="card stack">
    <div class="row" style="justify-content:space-between">
      <div class="stack" style="gap:4px"><p class="eyebrow">${esc(a.name)} · semaine ${a.week} · ${frDate(a.date)}</p><h3>Audit par ${esc(a.auditor || "—")} : ${pct(a.score)}</h3></div>
      <span class="pill ${scoreLevel(a.score).k}">${esc(a.status)}</span>
    </div>
    <div class="cats">${D.categories.map((c, i) => { const l = scoreLevel(a.cats[i]); const col = { ok: "var(--ok)", warn: "var(--warn)", bad: "var(--bad)", na: "var(--na)" }[l.k]; return `<div class="cat"><b style="font-weight:500">${esc(c)}</b><span style="color:${col}">${pct(a.cats[i])}</span><div class="track"><i style="width:${a.cats[i] == null ? 0 : Math.round(a.cats[i] * 100)}%;background:${col}"></i></div></div>`; }).join("")}</div>
    ${iss.length ? `<h3 style="margin-top:6px">Points à corriger</h3><ul class="issues">${iss.map(x => `<li><span class="pill ${x.status === "Non conforme" ? "bad" : "warn"}">${x.status === "Non conforme" ? "NC" : "P"}</span><div><b style="font-weight:500">${x.n}. ${esc(x.crit)}</b><p class="rem">${esc(x.cat)}${x.remark ? " · " + esc(x.remark) : ""}</p></div></li>`).join("")}</ul>` : `<p class="note ok">Aucun point non conforme ou partiel.</p>`}
    ${a.voice ? `<div class="stack" style="gap:4px"><b>Remarques de l'auditeur</b><p style="white-space:pre-wrap">${esc(a.voice)}</p></div>` : ""}
    ${a.other ? `<div class="stack" style="gap:4px"><b>Points forts / autres remarques</b><p style="white-space:pre-wrap">${esc(a.other)}</p></div>` : ""}
    <p class="muted">NPS ${esc(a.nps || "—")} · nouveaux clients ${esc(a.newc || "—")} · clients existants ${esc(a.exist || "—")} · CA ${esc(a.ca || "—")} € / objectif ${esc(a.caObj || "—")} €</p>
    ${hist.length > 1 ? `<div class="stack" style="gap:6px"><b>Historique</b><div class="row">${hist.map(h => `<span title="${frDate(h.date)}">S${h.week} ${cell(h.score)}</span>`).join("")}</div></div>` : ""}
  </div>`;
  if (!quiet) box.scrollIntoView({ behavior: "smooth", block: "start" });
}

let saved = null; try { saved = sessionStorage.getItem(PIN_KEY); } catch (e) {}
if (saved) load(saved); else loginView();
