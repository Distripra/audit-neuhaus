/* Demande de facture (magasins) : remplace le formulaire papier « Demande facturation / Factuur aanvraag ». */
const SESSION_KEY = "neuhaus-audit-session-v2", AUDITOR_KEY = "neuhaus-auditor", FDRAFT_KEY = "neuhaus-facture-draft-v1";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const todayISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
let SES = store.get(SESSION_KEY), photo = null, sentId = null;
const blank = () => ({ uid: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()), existing: false, date: todayISO(), email: "", company: "", vat: "", contact: "", phone: "", street: "", zip: "", city: "", paid: true, lang: SES && SES.lang === "NL" ? "NL" : "FR", ticket: "", amount: "", note: "" });
let F = store.get(FDRAFT_KEY);
const nl = () => SES && SES.lang === "NL";
const T = (fr, n) => nl() ? n : fr;

/* N° de TVA belge : 10 chiffres, les 2 derniers = 97 − (8 premiers mod 97). Les autres pays ne sont pas contrôlés. */
function checkVat(v) {
  const raw = String(v || "").toUpperCase().replace(/[\s.\-]/g, "");
  if (!raw) return { ok: null, clean: "" };
  const m = raw.match(/^(BE)?(\d{9,10})$/);
  if (!m) return /^[A-Z]{2}[A-Z0-9]{6,12}$/.test(raw) && !raw.startsWith("BE") ? { ok: null, clean: raw } : { ok: false, clean: raw };
  const d = m[2].padStart(10, "0");
  const ok = 97 - (parseInt(d.slice(0, 8), 10) % 97) === parseInt(d.slice(8), 10);
  return { ok, clean: "BE" + d };
}
function flash(msg, kind) { const n = $("#flash"); if (!n) return; n.className = "note " + (kind || ""); n.textContent = msg; n.hidden = false; n.scrollIntoView({ block: "nearest" }); }

function vLogin() {
  $("#app").innerHTML = `
  <div class="stack">
    <div class="stack" style="gap:6px"><p class="eyebrow">Demande de facture · Factuur aanvraag</p><h1>Mot de passe du magasin</h1>
    <p class="muted">Entre le mot de passe de ta boutique. · Geef het wachtwoord van je winkel in.</p></div>
    <input id="pin" class="pin" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" placeholder="mot de passe">
    <button class="btn-primary btn-wide" id="go">Continuer · Doorgaan</button>
    <div id="flash" class="note" hidden></div>
  </div>`;
  const submit = async () => {
    const v = $("#pin").value.trim(); if (!v) return;
    $("#go").disabled = true;
    try { const r = await api("login", { pin: v }); if (r.admin) throw new Error("Utilise le code du magasin, pas le code admin."); SES = { pin: v, code: r.store.code, name: r.store.name, lang: r.store.lang }; store.set(SESSION_KEY, SES); F = null; render(); }
    catch (e) { flash(e.message, "err"); $("#go").disabled = false; }
  };
  $("#go").onclick = submit; $("#pin").onkeydown = e => { if (e.key === "Enter") submit(); }; $("#pin").focus();
}

function vDone() {
  $("#app").innerHTML = `
  <div class="stack">
    <p class="eyebrow">${T("Demande envoyée", "Aanvraag verzonden")}</p>
    <h1>${T("C'est noté !", "Genoteerd!")}</h1>
    <p class="note ok">${T("La demande de facture a bien été transmise.", "De factuuraanvraag is goed doorgestuurd.")} ${sentId ? "N° " + esc(sentId) : ""}</p>
    <p class="muted">${T("Agrafe le ticket de caisse original et garde-le au magasin.", "Bewaar het originele kasticket in de winkel.")}</p>
    <button class="btn-primary btn-wide" id="again">${T("Nouvelle demande", "Nieuwe aanvraag")}</button>
    <a href="index.html">${T("Retour à l'audit", "Terug naar de audit")}</a>
  </div>`;
  $("#again").onclick = () => { sentId = null; render(); };
}

