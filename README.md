# Programme TV

Web app iPhone du programme de la TNT : en direct, ce soir, prochains jours, favoris.

- `index.html`, `app.css`, `app.js`, `sw.js` : l'app, sans dépendance ni compilation.
- `channels.json` : les chaînes, leur ordre, leur logo.
- `scripts/build-data.mjs` : transforme le guide [XML TV Fr](https://xmltvfr.fr/) en `data/*.json`.
- `scripts/genres.mjs` : genre précis de chaque programme, pour l'écran « Que regarder ce soir ? ». Une série mal classée s'ajoute dans `KNOWN`.
- `.github/workflows/deploy.yml` : reconstruit le guide trois fois par jour et publie sur GitHub Pages.

Notes et bandes-annonces : ajouter une clé TMDB gratuite dans le secret `TMDB_KEY`. Sans clé, l'app marche sans elles.

En local : `npm run data`, puis `npx http-server`.

Les logos appartiennent aux chaînes ; fichiers issus de [tv-logos](https://github.com/tv-logo/tv-logos).
