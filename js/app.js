/* App d'audit manager : PIN magasin → 45 critères → questions ouvertes → remarques vocales → envoi. */
const SESSION_KEY = "neuhaus-audit-session-v2", DRAFT_KEY = "neuhaus-audit-draft-v2", AUDITOR_KEY = "neuhaus-auditor";

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const todayISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const frDate = iso => { const [y, m, d] = iso.split("-"); return d + "/" + m + "/" + y; };
const pct = x => x == null ? "—" : Math.round(x * 100) + "%";
const colorOf = k => ({ ok: "var(--ok)", warn: "var(--warn)", bad: "var(--bad)", na: "var(--na)" }[k]);
const num = v => { if (v == null) return null; const s = String(v).replace(/\s/g, "").replace(",", "."); if (s === "") return null; const n = Number(s); return isFinite(n) ? n : null; };
const MIC_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

/* ---------- état ---------- */
let SES = store.get(SESSION_KEY);   // {pin, code, name, lang}
let S = store.get(DRAFT_KEY);       // audit en cours
let view = SES ? "home" : "login";
const save = () => { if (S) store.set(DRAFT_KEY, S); };
const L = (fr, nl) => (S ? S.lang : SES && SES.lang) === "NL" ? nl : fr;

function newAudit(auditor, date) {
  const d = new Date(date + "T12:00:00");
  return {
    uid: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()),
    code: SES.code, name: SES.name, lang: SES.lang, auditor, date, week: isoWeek(d),
    answers: {}, remarks: {}, idx: 0,
    open: { nps: "", newc: "", exist: "", ca: "", caObj: "", other: "" }, voice: "",
    sent: false
  };
}

/* ---------- dictée (Web Speech API, si le navigateur la propose) ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, dictTarget = null;
function micBtn(target, big) {
  if (!SR) return "";
  if (big) return `<button class="bigmic" data-mic="${target}" aria-label="Dicter" aria-pressed="false">${MIC_SVG}</button>`;
  return `<button class="mic" type="button" data-mic="${target}" aria-pressed="false">${MIC_SVG}<span class="lbl">Dicter</span></button>`;
}
function paintMics() {
  document.querySelectorAll("[data-mic]").forEach(b => {
    const on = !!rec && b.dataset.mic === dictTarget;
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    const l = b.querySelector(".lbl"); if (l) l.textContent = on ? "Arrêter" : "Dicter";
  });
}
function stopDictation() { if (rec) { try { rec.stop(); } catch (e) {} } }
function toggleMic(target) {
  if (!SR) return;
  if (rec && dictTarget === target) { stopDictation(); return; }
  stopDictation();
  const r = new SR();
  r.lang = S && S.lang === "NL" ? "nl-BE" : "fr-BE";
  r.continuous = true; r.interimResults = true;
  r.onresult = ev => {
    const el = document.getElementById(target); if (!el) return;
    let interim = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const t = ev.results[i][0].transcript;
      if (ev.results[i].isFinal) { el.value = (el.value ? el.value.replace(/\s*$/, " ") : "") + t.trim(); el.dispatchEvent(new Event("input", { bubbles: true })); }
      else interim += t;
    }
    const p = document.getElementById(target + "-partial"); if (p) p.textContent = interim;
  };
  r.onerror = ev => { if (ev.error === "not-allowed") flash("Micro refusé : tu peux taper ou utiliser le micro du clavier.", "err"); };
  r.onend = () => { if (rec === r) { rec = null; dictTarget = null; } document.querySelectorAll(".partial").forEach(p => p.textContent = ""); paintMics(); };
  rec = r; dictTarget = target;
  try { r.start(); } catch (e) { rec = null; dictTarget = null; }
  paintMics();
}

let flashTimer;
function flash(msg, kind) { const n = $("#flash"); if (!n) return; n.className = "note " + (kind || ""); n.textContent = msg; n.hidden = false; clearTimeout(flashTimer); flashTimer = setTimeout(() => { n.hidden = true; }, 7000); }

/* ---------- rendu ---------- */
function render() {
  const app = $("#app");
  $("#hdrShop").textContent = SES ? SES.name + (S && ["q", "open", "voice", "sum"].includes(view) ? " · S" + S.week : "") : "";
  const showProg = S && ["q", "open", "voice"].includes(view);
  $("#progWrap").hidden = !showProg;
  if (showProg) { const done = Object.keys(S.answers).length; const extra = view === "open" ? 1 : view === "voice" ? 2 : 0; $("#prog").style.width = Math.round((done + extra) / (QS.length + 3) * 100) + "%"; }
  ({ login: vLogin, home: vHome, q: vQuestion, open: vOpen, voice: vVoice, sum: vSummary })[view](app);
  paintMics();
  window.scrollTo(0, 0);
}
function go(v) { stopDictation(); view = v; save(); render(); }

