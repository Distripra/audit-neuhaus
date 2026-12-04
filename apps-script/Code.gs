/* FICHIER GÉNÉRÉ par build-apps-script.sh – ne pas modifier à la main. */
/* Questionnaire d'audit Neuhaus – repris à l'identique de l'outil « Audit Magasins Neuhaus » (45 critères, 7 catégories). */
const CATS = [
  {fr:"Extérieur du magasin", nl:"Buitenkant van de winkel", q:[
    ["Façade et enseigne propres et bien éclairées","Gevel en uithangbord proper en goed verlicht"],
    ["Vitrine extérieure attractive, sans poussière ni traces","Aantrekkelijke etalage, zonder stof of vlekken"],
    ["Abords du magasin propres (trottoir, entrée, seuil)","Omgeving van de winkel proper (stoep, ingang, drempel)"],
    ["Porte d'entrée propre, vitrée nette et fonctionnelle","Propere ingangsdeur, net glas en goed functionerend"],
    ["Signalétique / PLV extérieure conforme et en bon état","Buitensignalisatie / PLV conform en in goede staat"],
    ["Éclairage extérieur fonctionnel en soirée","Buitenverlichting functioneel 's avonds"]]},
  {fr:"Propreté & hygiène", nl:"Netheid & hygiëne", q:[
    ["Sols propres, sans traces ni déchets","Propere vloeren, zonder vlekken of afval"],
    ["Vitrines intérieures sans poussière ni traces de doigts","Binnenvitrines zonder stof of vingerafdrukken"],
    ["Comptoirs et présentoirs nettoyés","Toonbanken en displays gereinigd"],
    ["Réserve / arrière-boutique rangée et propre","Magazijn / achterwinkel opgeruimd en proper"],
    ["Toilettes propres et approvisionnées (si applicable)","Toiletten proper en aangevuld (indien van toepassing)"],
    ["Port des gants / pinces / ustensiles pour manipuler les produits","Dragen van handschoenen / tangen / gerei bij het hanteren van producten"],
    ["Poubelles vidées, absence d'odeurs désagréables","Vuilnisbakken geleegd, geen onaangename geuren"]]},
  {fr:"Merchandising Neuhaus", nl:"Neuhaus merchandising", q:[
    ["Vitrine conforme au guideline merchandising Neuhaus en vigueur","Etalage conform de geldende Neuhaus-merchandisingrichtlijn"],
    ["Planogramme respecté (emplacement des produits selon le guide)","Planogram gerespecteerd (plaatsing van producten volgens de gids)"],
    ["Présentation saisonnière conforme aux directives Neuhaus","Seizoenspresentatie conform de Neuhaus-richtlijnen"],
    ["Étiquetage clair et conforme (nom, prix, allergènes)","Duidelijke en conforme etikettering (naam, prijs, allergenen)"],
    ["Présentoirs bien garnis, non surchargés","Displays goed gevuld, niet overladen"],
    ["PLV officielles Neuhaus utilisées (aucune PLV non autorisée)","Officiële Neuhaus-PLV gebruikt (geen niet-toegelaten PLV)"],
    ["Rubans, emballages et finitions conformes aux standards","Linten, verpakkingen en afwerking conform de standaarden"],
    ["Rotation des produits respectée (FIFO)","Rotatie van producten gerespecteerd (FIFO)"]]},
  {fr:"Ambiance magasin", nl:"Winkelsfeer", q:[
    ["Éclairage intérieur chaleureux et conforme","Warme en conforme binnenverlichting"],
    ["Température agréable en magasin","Aangename temperatuur in de winkel"],
    ["Ambiance sonore conforme (musique, volume)","Conform geluidssfeer (muziek, volume)"],
    ["Absence d'odeurs désagréables","Geen onaangename geuren"],
    ["Décoration adaptée à la saison en cours","Decoratie aangepast aan het huidige seizoen"]]},
  {fr:"Tenue des équipes", nl:"Kledij van het team", q:[
    ["Pantalon ou jupe noire porté(e)","Zwarte broek of rok gedragen"],
    ["Chaussures noires portées","Zwarte schoenen gedragen"],
    ["Chemisier beige ou chemise blanche porté(e)","Beige blouse of wit hemd gedragen"],
    ["Tablier marron Neuhaus porté","Bruin Neuhaus-schort gedragen"],
    ["Écharpe marron/rose portée (tenue femme)","Bruine/roze sjaal gedragen (dameskledij)"],
    ["Tenue propre et repassée, badge/prénom visible","Propere en gestreken kledij, badge/voornaam zichtbaar"]]},
  {fr:"Expérience client", nl:"Klantenervaring", q:[
    ["Accueil souriant, contact visuel, ton avenant","Vriendelijk onthaal, oogcontact, vriendelijke toon"],
    ["Personnel disponible, prend l'initiative d'aider le client","Personeel beschikbaar, neemt initiatief om de klant te helpen"],
    ["Questions posées pour cerner les besoins du client","Vragen gesteld om de behoeften van de klant te begrijpen"],
    ["Informations données sur la marque / les produits","Informatie gegeven over het merk / de producten"],
    ["Dégustation proposée en boutique (si autorisée)","Degustatie aangeboden in de winkel (indien toegelaten)"],
    ["Vente additionnelle / complémentaire proposée","Bijkomende / aanvullende verkoop voorgesteld"],
    ["Prise de congé personnalisée, client invité à revenir","Persoonlijk afscheid, klant uitgenodigd om terug te komen"]]},
  {fr:"Contrôle produits & stocks", nl:"Controle producten & voorraad", q:[
    ["Produits frais, emballages en bon état","Verse producten, verpakkingen in goede staat"],
    ["Aucun produit endommagé ou défraîchi en rayon","Geen beschadigde of verouderde producten in het schap"],
    ["Stock en réserve rangé et organisé","Voorraad in het magazijn geordend en opgeruimd"],
    ["Niveaux de stock suffisants (pas de rupture visible)","Voldoende voorraadniveaus (geen zichtbare tekorten)"],
    ["Contrôle des dates de péremption effectué","Controle van vervaldatums uitgevoerd"],
    ["Produits périmés / proches péremption retirés de la vente","Vervallen producten / producten met naderende vervaldatum uit de verkoop gehaald"]]}
];
const QS = [];
CATS.forEach((c, ci) => c.q.forEach(([fr, nl]) => QS.push({ n: QS.length + 1, ci, fr, nl })));

