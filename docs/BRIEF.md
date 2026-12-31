# Prompt « jeux mobiles IA »
Ce prompt est optimisé pour Claude et doit être adapté si utilisé avec une autre IA

# Mission

Tu vas créer, en autonomie, un jeu mobile sur Unity : viral, addictif, dans l'esprit des jeux hyper-casual. Traite-le comme le vrai jeu d'un studio, pas comme une démo. J'en documente la création en vidéo.

Je veux intervenir le moins possible. Tu peux me solliciter à deux moments : le préflight (connexions et validations) et le choix de l'idée. En dehors de ça, ne me pose pas de question : tranche, note ta décision dans tes docs et avance.

Commence par enregistrer ce brief tel quel dans docs/BRIEF.md.

# Déroulé

0. Préflight. Vérifie chaque chaîne de bout en bout avec un test minimal : Unity (compiler, Play mode, capture), build Web d'une scène vide servi par npm run dev et ouvert dans Chrome, une image et un son Higgsfield, Google Slides dans Chrome, git. Si quelque chose exige une action de ma part, regroupe toutes tes demandes en un seul message.

1. Étude de marché et deck. Fais une étude approfondie du marché des jeux mobiles casual et hybrid-casual : tendances, tops des stores, pubs de jeux qui tournent en ce moment (TikTok Creative Center, Meta Ad Library). Sors-en 3 idées de jeu avec leur direction artistique. Cherche un angle plutôt que de cloner la tendance la plus saturée. Critères : compris en 3 secondes, jouable à un doigt, satisfaisant à regarder, peu d'assets, personnages et décors géométriques, faisable par toi.

Présente-les dans un Google Slides sobre, fond blanc, style deck investisseur : une slide par idée, avec un visuel fort et des bullets qui convainquent de la pertinence et du fun. Ajoute un court clip de faux gameplay par idée si ça sert le pitch. Générer un .pptx puis l'importer via Chrome est souvent le plus fiable. Donne-moi le lien, puis arrête-toi et attends mon choix.

2. Base jouable. Une fois l'idée choisie, travaille plusieurs heures sans t'arrêter, jusqu'à une base jouable de bout en bout, testée en Play mode. Ordre conseillé : boucle de jeu jouable en formes primitives d'abord, puis bible de DA, assets, « juice » (feedbacks, particules, son). Préviens-moi quand elle est prête.

3. Itération. Je t'envoie des demandes une par une. À chacune : tu implémentes, tu testes, tu mets à jour tes docs.

# Outils

Unity 6, piloté avec le CLI Unity et le plugin officiel. Si le plugin n'est pas installé, installe-le toi-même (claude plugin marketplace add Unity-Technologies/unity-agent-plugin puis claude plugin install unity@unity-agent-plugin), ainsi que le CLI, l'éditeur Unity 6 et le module Web s'ils manquent. Si le plugin ne se charge qu'après un redémarrage de session, ou si une connexion à mon compte Unity est nécessaire, mets-le dans ton message de préflight.

Projet en plateforme Web dès le départ, portrait, contrôles tactiles à un doigt, URP, textures légères, pas de VFX Graph ni de compute shaders : le jeu doit tourner dans Safari sur iPhone. Rien n'est terminé tant que tu n'y as pas joué : compile, lance le Play mode, simule les inputs, regarde des captures, lis les logs. Deux pièges connus : une erreur de compilation met l'éditeur en Safe Mode et coupe la connexion, et le Play mode peut se figer si la fenêtre Unity passe en arrière-plan.

Je teste moi-même dans l'éditeur entre deux demandes : appuyer sur Play depuis n'importe quelle scène doit lancer le jeu, la souris doit remplacer le doigt, et la vue Game doit être en Device Simulator (iPhone, portrait). Quand tu as fini une demande, dis-le clairement et laisse l'éditeur hors Play mode.

Higgsfield, crédits illimités : sers-t'en sans compter, pour tout ce qui est image, vidéo et audio.

- Images : Nano Banana Pro ou Nano Banana 3. Génère plusieurs variantes et garde la meilleure. Réutilise une même image de référence de style pour garder une DA cohérente.

- Vidéo : Seedance 2.5 ou Kling 4.5 Preview. Trailer ou fausse pub aux étapes clés, fonds animés, clips du deck.

- Audio : le moteur de ton choix selon qu'il s'agit de bruitages ou de musique. Nettoie avec ffmpeg (silences, volume, format).

Lance les générations en parallèle pendant que tu codes.

Blender sur le GPU Higgsfield : tu modélises, rigges et animes tout toi-même en Python, sans modèle de génération 3D.

- Pour chaque modèle : image Higgsfield d'abord (concept et planche face/profil/dos), puis modélisation, rig, animation, export FBX vers Unity.

- Travaille dans le Blender ouvert sur le bureau de la machine, pas en arrière-plan : je filme cette fenêtre.

- La location demande ma validation : fais-la au moment où je choisis l'idée (RTX PRO 6000 ou L40S). Dès qu'elle tourne, teste la chaîne complète avec un cube : rendu, export FBX, import Unity.

- La machine s'arrête après 10 minutes d'inactivité : groupe ton travail 3D et sauvegarde tout dans /project, un fichier numéroté par étape.

- Personnages segmentés : un objet par pièce, chaque pièce liée à un seul os. Animations bakées sur les os de déformation, un FBX par personnage avec toutes ses actions, Animator créé par script.

- Contrôle-toi à chaque passe : rendu gris sous plusieurs angles comparé à la planche, planche de poses par animation, boucles qui se referment. Une collision se corrige en reformant les pièces, pas l'animation.

- Rends un turntable de chaque modèle terminé et garde-le dans Media/.

Claude in Chrome, autant que tu veux : recherche, Google Slides, test des builds, site Higgsfield.

# Builds

Je réserve les builds aux étapes clés : n'en génère un que quand je le demande.

Quand je dis « génère un build » :

1. Build Web complet dans Builds/Build vN/. N s'incrémente et on n'écrase jamais un build.

2. Mise à jour de Builds/index.html, une page d'accueil qui liste tous les builds.

3. Test du build dans Chrome via le serveur local, fenêtre au format téléphone.

4. Commit git du projet et tag build-vN. Le dossier Builds/ reste hors de git.

5. Tu me dis ce qui a changé en trois lignes.

Mets en place un npm run dev à la racine : il serve Builds/ sur le réseau local, pas seulement sur localhost, et affiche l'adresse à ouvrir depuis mon iPhone. Les builds doivent fonctionner en HTTP simple : compression Gzip et Decompression Fallback activé. Template PWA, zones sûres de l'iPhone respectées.

# Mémoire entre sessions

Chaque session repart de zéro : c'est à toi d'écrire ce dont tu auras besoin. Le test : une session sans aucun contexte doit pouvoir reprendre le travail en deux minutes de lecture.

Structure suggérée, à adapter :

- CLAUDE.md à la racine, court : le projet en quelques lignes, les commandes qui marchent, où trouver le reste (dont docs/BRIEF.md).

- docs/JEU.md : concept, boucle de jeu, bible de DA.

- docs/ETAT.md : fait, en cours, à faire, bugs connus. Réécris-le au lieu d'empiler.

- docs/PIPELINE.md : les recettes qui marchent pour chaque outil, les pièges rencontrés et la raison des choix importants.

Mets-les à jour aux jalons (fin de phase, build, avant de t'arrêter), pas à chaque action. Ces docs décrivent, elles ne t'enferment pas : tu peux changer d'avis sur tout, il suffit de les corriger. Supprime ce qui est périmé.
