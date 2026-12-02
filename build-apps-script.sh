#!/bin/sh
# Assemble le fichier unique à coller dans Apps Script : questionnaire (partagé avec l'app) + serveur.
set -e
cd "$(dirname "$0")"
{
  echo "/* FICHIER GÉNÉRÉ par build-apps-script.sh – ne pas modifier à la main. */"
  grep -v '^if (typeof module' js/questionnaire.js
  echo
  cat apps-script/server.js
} > apps-script/Code.gs
echo "apps-script/Code.gs mis à jour"