const STATUS = {
  C:  { pts: 2,    fr: "Conforme",     nl: "Conform",              sub: "2 pts" },
  P:  { pts: 1,    fr: "Partiel",      nl: "Gedeeltelijk conform", sub: "1 pt"  },
  NC: { pts: 0,    fr: "Non conforme", nl: "Niet conform",         sub: "0 pt"  },
  NA: { pts: null, fr: "N/A",          nl: "N.v.t.",               sub: "exclu" }
};

/* Score : Conforme 2 pts, Partiel 1, Non conforme 0, N/A exclu. */
function computeScore(answers) {
  const cats = CATS.map((c, ci) => {
    let p = 0, m = 0;
    QS.filter(q => q.ci === ci).forEach(q => {
      const s = answers[q.n];
      if (s && s !== "NA") { p += STATUS[s].pts; m += 2; }
    });
    return { ci, p, m, r: m ? p / m : null };
  });
  const P = cats.reduce((x, c) => x + c.p, 0), M = cats.reduce((x, c) => x + c.m, 0);
  return {
    cats, P, M, r: M ? P / M : null,
    nc: QS.filter(q => answers[q.n] === "NC"),
    pa: QS.filter(q => answers[q.n] === "P"),
    unanswered: QS.filter(q => !answers[q.n])
  };
}

function scoreLevel(x) {
  if (x == null) return { k: "na", fr: "N/A", nl: "N.v.t." };
  if (x >= 0.9) return { k: "ok", fr: "✓ Bien", nl: "✓ Goed" };
  if (x >= 0.7) return { k: "warn", fr: "⚠ Moyen", nl: "⚠ Gemiddeld" };
  return { k: "bad", fr: "✗ Critique", nl: "✗ Kritiek" };
}

function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y) / 864e5 + 1) / 7);
}


