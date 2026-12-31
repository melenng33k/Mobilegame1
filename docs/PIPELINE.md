# Pipeline — recettes qui marchent, pièges, raisons des choix

Tenu à jour aux jalons. Toutes les recettes ont été exécutées au moins une fois ici.

## Dev et test (boucle quotidienne)

```bash
setsid nohup node scripts/serve.mjs > /tmp/dev-server.log 2>&1 < /dev/null &     # port 3000 (détaché)
node /etc/zcode/.zcode/skills/fullstack-dev/scripts/preview-check.mjs --log /tmp/dev-server.log   # → ready
npx tsc --noEmit                                                                   # types
node scripts/test_build.mjs http://127.0.0.1:3000/dev/ --tap 195,500 --eval "document.querySelector('#ui div:nth-child(1)').textContent"
```
- `/dev/` est servi par Vite en middleware (aucun build) ; `/` et `/Builds/` sont statiques. **Seul le port 3000 est
  visible** (panneau Aperçu). Pas de HMR : la harness recharge la page à chaque lancement.
- Viewport iPhone 13 dans la harness : **390×664** (pas 844). Un tap à y>664 tombe hors écran.
- `--tap` = `page.touchscreen.tap` (pointer events « touch ») ; `--eval` lit l'état ; captures dans `/tmp/render/`.
- Rendu logiciel SwiftShader ≈ 35 fps sur la scène squelette → viser < 100 draw calls et peu de pixels.
- Pièges Three r188 : `THREE.Clock` est déprédié → `THREE.Timer` (`update()` puis `getDelta()`).

## Build de production

- `npm run build` → `Builds/Build vN/` (N auto-incrémenté), `base: './'` (chemins relatifs → marche sous
  `/Builds/Build%20vN/` ou en sous-dossier Pages), service worker versionné, `Builds/index.html` régénéré, test Chrome.
  570 Ko au total (Three.js minifié). Reste à faire ensuite : `git add -A && git commit` + `git tag build-vN`.
- PWA : `game/public/manifest.webmanifest` (portrait, standalone) + `sw.js` (cache-first, unregister au changement de build).
- Zones sûres iPhone : `viewport-fit=cover` + `env(safe-area-inset-*)` ; `position: fixed` sur body contre le rebond Safari.

## Audio

- `game/src/core/audio.ts` : SFX synthétisés (oscillateurs + bruit filtré), `pitch` ∈ [0,1] monte dans la gamme.
  `unlockAudio()` sur chaque `pointerdown` (règle d'autoplay iOS). Muet persisté en `localStorage`.
- ffmpeg disponible si un jour un fichier audio à nettoyer : `silenceremove` + `loudnorm I=-16:TP=-1.5:LRA=11`.

## GitHub

- Le connecteur z.ai (**pas** le compte) n'a pas la permission `create repo` (403 « Resource not accessible by
  integration »). Ne pas réessayer : le dépôt doit être créé sur github.com. Ensuite `push_files` (une requête = un
  commit multi-fichiers, **texte uniquement**) ; les binaires sont impossibles → projet 100 % texte (assets en code).
- Identité locale : `Z User <z@container>` ; attribution des commits : `Co-Authored-By: Z CLI <noreply@z.ai>`.
- Le connecteur ne transmet que du texte : `npm run gh:export` → `gh-export/` (68 fichiers ≈ 400 Ko, binaires exclus, images du deck
  en WebP base64 `download/img/*.b64` décodées par `deck_build.mjs`). Poussée par lots (`push_files`, < 90 Ko par appel) ;
  déléguer le transfert à des sous-agents (le contenu traverse leur contexte, pas le mien). Un `push_files` sur un dépôt
  vide crée la branche. `.github/workflows/pages.yml` : npm ci → typecheck → build (CI : pas de test Chrome) → deck →
  `site/` → Pages (`configure-pages` avec `enablement: true` ; sinon activer Pages à la main, source = GitHub Actions).
- Simulation locale du CI avant poussée : `cp gh-export/. /tmp/gh-sim && npm ci && CI=1 npm run build && CI=1 npm run deck:build && CI=1 npm run site`.

## Fracas (étape 2)

- Code : `game/src/game/*` (voir `docs/ETAT.md`). Physique cannon-es : `createWorld()` (friction 0,28, restitution 0,15),
  boule 24 kg, verre 0,3 / bois 0,6 / pierre 1,4 kg. Le verre se brise au-delà de 4,5 (boule) ou 5,5 (chute) d'impact.
