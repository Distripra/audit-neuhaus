# Audit magasins Neuhaus – Distripra

App web d'audit interne hebdomadaire pour les boutiques Neuhaus de Distripra.

- **Managers** : https://distripra.github.io/audit-neuhaus/ – connexion par code PIN du magasin, 45 critères en 7 catégories (FR, ou NL pour Malines et Brasschaat), Neuhaus Metrics, remarques dictées.
- **Tableau de bord** : https://distripra.github.io/audit-neuhaus/dashboard.html – scores des magasins semaine par semaine, moyennes par catégorie, détail des non-conformités (code ADMIN).

- **Ventes** : https://distripra.github.io/audit-neuhaus/ventes.html – CA, objectif, écarts, tickets, ticket moyen et évolutions par magasin, plus un onglet « 2026 vs 2025 » (réalisé contre réalisé, 4 magasins historiques), lus dans le fichier « Projection CA » (code ADMIN). Alertes du jour, atterrissage du mois et onglet « Analyses » (classement, productivité, trafic ou panier vs N-1, jours de la semaine, audits et ventes).

- **Demande de facture** (magasins) : https://distripra.github.io/audit-neuhaus/facture.html – remplace le formulaire papier ; suivi par statut sur https://distripra.github.io/audit-neuhaus/facturation.html (mot de passe administrateur).

À chaque audit envoyé : une ligne dans l'onglet *Audits* et 45 lignes dans *Détail* du Google Sheet, puis un mail récap au magasin avec Nicolas en copie.

Barème : Conforme 2 pts, Partiel 1 pt, Non conforme 0 pt, N/A exclu. Statut : ✓ Bien ≥ 90 %, ⚠ Moyen 70–89 %, ✗ Critique < 70 %.

## Structure

| Fichier | Rôle |
|---|---|
| `index.html`, `js/app.js` | App des managers |
| `dashboard.html`, `js/dashboard.js` | Tableau de bord |
| `ventes.html`, `js/ventes.js` | App Ventes (chiffres du fichier de projection) |
| `js/questionnaire.js` | Les 45 critères (FR/NL) et le calcul du score – partagé avec le serveur |
| `js/config.js` | Adresse du script Google |
| `apps-script/server.js` | Partie serveur (Google Apps Script) |
| `apps-script/Code.gs` | Fichier à coller dans Apps Script, généré par `sh build-apps-script.sh` |

Mise en place : voir [INSTALLATION.md](INSTALLATION.md). Aucune donnée d'audit ni aucun code PIN n'est stocké dans ce dépôt : tout reste dans le Google Sheet privé.