/* =====================================================================
   Partie serveur de l'app d'audit Neuhaus (Google Apps Script).
   Fichier à coller dans : Google Sheet « Neuhaus - Audits magasins 2026 (app) »
   → Extensions → Apps Script → Code.gs  (voir INSTALLATION.md).
   Le questionnaire ci-dessus est identique à celui de l'app (js/questionnaire.js) :
   les scores sont recalculés ici, côté serveur.
   ===================================================================== */

const APP_URL = "https://distripra.github.io/audit-neuhaus/";
const PROJECTION_ID = "1Ds_Q_5kyCkfYRQg1dRTLMl8FY2EvC_n0yF9SLQFcO1c";   // Google Sheet « Projection CA 2026-2027 v2 »
const SALES_TABS = [["ELSENE", "Université"], ["BASCULE", "Bascule"], ["STOCKEL", "Stockel"], ["MECHELEN", "Mechelen"], ["WEMMEL", "Wemmel"], ["BRASSCHAAT", "Brasschaat"]];
const MAX_FAILS = 15;            // essais de PIN erronés tolérés par tranche de 10 min

function doGet() {
  return json_({ ok: true, app: "audit-neuhaus", hint: "Utiliser POST." });
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    switch (req.action) {
      case "login":     return json_(login_(req));
      case "submit":    return json_(submit_(req));
      case "dashboard": return json_(dashboard_(req));
      case "sales":     return json_(sales_(req));
      case "invoiceRequest": return json_(invoiceRequest_(req));
      case "invoiceList":    return json_(invoiceList_(req));
      case "invoiceStatus":  return json_(invoiceStatus_(req));
      default:          return json_({ ok: false, error: "Action inconnue." });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- magasins & PIN (onglet « Magasins » : Code | Magasin | Langue | Email | Copie | PIN) ---------- */
function stores_() {
  const sh = SpreadsheetApp.getActive().getSheetByName("Magasins");
  const v = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 6).getValues();
  return v.filter(r => r[0]).map(r => ({
    code: String(r[0]).trim(), name: String(r[1]).trim(), lang: String(r[2]).trim() || "FR",
    email: String(r[3]).trim(), cc: String(r[4]).trim(), pin: String(r[5]).trim()
  }));
}

function checkPin_(pin, adminOnly) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get("pinFails") || 0);
  if (fails >= MAX_FAILS) throw new Error("Trop d'essais. Réessaie dans 10 minutes. · Te veel pogingen, probeer over 10 minuten opnieuw.");
  const norm = v => String(v || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");   // sans majuscules ni accents
  pin = norm(pin);
  const s = pin ? stores_().find(x => x.pin && norm(x.pin) === pin) : null;
  if (!s || (adminOnly && s.code !== "ADMIN")) {
    cache.put("pinFails", String(fails + 1), 600);
    Utilities.sleep(700);
    throw new Error("Mot de passe incorrect. · Verkeerd wachtwoord.");
  }
  return s;
}

function login_(req) {
  const s = checkPin_(req.pin, false);
  if (s.code === "ADMIN") return { ok: true, admin: true, store: { code: "ADMIN", name: "Admin", lang: "FR" } };
  return { ok: true, store: { code: s.code, name: s.name, lang: s.lang } };
}

