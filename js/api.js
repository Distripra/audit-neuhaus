/* Appels au script Google. Content-Type text/plain : évite la requête préalable CORS que Apps Script ne gère pas. */
async function api(action, payload) {
  if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.indexOf("http") !== 0) {
    throw new Error("L'app n'est pas encore reliée au Google Sheet (adresse du script manquante dans js/config.js).");
  }
  let res;
  try {
    res = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ action }, payload || {})),
      redirect: "follow"
    });
  } catch (e) {
    throw new Error("Pas de connexion au serveur. Vérifie le réseau et réessaie : ton audit reste enregistré sur ce téléphone.");
  }
  let data;
  try { data = await res.json(); } catch (e) { throw new Error("Réponse inattendue du serveur (" + res.status + ")."); }
  if (!data.ok) throw new Error(data.error || "Erreur inconnue.");
  return data;
}