- Test complet : `node scripts/play_fracas.mjs --shots` (attend le bas du balancement, lâche, lit `window.__game.snapshot()`).
  Journal JSON en sortie, captures `/tmp/render/fracas_*.png`. État attendu : niveau 1 → 10/12 → niveau 2 → 11/13 → 3 ratés → over → rejoué (0 / 3 boules / niveau 1).
- Générateur de niveaux déterministe (`rng(n·7919 + 17)`) : un bug de niveau est reproductible avec `makeLevel(n)` dans la console.
- Règles : 70 % de blocs tombés gagnent le niveau ; « tombé » = déplacé de 0,6+, incliné de 26°+, hors plateforme, ou brisé.

## Deck de pitch (étape 1)

- Visuels : `z-ai image -s 768x1344 -o out.png -p "…"` (~33 s). Style imposé par un suffixe commun (« hyper-casual
  mobile game 3D render, soft studio lighting, bold saturated colors, minimal, high quality »). 2 générations en
  parallèle maximum (les autres échouent en silence). Garder la meilleure ; captures des maquettes via la harness
  (`--out`) puis `ffmpeg -vf scale=390:844` pour les slides.
- Slides : `download/slides/` — `global.css` (tokens), `slides_brief.json` (texte exact + chemins d'images relatifs
  `../img/…`), rendu HTML par 2 sous-agents en parallèle (1 page 1280×720 par slide, `.slide` + Tailwind CDN).
  Vérifier avec `python3 /etc/zcode/.zcode/skills/pptx/scripts/check_slides.py --dir download/slides`.
- `.pptx` : `NODE_PATH=/home/z/.npm-global/lib/node_modules node /etc/zcode/.zcode/skills/pptx/batch_html2pptx.js download/slides download/pitch-3-idees.pptx`
  (les avertissements « bullet symbol » sont cosmétiques).
- Deck public : `npm run deck:build` → `deck/` (slides + `global.css` + `img/` + `slides.json` + `mockup.html?id=N`), servi
  sous `/deck/`. Maquettes = vraies boucles Three.js (`deck-src/src/mockups/`), état debuggable via `window.__mock`.
- Pièges : « » d'un brief copiés tels quels dans les titres (regex `(>\s*)«&nbsp;(.*?)&nbsp;»` après rendu) ;
  `global.css` doit être copié dans `deck/slides/` ; les `//` avant `<!DOCTYPE>` s'affichent en texte ; `/deck/` (racine)
  doit passer le contrôle de chemin du serveur ; le convertisseur pptx **supprime les `<span>` vides** (les espaces
  fins disparaissent → « 56Md$ ») : resserrer la mono avec `word-spacing`, jamais avec des spans ; accent corail
  `#ff6b35` = 2,8:1 sur blanc → texte en `--accent-ink: #c2410c` (5,2:1), l'accent pur réservé aux aplats ;
  les sous-agents de rendu finissent **après** la première conversion : relire leur compte rendu, puis reconstruire
  `.pptx` et `deck/` une dernière fois.

## Choix et raisons

- **Moteur** : Unity 6 écarté (disque 10 Go, CDN chinois sans installeur Linux, pas de GPU/GUI). Web natif choisi par
  défaut : cible identique (Web portrait Safari), boucle de test complète ici, assets 100 % code → poussable sur GitHub.
- **Zéro binaire** : rien ne peut être poussé via le connecteur en binaire ; c'est aussi la contrainte du brief
  (« peu d'assets, géométrique ») et un gage de poids/latence sur iPhone.
- **Builds dans git** : le brief disait `Builds/` hors de git (léger avec Unity + serveur local) ; ici ils servent de site
  publié (Pages), sont des bundles texte de ~600 Ko, et sont commités avec le tag `build-vN`.

## Unity (au cas où un vrai poste Unity se présente)

- CLI : `curl -fsSL https://unity.com/install.sh | bash` → `~/.local/bin/unity` (1.0.0). Plugin :
  `git clone --depth 1 https://github.com/Unity-Technologies/unity-agent-plugin.git tools/unity-agent-plugin`.
- Piège taille : éditeur 6000.7.1f1 Linux = 4,17 Go + Web 1,66 Go ; ne tient pas ici. Piège CDN : egress HK → `download.unitychina.cn`.
- Licence sans GUI : `unity license activate --generate-request req.alf` → page d'activation manuelle → `--file Unity_lic.ulf`.