/* ---------- enregistrement d'un audit ---------- */
function submit_(req) {
  const s = checkPin_(req.pin, false);
  if (s.code === "ADMIN") throw new Error("Le code admin sert au tableau de bord, pas aux audits.");
  const a = req.audit || {};
  if (!a.uid || !a.date || !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) throw new Error("Audit incomplet (date manquante).");
  const answers = {};
  QS.forEach(q => { const v = a.answers && a.answers[q.n]; if (STATUS[v]) answers[q.n] = v; });
  const remarks = {};
  QS.forEach(q => { const v = a.remarks && a.remarks[q.n]; if (v) remarks[q.n] = String(v).slice(0, 1000); });
  const o = a.open || {};
  const txt = v => String(v == null ? "" : v).slice(0, 4000);
  const n = v => { const x = Number(String(v == null ? "" : v).replace(/\s/g, "").replace(",", ".")); return String(v == null ? "" : v).trim() !== "" && isFinite(x) ? x : ""; };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const shA = ss.getSheetByName("Audits"), shD = ss.getSheetByName("Détail");
    ensureUidColumn_(shA);
    // déjà reçu ? (double envoi)
    const last = shA.getLastRow();
    if (last > 1) {
      const uids = shA.getRange(2, 28, last - 1, 1).getValues().map(r => r[0]);
      if (uids.indexOf(a.uid) >= 0) return { ok: true, duplicate: true };
    }
    const d = new Date(a.date + "T12:00:00");
    const week = isoWeek(d);
    const R = computeScore(answers);
    const lv = scoreLevel(R.r);
    const now = new Date();
    const id = s.code + "_S" + week + "_" + a.date.replace(/-/g, "") + "-" + Utilities.formatDate(now, "Europe/Brussels", "HHmm");
    const auditor = txt(a.auditor).slice(0, 80);
    const recipients = [s.email || "", s.cc || ""].filter(Boolean).join(", ");
    shA.appendRow([id, d, week, s.name, s.code, auditor, R.r == null ? "" : R.r, R.P, R.M,
      ...R.cats.map(c => c.r == null ? "" : c.r), lv.fr, R.nc.length, R.pa.length,
      n(o.nps), n(o.newc), n(o.exist), n(o.ca), n(o.caObj), txt(o.other), txt(a.voice), recipients, a.uid]);
    const detail = QS.map(q => {
      const st = answers[q.n];
      return [id, d, week, s.code, s.name, CATS[q.ci].fr, q.n, q.fr, st ? STATUS[st].fr : "Sans réponse",
        st && st !== "NA" ? STATUS[st].pts : "", st && st !== "NA" ? 2 : "", remarks[q.n] || ""];
    });
    shD.getRange(shD.getLastRow() + 1, 1, detail.length, detail[0].length).setValues(detail);

    sendRecap_(s, { id, date: a.date, week, auditor, answers, remarks, open: o, voice: txt(a.voice) }, R);
    return { ok: true, id, score: R.r };
  } finally {
    lock.releaseLock();
  }
}

function ensureUidColumn_(sh) {
  if (sh.getMaxColumns() < 28) sh.insertColumnsAfter(sh.getMaxColumns(), 28 - sh.getMaxColumns());
  if (!sh.getRange(1, 28).getValue()) sh.getRange(1, 28).setValue("UID app");
}