/* LOGIN */
function vLogin(app) {
  app.innerHTML = `
  <div class="stack">
    <div class="stack" style="gap:6px">
      <p class="eyebrow">Audit interne hebdomadaire · Wekelijkse interne audit</p>
      <h1>Mot de passe du magasin</h1>
      <p class="muted">Entre le mot de passe de ta boutique. · Geef het wachtwoord van je winkel in.</p>
    </div>
    <input id="pin" class="pin" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" placeholder="mot de passe">
    <button class="btn-primary btn-wide" id="go">Continuer · Doorgaan</button>
    <div id="flash" class="note" hidden></div>
  </div>`;
  const pin = $("#pin"); pin.focus();
  const submit = async () => {
    const v = pin.value.trim(); if (!v) return;
    $("#go").disabled = true; $("#go").textContent = "Vérification…";
    try {
      const r = await api("login", { pin: v });
      SES = { pin: v, code: r.store.code, name: r.store.name, lang: r.store.lang };
      store.set(SESSION_KEY, SES);
      if (S && S.code !== SES.code) { S = null; store.del(DRAFT_KEY); }
      go("home");
    } catch (e) { flash(e.message, "err"); $("#go").disabled = false; $("#go").textContent = "Continuer · Doorgaan"; }
  };
  $("#go").onclick = submit;
  pin.onkeydown = e => { if (e.key === "Enter") submit(); };
}

