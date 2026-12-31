# Fracas — jeu mobile hyper-casual, créé en autonomie par une IA

**Fracas** : une boule de démolition balance au bout d'une chaîne. **Tape pour la lâcher** — le bon timing fait
s'effondrer la tour de blocs ; le bloc faible (cœur jaune) donne un slow-motion et ×2. Verre, bois, pierre : chaque
matière a son poids, son son, sa façon de voler.

- Web natif (TypeScript + Three.js + cannon-es), portrait, un doigt, Safari iPhone.
- **0 asset binaire** : géométrie, éclats, bruitages et musique 100 % en code.
- Jouer en ligne : **https://melenng33k.github.io/Mobilegame1/** (GitHub Pages, activé dans Settings → Pages).
- Deck de pitch (3 idées, étude de marché) : https://melenng33k.github.io/Mobilegame1/deck/

## Lancer en local

```bash
npm install
npm run dev        # http://localhost:3000/  → builds · /dev/ → jeu en développement · /deck/ → pitch
npm run typecheck  # types
npm run build      # Builds/Build vN/ + index + test Chrome (uniquement sur demande)
npm run deck:build # deck/ (slides + maquettes jouables)
node scripts/play_fracas.mjs --shots   # partie entière automatisée dans Chrome (format iPhone)
```

Node ≥ 20. Le test Chrome utilise Playwright + Chrome for Testing (`CHROME_PATH` pour changer de binaire).

## Structure

| Dossier | Contenu |
|---|---|
| `game/` | Le jeu : `src/game/` (états, niveaux, physique, HUD), `src/core/` (moteur, entrée, audio, juice) |
| `deck-src/` | Site du deck : slides + maquettes Three.js jouables |
| `download/slides/` | Sources des 9 slides HTML (et `download/img/*.b64` : images en base64, décodées au build) |
| `docs/` | `BRIEF.md` (brief), `JEU.md` (concept + bible DA), `MARCHE.md` (étude), `ETAT.md`, `PIPELINE.md` |
| `scripts/` | Serveur dev, build, deck, test Chrome, scénario de partie, export GitHub |
| `Builds/`, `deck/`, `site/` | Générés (jamais commités) ; `site/` est publié sur Pages par `.github/workflows/pages.yml` |

## Règles du jeu

Un tap = un lâcher. 70 % des blocs tombés = niveau gagné, 100 % = PARFAIT (série de bonus). Trois boules par
partie. Les niveaux sont infinis et déterministes (mur / pyramide / colonnes / arche), le verre arrive en haut,
la pierre en bas, et le balancement accélère. Record et plus haut niveau sont gardés en local.
