# Fracas — concept, boucle de jeu, bible de DA

Nom de travail : **Fracas**. Idée 1 du deck (`download/pitch-3-idees.pptx`). Hyper-casual Web, portrait, un doigt,
0 asset binaire (géométrie, SFX et musique en code). Cible : Safari iPhone, Chrome mobile, TikTok Mini Games / Poki.

## Le pitch en une phrase

Une boule de démolition balance au bout d'une chaîne. **Tape pour la lâcher** : le bon timing fait s'effondrer la tour
de blocs ; le « bloc faible » (cœur jaune) donne un slow-motion et ×2.

## Boucle de jeu

| Étape | Ce qui se passe | Feedback (juice) |
|---|---|---|
| 1. Balancement | La boule oscille (période ~2 s, plus vite à chaque niveau). Indice : « Tape pour lâcher la boule ». | Boule qui respire (squash), chaîne tendue, tic discret aux extrémités. |
| 2. Lâcher (tap) | La boule part avec la vitesse du pendule. | Whoosh, étirement de la boule, flash de la chaîne. |
| 3. Impact / physique | Les blocs volent, roulent, tombent (cannon-es). | Éclats cubiques de la couleur du bloc, tremblement de caméra, son selon la matière (verre qui tinte, bois sourd, pierre grave), texte flottant « +N ». |
| 4. Bloc faible | Un bloc blanc à cœur jaune : si la boule le touche → slow-motion 0,8 s, ×2 sur les points du niveau. | Ralenti, zoom léger, arpège montant. |
| 5. Bilan | Le ballon s'arrête ou sort de l'écran (max 4 s) : blocs tombés / total. ≥ 70 % → niveau terminé ; 100 % → PARFAIT (bonus de série). | Carte de résultat : points, ×2, série ; confettis si parfait. |
| 6. Suite | Un tap → niveau suivant. Raté : une boule en moins (3 par partie) et on retente le même niveau. 0 boule : partie finie, meilleur score. | Sons gagné / raté, vibration si disponible. |

Sessions < 90 s par niveau, relance instantanée, zéro menu entre deux tours.

## Progression

- Niveau n : tour plus large/haute (12 blocs → ~48), motif parmi mur / pyramide / colonnes / arche, matière par rangée :
  verre en haut (léger, 10 pts), bois au milieu (20 pts), pierre en bas dès le niveau 3 (30 pts, lourd).
- Un bloc faible par tour dès le niveau 1 ; vitesse de balancement +0,08 rad/s par niveau (plafond 4,0).
- Score : points des blocs tombés × (×2 si bloc faible) + bonus « parfait » (50 × série).
- Sauvegarde locale : meilleur score, plus haut niveau atteint, sourdine.

## Bible de DA (v1)

| Élément | Choix |
|---|---|
| Fond | Bleu nuit `#1b1b2f`, brume `#141426` ; sol `#2a2d44`, plateforme `#3a3d5c` |
| Verre | Cyan clair `#9be7ff`, semi-transparent (opacity 0,75), bords nets |
| Bois | Ambre `#ffbe0b`, orange `#fb5607` (alternance) |
| Pierre | Violet `#8338ec`, rose `#ff006e`, bleu `#3a86ff` |
| Bloc faible | Blanc `#ffffff`, cœur jaune émissif `#ffbe0b` (pulse) |
| Boule | Corail `#ff6b35`, brillante, rayon 0,8 ; chaîne acier clair `#d9dde8`, anneau pivot jaune |
| Éclats | Cubes de la couleur du bloc, gravité, rebond au sol |
| UI | Texte blanc extra-bold (système), accent corail `#ff6b35` pour l'action, pillules sombres translucides |
| Lumière | Hémisphérique douce + soleil chaud ; pas d'ombres dynamiques (mobile), « ombre de contact » sombre sous la tour |
| Son | Tout en Web Audio : tic, whoosh, tintement de verre, sourd bois, grave pierre, arpège du bloc faible, jingle gagné, descente raté |

## Ce qui est « fini » (critères d'acceptation)

- Depuis `/dev/` (ou un build), un tap lance le lâcher ; on peut enchaîner les niveaux, perdre ses trois boules, finir
  la partie et recommencer, sans erreur console, avec le HUD à jour et les sons.
- Testé dans Chrome headless au format iPhone (taps simulés, état vérifié par `window.__game.snapshot()`).
- Zéro asset binaire, < 700 Ko de bundle, 60 fps visé sur iPhone.