function render() {
  $("#hdrShop").textContent = SES ? SES.name : "";
  if (!SES) return vLogin();
  if (sentId) return vDone();
  if (!F) F = blank();
  const seller = store.get(AUDITOR_KEY) || "";
  const seg = (name, opts, cur) => `<div class="seg" role="group">${opts.map(o => `<button type="button" data-seg="${name}" data-v="${o[0]}" aria-pressed="${String(cur) === String(o[0])}">${o[1]}</button>`).join("")}</div>`;
  const inp = (k, label, attrs) => `<label class="f">${label}<input id="f-${k}" value="${esc(F[k])}" ${attrs || ""}></label>`;
  $("#app").innerHTML = `
  <div class="stack">
    <div class="stack" style="gap:6px"><p class="eyebrow">${T("Demande de facture", "Factuur aanvraag")} · ${esc(SES.name)}</p><h1>${T("Nouvelle demande", "Nieuwe aanvraag")}</h1></div>

    <div class="card stack">
      <h3>${T("Client", "Klant")}</h3>
      ${seg("existing", [["false", T("Nouveau client", "Nieuwe klant")], ["true", T("Client existant", "Bestaande klant")]], F.existing)}
      ${inp("company", T("Société *", "Firmanaam *"), 'autocomplete="organization"')}
      <label class="f">${T("N° TVA", "Btw-nr")}<input id="f-vat" value="${esc(F.vat)}" placeholder="BE 0123 456 789" autocapitalize="characters"></label>
      <p id="vatMsg" class="muted" style="font-size:.88rem;min-height:1.2em"></p>
      ${inp("email", T("E-mail (pour envoyer la facture)", "E-mail (om de factuur te sturen)"), 'type="email" inputmode="email" autocapitalize="none"')}
      <div id="more" class="stack" ${F.existing ? "hidden" : ""}>
        <div class="row">${inp("contact", "Contact")}${inp("phone", T("Tél. / GSM", "Tel. / gsm"), 'inputmode="tel"')}</div>
        ${inp("street", T("Rue + n°", "Straat + nr"))}
        <div class="row">${inp("zip", T("Code postal", "Postcode"), 'inputmode="numeric" style="max-width:140px"')}${inp("city", T("Ville", "Gemeente"))}</div>
      </div>
      <div class="row" style="justify-content:space-between"><span style="font-weight:500">${T("Langue de la facture", "Taal van de factuur")}</span>${seg("lang", [["FR", "FR"], ["NL", "NL"]], F.lang)}</div>
    </div>

    <div class="card stack">
      <h3>${T("Ticket de caisse", "Kasticket")}</h3>
      <div class="row">
        <label class="f">${T("Date du ticket", "Datum van het ticket")}<input id="f-date" type="date" value="${esc(F.date)}"></label>
        ${inp("amount", T("Montant TTC (€)", "Bedrag incl. btw (€)"), 'inputmode="decimal" placeholder="36,00"')}
      </div>
      ${inp("ticket", T("N° de ticket", "Ticketnummer"), 'placeholder="1736-010002…"')}
      <div class="row" style="justify-content:space-between"><span style="font-weight:500">${T("Déjà payé ?", "Al betaald?")}</span>${seg("paid", [["true", T("Oui", "Ja")], ["false", T("Non", "Neen")]], F.paid)}</div>
      <label class="f">${T("Photo du ticket de caisse *", "Foto van het kasticket *")}<input id="photo" type="file" accept="image/*" capture="environment"></label>
      <p id="photoMsg" class="muted" style="font-size:.88rem">${photo ? T("Photo ajoutée.", "Foto toegevoegd.") : T("Prends le ticket bien à plat, lisible en entier.", "Leg het ticket plat, volledig leesbaar.")}</p>
      <label class="f">${T("Remarque (facultatif)", "Opmerking (optioneel)")}<textarea id="f-note">${esc(F.note)}</textarea></label>
    </div>

    <label class="f">${T("Ton prénom", "Je voornaam")}<input id="seller" value="${esc(seller)}" autocomplete="given-name"></label>
    <button class="btn-primary btn-wide" id="send">${T("Envoyer la demande", "Aanvraag verzenden")}</button>
    <div class="row" style="justify-content:space-between"><a href="index.html">${T("Retour à l'audit", "Terug naar de audit")}</a><button class="link" id="reset">${T("Tout effacer", "Alles wissen")}</button></div>
    <div id="flash" class="note" hidden></div>
  </div>`;

  const save = () => store.set(FDRAFT_KEY, F);
  ["company", "vat", "email", "contact", "phone", "street", "zip", "city", "date", "amount", "ticket", "note"].forEach(k => { const el = $("#f-" + k); if (el) el.oninput = () => { F[k] = el.value; save(); if (k === "vat") vat(); }; });
  const vat = () => { const c = checkVat(F.vat), m = $("#vatMsg"); m.className = c.ok === false ? "down" : c.ok ? "up" : "muted"; m.style.fontSize = ".88rem";
    m.textContent = c.ok === false ? T("✗ Ce n° de TVA belge n'est pas valide : vérifie les chiffres avec le client.", "✗ Dit Belgische btw-nummer is niet geldig: controleer de cijfers met de klant.") : c.ok ? "✓ " + c.clean.replace(/^BE(\d{4})(\d{3})(\d{3})$/, "BE $1 $2 $3") : ""; };
  vat();
  document.querySelectorAll("[data-seg]").forEach(b => b.onclick = () => { const k = b.dataset.seg, v = b.dataset.v; F[k] = k === "lang" ? v : v === "true"; save(); render(); });
  $("#seller").oninput = () => store.set(AUDITOR_KEY, $("#seller").value.trim());
  $("#reset").onclick = () => { F = blank(); photo = null; save(); render(); };
  $("#photo").onchange = async ev => {
    const file = ev.target.files[0]; if (!file) return;
    try { photo = await shrink(file); $("#photoMsg").textContent = T("Photo ajoutée.", "Foto toegevoegd."); }
    catch (e) { photo = null; $("#photoMsg").textContent = T("Photo illisible : réessaie.", "Foto niet leesbaar: probeer opnieuw."); }
  };
  $("#send").onclick = async () => {
    const c = checkVat(F.vat);
    if (!F.company.trim()) return flash(T("Indique le nom de la société.", "Vul de firmanaam in."), "err");
    if (c.ok === false) return flash(T("Le n° de TVA n'est pas valide. Corrige-le ou efface-le.", "Het btw-nummer is niet geldig. Verbeter of wis het."), "err");
    if (!F.vat.trim() && !F.email.trim()) return flash(T("Indique au moins le n° de TVA ou l'e-mail du client.", "Vul minstens het btw-nummer of het e-mailadres in."), "err");
    if (F.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(F.email.trim())) return flash(T("L'adresse e-mail n'est pas valide.", "Het e-mailadres is niet geldig."), "err");
    if (!photo) return flash(T("Ajoute la photo du ticket de caisse.", "Voeg de foto van het kasticket toe."), "err");
    const btn = $("#send"); btn.disabled = true; btn.textContent = T("Envoi en cours…", "Verzenden…");
    try {
      const r = await api("invoiceRequest", { pin: SES.pin, request: Object.assign({}, F, { vat: c.clean, seller: $("#seller").value.trim(), photo }) });
      sentId = r.id || "✓"; F = null; photo = null; store.del(FDRAFT_KEY); render();
    } catch (e) { flash(e.message, "err"); btn.disabled = false; btn.textContent = T("Réessayer l'envoi", "Opnieuw proberen"); }
  };
}
/* réduit la photo (max 1600 px, JPEG) et renvoie le base64 sans préfixe */
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", .8).split(",")[1]); };
    img.onerror = rej; img.src = url;
  });
}
render();