/* HOME */
function vHome(app) {
  const auditor = store.get(AUDITOR_KEY) || "";
  const draft = S && !S.sent ? S : null;
  const nl = SES.lang === "NL";
  app.innerHTML = `
  <div class="stack">
    <div class="stack" style="gap:6px">
      <p class="eyebrow">${nl ? "Wekelijkse interne audit" : "Audit interne hebdomadaire"}</p>
      <h1>${esc(SES.name)}</h1>
      <p class="muted">${nl ? "45 criteria in 7 categorieën. Conform = 2 ptn, Gedeeltelijk = 1 pt, Niet conform = 0 pt, N.v.t. telt niet mee." : "45 critères en 7 catégories. Conforme = 2 pts, Partiel = 1 pt, Non conforme = 0 pt, N/A exclu du calcul."}</p>
    </div>
    ${draft ? `<div class="card stack" style="gap:10px">
        <h3>${nl ? "Audit bezig" : "Audit en cours"} : ${nl ? "week" : "semaine"} ${draft.week}</h3>
        <p class="muted">${Object.keys(draft.answers).length} / ${QS.length} · ${frDate(draft.date)}</p>
        <div class="row"><button class="btn-primary" id="resume">${nl ? "Verdergaan" : "Reprendre"}</button><button id="discard" class="btn-ghost">${nl ? "Deze audit wissen" : "Abandonner cet audit"}</button></div>
        <p id="discardConfirm" hidden class="row"><span class="muted">${nl ? "De antwoorden worden gewist." : "Les réponses de cet audit seront effacées."}</span><button id="discardYes">${nl ? "Ja, wissen" : "Oui, effacer"}</button></p>
      </div>` : ""}
    <div class="row">
      <label class="f">${nl ? "Auditor / teamlid" : "Auditeur / membre de l'équipe"}<input id="auditor" value="${esc(auditor)}" placeholder="${nl ? "Je voornaam" : "Ton prénom"}" autocomplete="given-name"></label>
      <label class="f">${nl ? "Datum" : "Date de l'audit"}<input id="date" type="date" value="${todayISO()}"></label>
    </div>
    <p class="muted" id="weekInfo"></p>
    <button class="btn-primary btn-wide" id="start">${draft ? (nl ? "Nieuwe audit starten" : "Commencer un nouvel audit") : (nl ? "Audit starten" : "Commencer l'audit")}</button>
    <a class="card" href="facture.html" style="text-decoration:none;color:inherit"><b>${nl ? "Factuur aanvraag" : "Demande de facture"}</b><br><span class="muted">${nl ? "Een klant vraagt een factuur: vul het hier in." : "Un client demande une facture : remplis-la ici."}</span></a>
    <button class="link" id="logout" style="align-self:flex-start">${nl ? "Andere winkel / afmelden" : "Changer de magasin / se déconnecter"}</button>
    <div id="flash" class="note" hidden></div>
  </div>`;
  const wk = () => { const v = $("#date").value; if (v) $("#weekInfo").textContent = (nl ? "ISO-week " : "Semaine ISO ") + isoWeek(new Date(v + "T12:00:00")) + " · " + v.slice(0, 4); };
  wk(); $("#date").oninput = wk;
  let confirmReplace = false;
  $("#start").onclick = () => {
    const who = $("#auditor").value.trim();
    if (!who) { flash(nl ? "Vul je voornaam in." : "Indique ton prénom.", "err"); $("#auditor").focus(); return; }
    store.set(AUDITOR_KEY, who);
    if (draft && !confirmReplace) { confirmReplace = true; flash(nl ? "Er is al een audit bezig. Druk nogmaals om hem te vervangen." : "Un audit est déjà en cours. Appuie encore une fois pour le remplacer, ou sur « Reprendre ».", ""); return; }
    S = newAudit(who, $("#date").value || todayISO()); go("q");
  };
  $("#logout").onclick = () => { SES = null; store.del(SESSION_KEY); go("login"); };
  if (draft) {
    $("#resume").onclick = () => go(Object.keys(draft.answers).length >= QS.length ? "sum" : "q");
    $("#discard").onclick = () => { $("#discardConfirm").hidden = false; };
    $("#discardYes").onclick = () => { S = null; store.del(DRAFT_KEY); render(); };
  }
}

