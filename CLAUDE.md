# Projet : jeu mobile hyper-casual (brief « jeux mobiles IA »)

Le brief complet, à lire en premier : `docs/BRIEF.md`. But : un jeu mobile viral, compris en 3 s,
jouable à un doigt, portrait, livré en Web (doit tourner dans Safari sur iPhone), traité comme un
vrai jeu de studio. L'utilisateur veut intervenir le moins possible : trancher, documenter, avancer.

## Stack décidée (défauts appliqués après le préflight)

- **Jeu Web natif** : TypeScript + Three.js (WebGL2) + cannon-es, build Vite. Rien d'Unity (ne tient pas sur ce sandbox).
- **Jeu choisi : Fracas** (boule de démolition, un tap). Concept, boucle, DA : `docs/JEU.md`. Code : `game/src/game/`.
- **Zéro fichier binaire** : géométrie, textures et SFX 100 % en code. Visuels de pitch par génération d'images z.ai.
- Hébergement : **GitHub `melenng33k/Mobilegame1`** (texte uniquement, `npm run gh:export` puis `push_files` par lots), Pages via
  `.github/workflows/pages.yml` (compile `site/`) + panneau Aperçu (port 3000). `Builds/`, `deck/`, `site/`, `gh-export/` sont générés (hors git).

## Où trouver le reste

| Besoin | Fichier |
|---|---|
| Fait / en cours / à faire / bugs connus / décisions | `docs/ETAT.md` |
| Recettes qui marchent, pièges, raisons des choix | `docs/PIPELINE.md` |
| Concept, boucle de jeu, bible de DA de Fracas | `docs/JEU.md` |
| Étude de marché et idées | `docs/MARCHE.md` ; deck : `download/slides/` (sources), `download/pitch-3-idees.pptx`, `deck/` (site public), `deck-src/` (maquettes) |

## Environnement (sandbox z.ai) — à connaître avant de planifier

- 2 vCPU, 7,9 Go de RAM, **10 Go de disque au total**, pas de GPU, pas de GUI (rendu logiciel Mesa/SwiftShader).
- Programmes coupés au bout de 6 h ; sandbox recyclable → tout ce qui est gros doit être re-installable par un script.
- **Seul le port 3000 est visible de l'extérieur** (panneau Aperçu de z.ai). Pas de réseau local pour l'iPhone.
- Outils : Node 24, npm, git, ffmpeg, Blender 4.5.18 headless, Chrome for Testing 159
  (`~/.agent-browser/browsers/chrome-159.0.8154.112/chrome`), Playwright (`~/.npm-global/lib/node_modules/playwright`),
  `agent-browser`, Xvfb, Unity CLI 1.0.0 (`~/.local/bin/unity`, aucun éditeur).
- Reclone du plugin Unity : `git clone --depth 1 https://github.com/Unity-Technologies/unity-agent-plugin.git tools/unity-agent-plugin`.

## Commandes qui marchent

```bash
npm install                                   # three, vite, typescript (déjà installés ici)
npx tsc --noEmit                              # types
# Serveur de dev (détaché) : / → builds, /dev/ → jeu en dev sans build. Port 3000 seul visible.
setsid nohup node scripts/serve.mjs > /tmp/dev-server.log 2>&1 < /dev/null &
node /etc/zcode/.zcode/skills/fullstack-dev/scripts/preview-check.mjs --log /tmp/dev-server.log   # → {"status":"ready"}

# Jouer dans Chrome au format iPhone (taps, état, captures)
node scripts/test_build.mjs http://127.0.0.1:3000/dev/ --tap 195,500 --eval "<js>" --out /tmp/render/x.png
# Partie entière automatisée de Fracas (journal + captures)
node scripts/play_fracas.mjs --shots

# « Génère un build » : Builds/Build vN + index + test Chrome ; puis git commit + tag build-vN
npm run build

# Deck public (slides + maquettes) → deck/ , servi sur /deck/
npm run deck:build
# PPTX : NODE_PATH=/home/z/.npm-global/lib/node_modules node /etc/zcode/.zcode/skills/pptx/batch_html2pptx.js download/slides download/pitch-3-idees.pptx
```

## Conventions

- Commits git : tag `build-vN` à chaque build demandé ; attribution `Co-Authored-By: Z CLI <noreply@z.ai>`.
- Docs mises à jour aux jalons. `docs/ETAT.md` se réécrit, ne s'empile pas.
- Fin de chaque demande : dire clairement que c'est fini et où en sont les tests.
