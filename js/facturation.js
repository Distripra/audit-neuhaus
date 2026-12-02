/* Suivi des demandes de facture (code ADMIN). */
const PIN_KEY = "neuhaus-admin-pin";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const eur = v => v === "" || v == null || isNaN(v) ? "—" : new Intl.NumberFormat("fr-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) + " €";
const frDate = iso => iso ? iso.slice(0, 10).split("-").reverse().join("/") : "";
const KIND = { "Reçue": "warn", "Vérifiée": "na", "Facturée": "ok", "Envoyée au client": "ok", "Annulée": "bad" };
const ICON = { "Reçue": "● ", "Vérifiée": "◐ ", "Facturée": "✓ ", "Envoyée au client": "✓✓ ", "Annulée": "✗ " };
let D = null, pin = null, filter = "open", openId = null;

function loginView(msg) {
  $("#app").innerHTML = `<div class="stack" style="max-width:420px"><p class="eyebrow">Accès réservé</p><h1>Mot de passe administrateur</h1>
    <input id="pin" class="pin" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" placeholder="mot de passe"><button class="btn-primary btn-wide" id="go">Voir les demandes</button>
    <div class="note err" ${msg ? "" : "hidden"}>${esc(msg || "")}</div></div>`;
  const submit = () => { const v = $("#pin").value.trim(); if (v) load(v); };
  $("#go").onclick = submit; $("#pin").onkeydown = e => { if (e.key === "Enter") submit(); }; $("#pin").focus();
}
async function load(p) {
  $("#app").innerHTML = `<p class="muted">Chargement…</p>`;
  try { D = await api("invoiceList", { pin: p }); pin = p; try { sessionStorage.setItem(PIN_KEY, p); } catch (e) {} render(); }
  catch (e) { try { sessionStorage.removeItem(PIN_KEY); } catch (x) {} loginView(e.message); }
}
function render() {
  const all = D.items.slice().reverse();
  const isOpen = x => x.status === "Reçue" || x.status === "Vérifiée";
  const list = all.filter(x => filter === "all" ? true : filter === "open" ? isOpen(x) : !isOpen(x));
  const n = s => all.filter(x => x.status === s).length;
  $("#hdr").textContent = all.filter(isOpen).length + " à traiter";
  $("#app").innerHTML = `
  <div class="stack">
    <div class="kpis">
      <div class="card kpi"><span class="eyebrow">Reçues</span><b>${n("Reçue")}</b><span class="muted" style="font-size:.85rem">à vérifier</span></div>
      <div class="card kpi"><span class="eyebrow">Vérifiées</span><b>${n("Vérifiée")}</b><span class="muted" style="font-size:.85rem">à facturer</span></div>
      <div class="card kpi"><span class="eyebrow">Facturées</span><b>${n("Facturée")}</b><span class="muted" style="font-size:.85rem">à envoyer au client</span></div>
      <div class="card kpi"><span class="eyebrow">Envoyées</span><b>${n("Envoyée au client")}</b><span class="muted" style="font-size:.85rem">terminées</span></div>
    </div>
    <div class="seg">${[["open", "À traiter"], ["done", "Terminées"], ["all", "Toutes"]].map(f => `<button data-f="${f[0]}" aria-pressed="${filter === f[0]}">${f[1]}</button>`).join("")}</div>
    ${list.length ? "" : `<p class="note">Aucune demande dans cette vue.</p>`}
    ${list.map(x => `
    <div class="card stack" style="gap:10px">
      <div class="row" style="justify-content:space-between">
        <div class="stack" style="gap:2px"><p class="eyebrow">${esc(x.store)} · reçue le ${frDate(x.received)}${x.seller ? " · " + esc(x.seller) : ""}</p><h3>${esc(x.company)}</h3></div>
        <span class="pill ${KIND[x.status] || "na"}">${ICON[x.status] || ""}${esc(x.status)}</span>
      </div>
      <p><b>${eur(x.amount === "" ? NaN : Number(x.amount))}</b> TTC · ticket ${esc(x.ticket || "—")} du ${frDate(x.date)} · ${x.paid === "Oui" ? "payé" : "<b>non payé</b>"} · facture en ${esc(x.lang)} · client ${esc(x.client.toLowerCase())}</p>
      <p class="muted">TVA ${esc(x.vat || "—")} · ${esc(x.email || "pas d'e-mail")}${x.contact ? " · " + esc(x.contact) : ""}${x.phone ? " · " + esc(x.phone) : ""}${x.street ? "<br>" + esc(x.street) + ", " + esc(x.zip) + " " + esc(x.city) : ""}</p>
      ${x.note ? `<p class="note">${esc(x.note)}</p>` : ""}
      ${openId === x.id ? `
      <div class="row">
        <label class="f">Statut<select id="e-status">${D.statuses.map(s => `<option ${s === x.status ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>
        <label class="f">N° de facture<input id="e-no" value="${esc(x.invoiceNo)}"></label>
      </div>
      <label class="f">Note interne<input id="e-int" value="${esc(x.internal)}"></label>
      <div class="row"><button class="btn-primary" data-save="${esc(x.id)}">Enregistrer</button><button class="btn-ghost" data-cancel>Annuler</button><span class="muted" id="e-msg"></span></div>`
      : `<div class="row" style="justify-content:space-between"><span class="muted" style="font-size:.88rem">${esc(x.id)}${x.invoiceNo ? " · facture " + esc(x.invoiceNo) : ""}${x.internal ? " · " + esc(x.internal) : ""}</span><button data-edit="${esc(x.id)}">Mettre à jour</button></div>`}
    </div>`).join("")}
    <p class="muted" style="font-size:.85rem">La photo du ticket arrive par mail avec chaque demande (objet « Demande de facture »). Les demandes sont dans l'onglet « Demandes facturation » du Sheet des audits. <a href="ventes.html">Ventes</a> · <a href="dashboard.html">Audits</a> · <button class="link" id="logout">Se déconnecter</button></p>
  </div>`;
  document.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { filter = b.dataset.f; openId = null; render(); });
  document.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => { openId = b.dataset.edit; render(); });
  const c = document.querySelector("[data-cancel]"); if (c) c.onclick = () => { openId = null; render(); };
  const s = document.querySelector("[data-save]"); if (s) s.onclick = async () => {
    const it = D.items.find(x => x.id === s.dataset.save), st = $("#e-status").value, no = $("#e-no").value.trim(), int = $("#e-int").value.trim();
    s.disabled = true; $("#e-msg").textContent = "Enregistrement…";
    try { await api("invoiceStatus", { pin, id: it.id, status: st, invoiceNo: no, internal: int }); it.status = st; it.invoiceNo = no; it.internal = int; openId = null; render(); }
    catch (e) { $("#e-msg").textContent = e.message; s.disabled = false; }
  };
  $("#logout").onclick = () => { try { sessionStorage.removeItem(PIN_KEY); } catch (e) {} D = null; loginView(); };
}
let saved = null; try { saved = sessionStorage.getItem(PIN_KEY); } catch (e) {}
if (saved) load(saved); else loginView();