/* QUESTION */
function vQuestion(app) {
  const q = QS[S.idx], c = CATS[q.ci], cur = S.answers[q.n] || "";
  const first = QS.findIndex(x => x.ci === q.ci);
  const nl = S.lang === "NL";
  app.innerHTML = `
  <div class="stack">
    <div class="catjump" role="tablist">
      ${CATS.map((k, i) => { const done = QS.filter(x => x.ci === i && S.answers[x.n]).length; return `<button data-cat="${i}" class="${i === q.ci ? "cur" : ""}">${esc(L(k.fr, k.nl))} ${done}/${k.q.length}</button>`; }).join("")}
    </div>
    <div class="stack" style="gap:6px">
      <p class="eyebrow">${esc(L(c.fr, c.nl))} · ${S.idx - first + 1}/${c.q.length}</p>
      <p class="qnum">${nl ? "Criterium" : "Critère"} ${q.n} / ${QS.length}</p>
      <p class="qtext">${esc(L(q.fr, q.nl))}</p>
    </div>
    <div class="choices" role="group">
      ${["C", "P", "NC", "NA"].map(k => `<button class="choice" data-s="${k}" aria-pressed="${cur === k}">${esc(L(STATUS[k].fr, STATUS[k].nl))}<small>${STATUS[k].sub}</small></button>`).join("")}
    </div>
    <div class="stack" style="gap:6px">
      <div class="row" style="justify-content:space-between"><label for="rem" style="font-weight:500">${nl ? "Opmerking / actie" : "Remarque / action corrective"} <span class="muted">(${nl ? "optioneel" : "facultatif"})</span></label>${micBtn("rem")}</div>
      <textarea id="rem" placeholder="${nl ? "Wat loopt er mis en wat moet het team doen?" : "Qu'est-ce qui ne va pas, et que doit faire l'équipe ?"}">${esc(S.remarks[q.n] || "")}</textarea>
      <p class="partial" id="rem-partial"></p>
    </div>
    <div class="nav">
      <button id="prev" ${S.idx === 0 ? "disabled" : ""}>${nl ? "Vorige" : "Précédent"}</button>
      <button id="next" class="btn-primary">${S.idx === QS.length - 1 ? (nl ? "Open vragen" : "Questions ouvertes") : (nl ? "Volgende" : "Suivant")}</button>
    </div>
    <button class="btn-ghost" id="toSum">${nl ? "Samenvatting bekijken" : "Voir le résumé"}</button>
    <div id="flash" class="note" hidden></div>
  </div>`;
  const rem = $("#rem");
  rem.oninput = () => { const v = rem.value; if (v.trim()) S.remarks[q.n] = v; else delete S.remarks[q.n]; save(); };
  const advance = () => { stopDictation(); if (S.idx < QS.length - 1) { S.idx++; go("q"); } else go("open"); };
  app.querySelectorAll(".choice").forEach(b => b.onclick = () => {
    const k = b.dataset.s; S.answers[q.n] = k; save();
    app.querySelectorAll(".choice").forEach(x => x.setAttribute("aria-pressed", x === b));
    if ((k === "C" || k === "NA") && !rem.value.trim()) setTimeout(advance, 220); else rem.focus();
  });
  $("#prev").onclick = () => { if (S.idx > 0) { S.idx--; go("q"); } };
  $("#next").onclick = advance;
  $("#toSum").onclick = () => go("sum");
  app.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => { const i = +b.dataset.cat; const f = QS.findIndex(x => x.ci === i && !S.answers[x.n]); S.idx = f >= 0 ? f : QS.findIndex(x => x.ci === i); go("q"); });
  app.querySelectorAll("[data-mic]").forEach(b => b.onclick = () => toggleMic(b.dataset.mic));
  const cj = app.querySelector(".catjump .cur"); if (cj) cj.scrollIntoView({ inline: "center", block: "nearest" });
}

/* QUESTIONS OUVERTES */
function vOpen(app) {
  const o = S.open, nl = S.lang === "NL";
  app.innerHTML = `
  <div class="stack">
    <div class="stack" style="gap:6px">
      <p class="eyebrow">${nl ? "Open vragen" : "Questions ouvertes"}</p>
      <h2>Neuhaus Metrics</h2>
      <p class="muted">${nl ? "Alles is optioneel. Deze cijfers worden met de audit bewaard." : "Tout est facultatif. Ces chiffres sont enregistrés avec l'audit et repris dans le mail."}</p>
    </div>
    <div class="card stack">
      <div class="row">
        <label class="f">${nl ? "NPS van de week" : "NPS de la semaine"}<input id="o-nps" inputmode="decimal" value="${esc(o.nps)}"></label>
        <label class="f">${nl ? "Nieuwe klanten geregistreerd" : "Nouveaux clients enregistrés"}<input id="o-newc" inputmode="numeric" value="${esc(o.newc)}"></label>
        <label class="f">${nl ? "Bestaande klanten geregistreerd" : "Clients existants enregistrés"}<input id="o-exist" inputmode="numeric" value="${esc(o.exist)}"></label>
      </div>
      <div class="row">
        <label class="f">${nl ? "Omzet (€)" : "CA atteint (€)"}<input id="o-ca" inputmode="decimal" value="${esc(o.ca)}"></label>
        <label class="f">${nl ? "Omzetdoel (€)" : "Objectif CA (€)"}<input id="o-caObj" inputmode="decimal" value="${esc(o.caObj)}"></label>
      </div>
      <p class="muted" id="caPct"></p>
    </div>
    <div class="stack" style="gap:6px">
      <div class="row" style="justify-content:space-between"><label for="o-other" style="font-weight:500">${nl ? "Sterke punten, klantenfeedback, andere opmerkingen" : "Points forts, retours clients, autres remarques"}</label>${micBtn("o-other")}</div>
      <textarea id="o-other">${esc(o.other)}</textarea>
      <p class="partial" id="o-other-partial"></p>
    </div>
    <div class="nav"><button id="prev">${nl ? "Terug" : "Retour aux critères"}</button><button id="next" class="btn-primary">${nl ? "Gesproken opmerkingen" : "Remarques vocales"}</button></div>
    <div id="flash" class="note" hidden></div>
  </div>`;
  const caPct = () => { const a = num(S.open.ca), b = num(S.open.caObj); $("#caPct").textContent = (a != null && b) ? (nl ? "Doel bereikt voor " : "Objectif atteint à ") + Math.round(a / b * 100) + "%" : ""; };
  ["nps", "newc", "exist", "ca", "caObj", "other"].forEach(k => { const el = $("#o-" + k); el.oninput = () => { S.open[k] = el.value; save(); caPct(); }; });
  caPct();
  $("#prev").onclick = () => { S.idx = QS.length - 1; go("q"); };
  $("#next").onclick = () => go("voice");
  app.querySelectorAll("[data-mic]").forEach(b => b.onclick = () => toggleMic(b.dataset.mic));
}

