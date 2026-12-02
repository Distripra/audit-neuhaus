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
  pin = String(pin || "").trim();
  const s = pin ? stores_().find(x => x.pin && x.pin === pin) : null;
  if (!s || (adminOnly && s.code !== "ADMIN")) {
    cache.put("pinFails", String(fails + 1), 600);
    Utilities.sleep(700);
    throw new Error("Code PIN incorrect. · Verkeerde pincode.");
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
   L heures prestées | M coût payroll | N nb tickets | P % tickets nommés | Q % 1er nommé */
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
      if (n) sh.getRange(5, 1, n, 17).getValues().forEach(r => {
        if (!(r[0] instanceof Date)) return;
        rows.push([Utilities.formatDate(r[0], "Europe/Brussels", "yyyy-MM-dd"), num(r[2]), num(r[3]), r[4] === "" ? null : num(r[4]),
          num(r[11]), num(r[12]), r[13] === "" ? null : num(r[13]), r[15] === "" ? null : pct(r[15]), r[16] === "" ? null : pct(r[16])]);
      });
    }
    return { code: t[0], name: t[1], rows };
  });
  return { ok: true, updated: Utilities.formatDate(new Date(), "Europe/Brussels", "yyyy-MM-dd HH:mm"), stores };
}
