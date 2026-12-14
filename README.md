# Le monde en direct

Site statique à onglets : dix-huit idées reçues confrontées aux chiffres du monde, avec compteurs en direct, cartes cliquables, fiche pays, « Et moi ? » et quiz. Disponible en français, anglais, allemand et italien (langue du navigateur détectée).

## Fichiers

- `index.html` : tout le site (HTML, CSS, JavaScript, traductions)
- `co2.json` : CO₂ par pays, 1850–2024 (Global Carbon Project via Our World in Data)
- `pays.json` : population, fécondité, espérance de vie, énergie par pays (Gapminder, Our World in Data)
- `countries-110m.json` : fond de carte (world-atlas)

## Déploiement

Aucun build : servir le dossier tel quel (Vercel, GitHub Pages, ou `python3 -m http.server`).

Les sources de chaque chiffre sont listées dans l'onglet Sources et sous « Sources et méthode » de chaque onglet.