/* REMARQUES VOCALES */
function vVoice(app) {
  const nl = S.lang === "NL";
  app.innerHTML = `
  <div class="stack">
    <div class="stack" style="gap:6px">
      <p class="eyebrow">${nl ? "Gesproken deel" : "Partie vocale"}</p>
      <h2>${nl ? "Je algemene opmerkingen" : "Tes remarques globales"}</h2>
      <p class="muted">${SR ? (nl ? "Druk op de micro en spreek vrij: algemene indruk, prioriteiten, complimenten." : "Appuie sur le micro et parle librement : impression générale, priorités, félicitations.") : (nl ? "Gebruik de micro van je toetsenbord om te dicteren, of typ je opmerkingen." : "Utilise le micro du clavier de ton téléphone pour dicter, ou tape tes remarques.")}</p>
    </div>
    ${SR ? `<div style="text-align:center">${micBtn("voice", true)}</div>` : ""}
    <textarea id="voice" style="min-height:180px">${esc(S.voice)}</textarea>
    <p class="partial" id="voice-partial"></p>
    <div class="nav"><button id="prev">${nl ? "Terug" : "Retour"}</button><button id="next" class="btn-primary">${nl ? "Resultaat bekijken" : "Voir le résultat"}</button></div>
    <div id="flash" class="note" hidden></div>
  </div>`;
  const t = $("#voice"); t.oninput = () => { S.voice = t.value; save(); };
  $("#prev").onclick = () => go("open");
  $("#next").onclick = () => go("sum");
  app.querySelectorAll("[data-mic]").forEach(b => b.onclick = () => toggleMic(b.dataset.mic));
}

