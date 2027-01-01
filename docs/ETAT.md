# État du projet — réécrit à chaque jalon

Dernière mise à jour : 2027-01-01, étape 3 (itérations). **Idée : 1 Fracas.** Site en ligne, itération 1 livrée
(« tout bloc touché par la boule explose en particules »).

## Décisions prises

| Sujet | Décision |
|---|---|
| Moteur | **Jeu Web natif** : TypeScript + Three.js (WebGL2) + Vite, physique cannon-es quand utile. Unity 6 ne tient pas sur ce sandbox (≈ 10 Go installés pour ~6,5 Go de disque ; CDN Unity routé vers la Chine). |
| Assets | **Zéro fichier binaire** : géométrie, SFX et musique synthétisés en code. Visuels de pitch par génération d'images z.ai. |
| Higgsfield, Google Slides | Non disponibles (l'utilisateur ne fournit rien) → replis : images z.ai, clips = **vraies maquettes Three.js**, deck en `.pptx` + HTML public. |
| Hébergement | **GitHub : `melenng33k/Mobilegame1`** (créé par l'utilisateur, `main`). Contenu poussé par le connecteur via `npm run gh:export` (miroir texte ; images du deck en `.webp.b64`), workflow `.github/workflows/pages.yml` (npm install → build → deck → site → Pages). + panneau Aperçu z.ai (port 3000). |
| Idées | 3 idées pitchées (**Fracas**, Lumen, Pulse) ; **Fracas choisi** le 2026-12-31. Concept et DA : `docs/JEU.md`. |
| Jeu | `game/src/game/` : `game.ts` (états, score, boules, juice), `levels.ts` (générateur déterministe), `tower.ts` (physique cannon-es, verre qui se brise), `pendulum.ts`, `hud.ts`. |

## Chaînes (toutes testées ici)

| Chaîne | Statut |
|---|---|
| `npm run dev` : `/` builds, `/dev/` jeu en dev, `/deck/` deck public | OK, preview-check `ready` |
| Chrome headless iPhone (taps, console, captures, `--eval`) | OK |
| Partie entière automatisée (`node scripts/play_fracas.mjs`) : lâcher gagnant ×2, ratés ×3, fin de partie, rejouer | OK, zéro erreur |
| Build Vite prod (chemins relatifs, PWA, SW) en HTTP simple | OK, 570 Ko |
| Génération d'images z.ai (`z-ai image -s 768x1344`) | OK, ~33 s/image, 2 en parallèle max |
| Slides HTML → `.pptx` (compétence pptx, `batch_html2pptx.js`) | OK, 9 slides, 3,7 Mo, `download/pitch-3-idees.pptx` |
| Deck public (`deck/`, slides + 3 maquettes jouables) | OK, testé desktop et téléphone |
| git | OK (5 commits) |
| GitHub | `Mobilegame1` : **poussée complète le 2027-01-01** — commits `5c1ff72` (README, index.html, .gitignore), `f83927f` package.json, `9fd09ede` game/, `796c81f8` scripts+tsconfig+Vite, `560e714a` deck-src/, `c22b0998` docs+CLAUDE.md, `45af2265` slides, `77eaa1fc`+`6740b848` images b64, puis `.github/workflows/pages.yml` **ajouté par l'utilisateur dans l'UI GitHub** (commit `9b0d84c` « Create pages.yml ») car le connecteur n'a pas la permission « workflows » (403 sous `.github/workflows/`, les fichiers normaux passent). Run #1 (`53137839271`) rejeté en 3 s (règle de branche de l'environnement) → corrigée par l'utilisateur (Settings → Environments → github-pages → règle `main`). Run #2 (`53140704100`) : compilation complète OK, échec sur `configure-pages`/`enablement` : *Create Pages site failed — Resource not accessible by integration* → Pages activé à la main par l'utilisateur (Settings → Pages → Source : **GitHub Actions**). Run #3 (`53142938971`) : **Succès — site en ligne** https://melenng33k.github.io/Mobilegame1/ . Vérifié depuis l'URL publique : page d'accueil, `Builds/Build v1/` (bundle `js/index.js` — pas `main.js`), `deck/` tous en 200 ; Chrome headless iPhone : 0 erreur, 0 requête en échec, tap → état `fly`, capture conforme (tour de verre + HUD). Vitesse : 22 fps sous SwiftShader (bien plus sur téléphone). Fix du 2027-01-01 : la racine du site = le dernier build (`site.mjs` copie `Builds/Build vN/` à la racine → l'URL ouvre directement le jeu) et `builds_index.mjs` passe en liens **relatifs** (`Build%20v1/`, `../deck/`) car les liens absolus (`/deck/`, `/Build v1/`) 404aient sous le sous-chemin `/Mobilegame1/`. Vérifié en simulation (`/tmp/gh-sim2` servi sous `/Mobilegame1/`) : toutes les routes 200, jeu chargé à la racine dans Chrome (état `swing`, 0 erreur), manifest résolu. Pièges : la carte de confirmation du connecteur expire si l'utilisateur n'est pas sur la page z.ai ; l'API publique non authentifiée est vite limitée en débit (utiliser le connecteur ou les pages HTML). |

## Fait

- Préflight, brief, stack, serveur, harness, PWA, zones sûres.
- Étude de marché → `docs/MARCHE.md` ; deck 9 slides + `.pptx` + deck public (`deck/`) avec maquettes.
- **Base jouable Fracas** : balancement → lâcher → physique (cannon-es) → verre qui se brise → bloc faible (slow-motion ×2)
  → bilan (≥ 70 % gagné, 100 % = PARFAIT + série) → 3 boules → partie finie → rejouer ; niveaux infinis déterministes
  (mur / pyramide / colonnes / arche, verre → bois → pierre, plus vite) ; HUD, textes flottants, éclats, tremblement,
  sons synthétisés, record et plus haut niveau en `localStorage`. Testé en partie entière dans Chrome iPhone.
- `docs/JEU.md` (concept, boucle, bible DA).

## En cours

- Rien ; attente de la demande d'itération suivante.

## Itérations (étape 3)

1. **Explosions** (2027-01-01) : tout bloc touché par la boule explose — 32 éclats de sa couleur + 10 étincelles,
   son par matière (verre « shatter », bois/pierre « hit » grave/aigu), tremblement ; **onde de choc** (Δv ∝ masse,
   rayon 3,0, biais vers le haut) qui propulse les voisins et **fait éclater le verre proche en chaîne** (via
   `pendingBreaks`). Pool de particules 420 → 900. Un frein de boule testé puis retiré (il arrêtait la boule dans la
   tour : 8/12 au lieu de 11). Équilibrage vérifié par `play_fracas.mjs` : niveau 1 **12/12 PARFAIT**, niveau 2
   11/13, lancers ratés → RATÉ → PARTIE FINIE → rejouer ; 0 erreur JS. Modifié : `game/src/game/game.ts`.

## À faire

1. ~~Mettre le site en ligne~~ **Fait le 2027-01-01** (run #3 en succès ; cette mise à jour d'ETAT reste locale pour ne pas relancer la CI — la prochaine poussée l'emportera). Suivant : itérations sur Fracas, une demande à la fois ; build + tag seulement sur « génère un build ».
2. Build v1 quand l'utilisateur le demande (`npm run build` + tag `build-v1`).
3. Idées d'itération (à proposer) : cadrage plus serré (tour plus grande à l'écran), musique de fond légère, ombres
   portées fausses, vibreur iOS (pas d'API), niveaux à deux tours, partage du score.

## Bugs connus / pièges

- Chrome headless réclame `/favicon.ico` (404 sans conséquence) ; sans les flags SwiftShader, WebGL est refusé.
- Ne jamais mettre de commentaire `//` avant `<!DOCTYPE>` dans un HTML (rendu comme texte + quirks mode).
- Les guillemets « » d'un brief de slide se retrouvent tels quels dans les titres : les retirer après rendu.
- Les `<span>` réduits à une espace sont avalés par `batch_html2pptx.js` : utiliser `word-spacing`.
- cannon-es : ne jamais retirer un corps pendant `world.step` (erreur `wakeUpAfterNarrowphase`) : mettre en file et appliquer après.
- HUD : toute couche DOM pleine page intercepte les taps → `#ui * { pointer-events: none }`, boutons seuls en `auto`.
- Le serveur de dev meurt au redémarrage de session : `setsid nohup node scripts/serve.mjs … &` puis preview-check.
- La boule sort du cadre à l'extrémité gauche du balancement (≈ 0,4 s) : acceptable v1, à revoir si demandé.
- GitHub Pages : URLs avec « Build v1 » → espace encodée `%20` ; le bundle Vite s'appelle `js/index.js` ; l'activation de Pages (Source : GitHub Actions) ne peut pas se faire par le workflow, seulement dans les réglages du dépôt.
- Sous un sous-chemin Pages (`/Mobilegame1/`), uniquement des liens RELATIFS : un lien absolu (`/deck/`) pointe hors du site et 404.