/* ---------- mail récap (FR ou NL selon le magasin) ---------- */
function sendRecap_(s, a, R) {
  const nl = s.lang === "NL";
  const L = (fr, x) => nl ? x : fr;
  const pct = x => x == null ? "—" : Math.round(x * 100) + "%";
  const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lv = scoreLevel(R.r);
  const col = { ok: "#2f7d4f", warn: "#a86b00", bad: "#b33a2e", na: "#8a8f98" };
  const [y, m, d] = a.date.split("-");
  const subject = L("Audit Neuhaus ", "Audit Neuhaus ") + s.name + L(" – semaine ", " – week ") + a.week + " – score " + pct(R.r);
  const rows = R.cats.map(c => {
    const l = scoreLevel(c.r);
    return `<tr><td style="padding:5px 10px;border-bottom:1px solid #eee">${esc(L(CATS[c.ci].fr, CATS[c.ci].nl))}</td>
      <td style="padding:5px 10px;border-bottom:1px solid #eee;text-align:right;color:${col[l.k]}"><b>${pct(c.r)}</b></td></tr>`;
  }).join("");
  const issues = [...R.nc, ...R.pa].map(q => {
    const st = a.answers[q.n];
    return `<li style="margin-bottom:6px"><b style="color:${st === "NC" ? col.bad : col.warn}">${st === "NC" ? L("Non conforme", "Niet conform") : L("Partiel", "Gedeeltelijk")}</b> – ${esc(L(q.fr, q.nl))}${a.remarks[q.n] ? `<br><span style="color:#666">${esc(a.remarks[q.n])}</span>` : ""}</li>`;
  }).join("");
  const o = a.open || {};
  const metrics = [["NPS", o.nps], [L("Nouveaux clients", "Nieuwe klanten"), o.newc], [L("Clients existants", "Bestaande klanten"), o.exist],
    [L("CA atteint", "Omzet"), o.ca && o.ca + " €"], [L("Objectif CA", "Omzetdoel"), o.caObj && o.caObj + " €"]].filter(x => x[1]);
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#2a1d17;max-width:640px">
    <p>${L("Bonjour à toute l'équipe de ", "Beste team van ")}${esc(s.name)},</p>
    <p>${L("Voici le récapitulatif de l'audit interne de la semaine ", "Hier is de samenvatting van de interne audit van week ")}${a.week} (${d}/${m}/${y})${a.auditor ? L(", réalisé par ", ", uitgevoerd door ") + esc(a.auditor) : ""}.</p>
    <p style="font-size:18px;margin:16px 0">${L("Score global", "Totaalscore")} : <b style="color:${col[lv.k]}">${pct(R.r)}</b> (${R.P}/${R.M}) – ${nl ? lv.nl : lv.fr}</p>
    <table style="border-collapse:collapse;font-size:13px;margin:8px 0">${rows}</table>
    ${a.voice ? `<p style="margin:16px 0 4px"><b>${L("Remarques de l'auditeur", "Opmerkingen van de auditor")}</b></p><p style="margin:0;white-space:pre-wrap">${esc(a.voice)}</p>` : ""}
    ${issues ? `<p style="margin:16px 0 4px"><b>${L("Points à corriger", "Te verbeteren punten")}</b></p><ul style="margin:0;padding-left:18px">${issues}</ul>` : `<p style="margin:16px 0">${L("Aucun point à corriger : bravo à toute l'équipe !", "Geen verbeterpunten: proficiat aan het hele team!")}</p>`}
    ${o.other ? `<p style="margin:16px 0 4px"><b>${L("Points forts et autres remarques", "Sterke punten en andere opmerkingen")}</b></p><p style="margin:0;white-space:pre-wrap">${esc(o.other)}</p>` : ""}
    ${metrics.length ? `<p style="margin:16px 0 4px"><b>Neuhaus Metrics</b></p><p style="margin:0">${metrics.map(x => esc(x[0]) + " : " + esc(x[1])).join(" · ")}</p>` : ""}
    <p style="margin-top:20px;color:#888;font-size:12px">${L("Mail envoyé automatiquement par l'app Audit Neuhaus", "Automatisch verzonden door de app Audit Neuhaus")} · <a href="${APP_URL}">${APP_URL}</a></p>
  </div>`;
  const to = s.email || s.cc;
  if (!to) return;
  const opts = { to, subject, htmlBody: html, name: "Audit Neuhaus – Distripra" };
  if (s.email && s.cc) opts.cc = s.cc;
  MailApp.sendEmail(opts);
}

/* ---------- tableau de bord (code ADMIN) ---------- */
function dashboard_(req) {
  checkPin_(req.pin, true);
  const ss = SpreadsheetApp.getActive();
  const shA = ss.getSheetByName("Audits");
  const last = shA.getLastRow();
  const audits = [];
  if (last > 1) {
    shA.getRange(2, 1, last - 1, 27).getValues().forEach(r => {
      if (!r[0]) return;
      const dt = r[1] instanceof Date ? r[1] : new Date(r[1]);
      audits.push({
        id: String(r[0]), date: isNaN(dt) ? "" : Utilities.formatDate(dt, "Europe/Brussels", "yyyy-MM-dd"),
        week: Number(r[2]) || null, name: String(r[3]), code: String(r[4]), auditor: String(r[5]),
        score: r[6] === "" ? null : Number(r[6]), cats: r.slice(9, 16).map(x => x === "" ? null : Number(x)),
        status: String(r[16]), nc: Number(r[17]) || 0, pa: Number(r[18]) || 0,
        nps: r[19], newc: r[20], exist: r[21], ca: r[22], caObj: r[23], other: String(r[24] || ""), voice: String(r[25] || "")
      });
    });
  }
  // détail des points non conformes / partiels, pour les audits demandés (les 60 derniers)
  const keep = {}; audits.slice(-60).forEach(x => keep[x.id] = true);
  const shD = ss.getSheetByName("Détail");
  const lastD = shD.getLastRow();
  const issues = {};
  if (lastD > 1) {
    const from = Math.max(2, lastD - 60 * 45);
    shD.getRange(from, 1, lastD - from + 1, 12).getValues().forEach(r => {
      if (!keep[r[0]]) return;
      const st = String(r[8]);
      if (st !== "Non conforme" && st !== "Partiel") return;
      (issues[r[0]] = issues[r[0]] || []).push({ n: r[6], cat: String(r[5]), crit: String(r[7]), status: st, remark: String(r[11] || "") });
    });
  }
  return {
    ok: true,
    stores: stores_().filter(x => x.code !== "ADMIN").map(x => ({ code: x.code, name: x.name, lang: x.lang })),
    categories: CATS.map(c => c.fr),
    audits, issues
  };
}

/* ---------- chiffres de vente (code ADMIN) : lit le fichier de projection ----------
   Onglets magasins, à partir de la ligne 5 : A date | C CA réf. N-1 | D objectif | E réalisé |
   L heures prestées | M coût payroll | N nb tickets | P % tickets nommés | Q % 1er nommé | R nb tickets N-1 */
function sales_(req) {
  checkPin_(req.pin, true);
  const ss = SpreadsheetApp.openById(PROJECTION_ID);
  const num = v => (typeof v === "number" && isFinite(v)) ? Math.round(v * 100) / 100 : null;
  const pct = v => {
    if (typeof v === "number" && isFinite(v)) return Math.round(v <= 1 ? v * 100 : v);
    const m = String(v || "").match(/[\d.,]+/); return m ? Math.round(parseFloat(m[0].replace(",", "."))) : null;
  };
  const stores = SALES_TABS.map(t => {
    const sh = ss.getSheetByName(t[0]);
    const rows = [];
    if (sh) {
      const n = Math.max(sh.getLastRow() - 4, 0);
      if (n) sh.getRange(5, 1, n, 18).getValues().forEach(r => {
        if (!(r[0] instanceof Date)) return;
        rows.push([Utilities.formatDate(r[0], "Europe/Brussels", "yyyy-MM-dd"), num(r[2]), num(r[3]), r[4] === "" ? null : num(r[4]),
          num(r[11]), num(r[12]), r[13] === "" ? null : num(r[13]), r[15] === "" ? null : pct(r[15]), r[16] === "" ? null : pct(r[16]), r[17] === "" ? null : num(r[17])]);
      });
    }
    return { code: t[0], name: t[1], rows };
  });
  return { ok: true, updated: Utilities.formatDate(new Date(), "Europe/Brussels", "yyyy-MM-dd HH:mm"), stores };
}

/* ---------- demandes de facturation ----------
   Onglet « Demandes facturation » (créé au premier envoi). Les magasins envoient avec leur PIN ; le suivi se fait avec le code ADMIN. */
const INV_TAB = "Demandes facturation";
const INVOICE_TO = "info@distripra.com";   // adresse qui reçoit chaque demande de facture, avec la photo du ticket
const INV_HEAD = ["ID", "Reçue le", "Date du ticket", "Magasin", "Code", "Vendeur", "Client", "Société", "N° TVA", "E-mail", "Contact", "Tél.", "Rue + n°", "Code postal", "Ville", "Payé", "Langue", "N° ticket", "Montant TTC (€)", "Remarque", "Statut", "N° facture", "Note interne", "UID"];
const INV_STATUS = ["Reçue", "Vérifiée", "Facturée", "Envoyée au client", "Annulée"];
function invSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(INV_TAB);
  if (!sh) {
    sh = ss.insertSheet(INV_TAB);
    sh.getRange(1, 1, 1, INV_HEAD.length).setValues([INV_HEAD]).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  return sh;
}
function invoiceRequest_(req) {
  const s = checkPin_(req.pin, false);
  if (s.code === "ADMIN") throw new Error("Utilise le code du magasin pour envoyer une demande.");
  const r = req.request || {};
  const t = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 200);
  if (!r.uid) throw new Error("Demande incomplète.");
  if (!t(r.company)) throw new Error("Le nom de la société est obligatoire. · Firmanaam is verplicht.");
  if (!t(r.vat) && !t(r.email)) throw new Error("Indique au moins le n° de TVA ou l'e-mail du client.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = invSheet_(), last = sh.getLastRow();
    if (last > 1 && sh.getRange(2, INV_HEAD.length, last - 1, 1).getValues().some(x => x[0] === r.uid)) return { ok: true, duplicate: true };
    const now = new Date();
    const id = "F-" + s.code + "-" + Utilities.formatDate(now, "Europe/Brussels", "yyMMdd-HHmmss");
    const amount = Number(String(r.amount == null ? "" : r.amount).replace(/\s/g, "").replace(",", "."));
    const row = [id, now, t(r.date, 10), s.name, s.code, t(r.seller, 80), r.existing ? "Existant" : "Nouveau", t(r.company), t(r.vat, 30), t(r.email), t(r.contact), t(r.phone, 40),
      t(r.street), t(r.zip, 12), t(r.city, 80), r.paid ? "Oui" : "Non", r.lang === "NL" ? "NL" : "FR", t(r.ticket, 40), isFinite(amount) && t(r.amount) ? amount : "", t(r.note, 1000), INV_STATUS[0], "", "", r.uid];
    sh.appendRow(row);
    // mail de notification avec la photo du ticket (la photo n'est pas stockée ailleurs)
    const to = INVOICE_TO;
    if (to) {
      const esc = x => String(x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
      const lines = INV_HEAD.slice(2, 20).map((h, i) => row[i + 2] === "" ? "" : `<tr><td style="padding:3px 12px 3px 0;color:#666">${esc(h)}</td><td style="padding:3px 0"><b>${esc(row[i + 2])}</b></td></tr>`).join("");
      const opts = { to, subject: "Demande de facture – " + s.name + " – " + t(r.company) + (row[18] !== "" ? " – " + row[18] + " €" : ""), name: "Facturation – Distripra",
        htmlBody: `<div style="font-family:Arial,sans-serif;font-size:14px;color:#2a1d17"><p>Nouvelle demande de facture <b>${id}</b>.</p><table style="border-collapse:collapse;font-size:13px">${lines}</table><p style="color:#888;font-size:12px">Suivi : ${APP_URL}facturation.html</p></div>` };
      if (r.photo && String(r.photo).length < 6000000) {
        try { opts.attachments = [Utilities.newBlob(Utilities.base64Decode(String(r.photo)), "image/jpeg", id + "-ticket.jpg")]; } catch (e) {}
      }
      MailApp.sendEmail(opts);
    }
    return { ok: true, id };
  } finally { lock.releaseLock(); }
}
function invoiceList_(req) {
  checkPin_(req.pin, true);
  const sh = invSheet_(), last = sh.getLastRow(), items = [];
  if (last > 1) sh.getRange(2, 1, last - 1, INV_HEAD.length).getValues().forEach(r => {
    if (!r[0]) return;
    items.push({ id: String(r[0]), received: r[1] instanceof Date ? Utilities.formatDate(r[1], "Europe/Brussels", "yyyy-MM-dd HH:mm") : String(r[1]), date: String(r[2] instanceof Date ? Utilities.formatDate(r[2], "Europe/Brussels", "yyyy-MM-dd") : r[2]),
      store: String(r[3]), seller: String(r[5]), client: String(r[6]), company: String(r[7]), vat: String(r[8]), email: String(r[9]), contact: String(r[10]), phone: String(r[11]),
      street: String(r[12]), zip: String(r[13]), city: String(r[14]), paid: String(r[15]), lang: String(r[16]), ticket: String(r[17]), amount: r[18], note: String(r[19]),
      status: String(r[20]), invoiceNo: String(r[21]), internal: String(r[22]) });
  });
  return { ok: true, statuses: INV_STATUS, items };
}
function invoiceStatus_(req) {
  checkPin_(req.pin, true);
  if (INV_STATUS.indexOf(req.status) < 0) throw new Error("Statut inconnu.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = invSheet_(), last = sh.getLastRow();
    const ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(x => String(x[0])) : [];
    const i = ids.indexOf(String(req.id));
    if (i < 0) throw new Error("Demande introuvable.");
    sh.getRange(i + 2, 21, 1, 3).setValues([[req.status, String(req.invoiceNo || "").slice(0, 40), String(req.internal || "").slice(0, 500)]]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