/* RÉSUMÉ + ENVOI */
function vSummary(app) {
  const R = computeScore(S.answers), lv = scoreLevel(R.r), nl = S.lang === "NL";
  app.innerHTML = `
  <div class="stack">
    <div class="stack" style="gap:6px">
      <p class="eyebrow">${esc(S.name)} · ${nl ? "week" : "semaine"} ${S.week} · ${frDate(S.date)}</p>
      <h2>${nl ? "Score van de audit" : "Score de l'audit"}</h2>
    </div>
    <div class="card stack">
      <div class="score">
        <div class="ring" style="--p:${R.r == null ? 0 : Math.round(R.r * 100)};--c:${colorOf(lv.k)}"><div>${pct(R.r)}</div></div>
        <div class="stack" style="gap:6px">
          <span class="pill ${lv.k}" style="align-self:flex-start">${nl ? lv.nl : lv.fr}</span>
          <p><b>${R.P} / ${R.M}</b> <span class="muted">${nl ? "punten" : "points"}</span></p>
          <p class="muted">${R.nc.length} ${nl ? "niet conform" : "non conforme(s)"} · ${R.pa.length} ${nl ? "gedeeltelijk" : "partiel(s)"}</p>
        </div>
      </div>
      ${R.unanswered.length ? `<p class="note">${R.unanswered.length} ${nl ? "criteria zonder antwoord (tellen niet mee)." : "critère(s) sans réponse (non comptés)."} <button class="link" id="toFirstOpen">${nl ? "Aanvullen" : "Les compléter"}</button></p>` : ""}
      <div class="cats">
        ${R.cats.map(c => { const l = scoreLevel(c.r); return `<div class="cat"><b style="font-weight:500">${esc(L(CATS[c.ci].fr, CATS[c.ci].nl))}</b><span style="color:${colorOf(l.k)}">${pct(c.r)}</span><div class="track"><i style="width:${c.r == null ? 0 : Math.round(c.r * 100)}%;background:${colorOf(l.k)}"></i></div></div>`; }).join("")}
      </div>
    </div>
    ${(R.nc.length || R.pa.length) ? `<div class="card stack"><h3>${nl ? "Te verbeteren punten" : "Points à corriger"}</h3><ul class="issues">
      ${[...R.nc, ...R.pa].map(q => { const s = S.answers[q.n]; return `<li><span class="pill ${s === "NC" ? "bad" : "warn"}">${s === "NC" ? "NC" : "P"}</span><div><button class="link" data-goto="${q.n}" style="text-align:left">${q.n}. ${esc(L(q.fr, q.nl))}</button>${S.remarks[q.n] ? `<p class="rem">${esc(S.remarks[q.n])}</p>` : ""}</div></li>`; }).join("")}
    </ul></div>` : ""}
    <div class="card stack">
      ${S.sent
        ? `<p class="note ok">${nl ? "Audit verzonden: opgeslagen in de Google Sheet en samenvatting gemaild." : "Audit envoyé : enregistré dans le Google Sheet et récap envoyé par mail."}</p>
           <button class="btn-primary btn-wide" id="newAudit">${nl ? "Terug naar start" : "Retour à l'accueil"}</button>`
        : `<p class="muted">${nl ? "Bij verzending wordt de audit opgeslagen en wordt een samenvatting gemaild naar de winkel en naar Nicolas." : "À l'envoi, l'audit est enregistré et un récap est envoyé par mail au magasin et à Nicolas."}</p>
           <button class="btn-primary btn-wide" id="send">${nl ? "Audit verzenden" : "Envoyer l'audit"}</button>`}
    </div>
    ${S.sent ? "" : `<div class="nav"><button id="prev">${nl ? "Antwoorden aanpassen" : "Modifier les réponses"}</button><button id="toVoice">${nl ? "Opmerkingen" : "Remarques vocales"}</button></div>`}
    <div id="flash" class="note" hidden></div>
  </div>`;
  app.querySelectorAll("[data-goto]").forEach(b => b.onclick = () => { S.idx = +b.dataset.goto - 1; go("q"); });
  const tfo = $("#toFirstOpen"); if (tfo) tfo.onclick = () => { S.idx = QS.indexOf(R.unanswered[0]); go("q"); };
  if (S.sent) { $("#newAudit").onclick = () => { S = null; store.del(DRAFT_KEY); go("home"); }; return; }
  $("#prev").onclick = () => go("q");
  $("#toVoice").onclick = () => go("voice");
  $("#send").onclick = async () => {
    if (R.unanswered.length > 5) { flash(nl ? "Nog te veel criteria zonder antwoord." : "Encore trop de critères sans réponse : complète-les avant d'envoyer.", "err"); return; }
    const btn = $("#send"); btn.disabled = true; btn.textContent = nl ? "Verzenden…" : "Envoi en cours…";
    try {
      await api("submit", {
        pin: SES.pin,
        audit: { uid: S.uid, date: S.date, week: S.week, auditor: S.auditor, answers: S.answers, remarks: S.remarks, open: S.open, voice: S.voice }
      });
      S.sent = true; save(); render();
    } catch (e) {
      flash(e.message, "err"); btn.disabled = false; btn.textContent = nl ? "Opnieuw proberen" : "Réessayer l'envoi";
      if (/mot de passe|wachtwoord/i.test(e.message)) { SES = null; store.del(SESSION_KEY); }
    }
  };
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
render();
