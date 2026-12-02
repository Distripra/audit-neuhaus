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

if (typeof module !== "undefined") module.exports = { CATS, QS, STATUS, computeScore, scoreLevel, isoWeek };
