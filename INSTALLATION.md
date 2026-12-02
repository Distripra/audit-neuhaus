# Installation – App d'audit Neuhaus

Trois étapes, environ 10 minutes, à faire une seule fois depuis un ordinateur.

## 1. Activer l'hébergement (GitHub Pages)

1. Sur github.com, ouvrez le dépôt **distripra/audit-neuhaus**.
2. **Settings** → **Pages** (menu de gauche).
3. *Source* : **Deploy from a branch**. *Branch* : **main**, dossier **/ (root)**. Cliquez sur **Save**.
4. Après une ou deux minutes, l'app est en ligne sur **https://distripra.github.io/audit-neuhaus/**.

## 2. Installer le script Google (relie l'app au Google Sheet et envoie les mails)

1. Ouvrez le Google Sheet **« Neuhaus - Audits magasins 2026 (app) »**.
2. Menu **Extensions** → **Apps Script**.
3. Supprimez le contenu du fichier `Code.gs` et collez à la place tout le contenu du fichier
   [`apps-script/Code.gs`](apps-script/Code.gs) de ce dépôt (bouton « Copy raw file » sur GitHub). Enregistrez (icône disquette).
4. **Déployer** → **Nouveau déploiement** → roue dentée → **Application Web**.
   - *Exécuter en tant que* : **Moi**
   - *Qui a accès* : **Tout le monde**
5. Cliquez sur **Déployer**, puis **Autoriser l'accès** et choisissez votre compte Google.
   Google affiche un avertissement « application non validée » : cliquez sur **Paramètres avancés** → **Accéder au projet (non sécurisé)**.
   C'est normal : le script est le vôtre et n'est utilisé que par vous.
6. Copiez l'**URL de l'application Web** (elle se termine par `/exec`) et envoyez-la à Claude,
   ou collez-la dans [`js/config.js`](js/config.js) à la place de `COLLER_ICI_L_URL_DU_SCRIPT`.

> Les mails récap partent de votre compte Google, avec le nom « Audit Neuhaus – Distripra ».

## 3. Codes PIN

Les codes sont dans l'onglet **Magasins** du Google Sheet, colonne **PIN** (un par magasin + une ligne **ADMIN** pour le tableau de bord).
Pour changer un code, modifiez simplement la cellule : c'est pris en compte immédiatement.
Les adresses mail des magasins (colonnes Email et Copie) se modifient au même endroit.

## Utilisation

| Qui | Adresse | Code |
|---|---|---|
| Managers de boutique | https://distripra.github.io/audit-neuhaus/ | PIN du magasin |
| Nicolas (tableau de bord des audits) | https://distripra.github.io/audit-neuhaus/dashboard.html | PIN ADMIN |
| Nicolas (ventes des magasins) | https://distripra.github.io/audit-neuhaus/ventes.html | PIN ADMIN |

Sur téléphone : ouvrir le lien, puis « Ajouter à l'écran d'accueil » (Safari : bouton Partager ; Chrome : menu ⋮) pour l'avoir comme une app.

## Mettre à jour le script après une modification

Si `apps-script/Code.gs` change : recollez-le dans Apps Script, puis **Déployer** → **Gérer les déploiements** → crayon → *Version* : **Nouvelle version** → **Déployer**. L'URL reste la même.
