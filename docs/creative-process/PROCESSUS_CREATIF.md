# Dossier de Processus Créatif : Minuit à l'Abri

> Construit avant toute écriture de code applicatif. Direction Artistique validée pour le site statique privé « Minuit à l'Abri » (logo « L'Arche Étoilée »).

## 1. Décryptage, Matrice Concurrentielle & Logo Test
- **Cible & Tension Émotionnelle** : Des proches (amis, meilleurs amis) qui ouvrent un lien personnel le soir du 24 décembre 2026 ou quelques heures avant minuit. L'objectif émotionnel est unique : créer une attente calme et feutrée qui bascule exactement à minuit en un cadeau intime, mémorable et conservable (image PNG + QR code de réouverture).
- **Analyse Concurrentielle (Matrice 2×2)** : Le marché des cartes de vœux numériques oscille entre des e-cartes flashy saturées de rouge/vert criard et des templates SaaS génériques sombres à néons violets. « Minuit à l'Abri » occupe le quadrant *éditorial nocturne chaleureux & objet de collection* : sobriété d'un livret d'hiver sur papier ivoire, éclairé à la bougie dorée et au cuivre.
- **Test du Logo (L'Arche Étoilée)** : Même sans nom de marque, la silhouette architecturale d'un toit-sapin abritant une fenêtre cintrée dorée sous une étoile à quatre branches, la palette nuit profonde / ivoire / sapin / or, la typographie `Cormorant Garamond` associée aux chiffres tabulaires `JetBrains Mono` et la carte collector inclinable signent immédiatement un refuge d'hiver personnel et artisanal.

## 2. Métaphore Visuelle, Moodboard & Point Focal
- **Métaphore Centrale (0,5 seconde sans lire)** : Une veille d'hiver devant une fenêtre éclairée. La nuit bleue profonde protège un abri discret ; à minuit pile, un traîneau glisse dans le ciel doré, un sapin s'élève au centre, les paquets se déposent à ses pieds et l'enveloppe s'ouvre sur la carte de vœux dédiée.
- **Point Focal Unique du Hero** : Pendant le décompte, le cadran d'anneaux horaires concentriques autour du temps restant occupe seul le centre, avec une respiration large tout autour. À minuit, le point focal bascule vers le sapin central et le cadeau principal. Sur la vue carte, la carte collector 3D est l'unique protagoniste.
- **White Space vs Empty Space** : Chaque écran respire sur une grille centrée à 100 % de la hauteur (`100dvh`), marge latérale fluide `clamp(1rem, 4vw, 3rem)`, aucun empilement de widgets ou de badges flottants superflus. Le bouton d'aperçu de minuit et le sélecteur audio restent discrets en périphérie.

## 3. Architecture Typographique & Système Chromatique
- **Trio Typographique Choisi** :
  - *Display / Titres* : `Cormorant Garamond` (500, 600, 700, italique 500), approche légèrement resserrée (`-0.02em`), hauteur de ligne `1.06`. Apporte noblesse éditoriale et chaleur littéraire.
  - *Corps & Interface* : `DM Sans` (400, 500, 600), tailles fluides `0.95rem` à `1.125rem`, hauteur de ligne `1.55`. Lisibilité nette dès `320px` de large.
  - *Chiffres & Horlogerie* : `JetBrains Mono` (400, 500, `font-variant-numeric: tabular-nums`) pour éviter toute secousse horizontale pendant le décompte seconde par seconde.
- **Palette Sémantique (Ratio 60/28/9/3 & Contraste WCAG AA)** :
  - *Nuit & Profondeur (60 %)* : `#0E1728` (fond principal) et `#152238` (surface secondaire relevée).
  - *Papier & Lecture (28 %)* : `#F6EFE2` (ivoire, contraste `15.8:1` sur `#0E1728`), `#ECE2CE` (crème, contraste `13.8:1` sur `#0E1728`), `#162033` (encre sur papier, contraste `14.3:1` sur `#F6EFE2`).
  - *Sapin & Chaleur (9 %)* : `#1D4237` (sapin profond, contraste `9.7:1` sur `#F6EFE2`), `#9E4A24` (cuivre, contraste `5.5:1` sur `#F6EFE2`).
  - *Or Signature (3 %)* : `#E8BE6A` (étoile, anneau actif, focus et filet fin, contraste `10.2:1` sur `#0E1728`).
  - *Couleur individuelle de carte* : teinte propre à chaque destinataire appliquée en ruban, lueur de cadeau et filet d'en-tête, avec texte noir/ivoire sélectionné automatiquement selon la luminance relative.

## 4. Sitemap Complet & Arc Narratif de Conversion
- **Arborescence (Application Mono-Page Statique)** :
  - `/` : expérience publique générique (décompte vers minuit, scène festive, carte commune « Joyeux Noël »).
  - `/#c=<idAléatoire>.<cléBase64url>` : même coquille statique déchiffrant localement via WebCrypto la carte chiffrée `/cards/<idAléatoire>.enc` (aucune clé envoyée au serveur).
  - `/?preview` : raccourci discret permettant de déclencher l'aperçu de minuit avant l'heure locale.
- **Séquence Narrative de l'Expérience** :
  1. *Écran d'attente (Décompte)* : emblème « L'Arche Étoilée », promesse sobre (« Minuit à l'Abri »), cadran en anneaux vers le 25 décembre 2026 à `00:00` heure locale, contrôle sonore optionnel et lien discret « Aperçu de minuit ».
  2. *Transition de minuit* : un rideau nocturne monte depuis le bas avec recul 3D du décompte.
  3. *Scène du traîneau* : un traîneau vectoriel traverse l'arc étoilé avec une traînée de poudre dorée sur canvas et fait apparaître « Joyeux Noël ».
  4. *Éclosion du sapin et des cadeaux* : le sapin central s'élève du sol enneigé, puis trois cadeaux tombent et rebondissent autour de son pied.
  5. *Invitation à ouvrir* : le texte « Ouvre ton cadeau » apparaît ; un clic ouvre le ruban et le couvercle en 3D CSS.
  6. *Carte personnalisée collector* : carte ivoire inclinable (pointeur / gyroscope) au prénom et à la couleur du proche, texte chaleureux ou lettre dédiée, QR code vers le lien complet et bouton de téléchargement PNG.
  7. *Clôture sobre* : options discrètes pour copier le lien, rejouer la scène ou basculer la bande sonore (boîte à musique, cheminée, coupé).

## 5. Stratégie SEO Sémantique & Technique
- **Intention & Indexation** : Page privée à usage familial/amical ; `robots` en `noindex, nofollow` afin d'éviter l'exposition inutile d'un site personnel. `<title>` court (« Minuit à l'Abri »), `meta description` sobre, `<h1>` unique par état visible.
- **Hiérarchie Sémantique & Accessibilité** : Structure `<header>`, `<main>`, `<footer>`, `aria-live="polite"` sur le statut de transition, `aria-label` explicite sur chaque bouton icône, zones tactiles `>= 44px`, anneau `:focus-visible` bicolore (`#E8BE6A` + `#0E1728`).
- **Données Structurées JSON-LD** : Aucun schéma commercial superflu (site privé non indexé) ; Open Graph minimal générique sans donnée personnelle.
- **Budget Performance** : Poids total hors polices `< 400 Ko` (cible `< 140 Ko` non compressé), zéro framework, zéro dépendance serveur, `font-display: swap`, zéro décalage de mise en page (`CLS = 0`).

## 6. Chorégraphie Motion & Rythme Éditorial
- **Moments Signature (3 au total)** :
  1. *Bascule 3D entre écrans* : perspective CSS (`perspective: 1200px`, `rotateX`/`rotateY`/`translateZ`) fluide à 60 fps uniquement via `transform` et `opacity`.
  2. *Révélation de minuit* : montée du rideau nocturne, traversée du traîneau avec poussière dorée, jaillissement du sapin et chute des cadeaux sur courbe amortie `cubic-bezier(0.22, 1, 0.36, 1)`.
  3. *Carte collector 3D* : inclinaison douce (`<= 8deg`) suivant le pointeur ou le gyroscope avec reflet soyeux diagonal.
- **Accessibilité Mouvement** : Sous `@media (prefers-reduced-motion: reduce)`, la neige, le scintillement continu, la trajectoire du traîneau, les rotations 3D et le tilt de la carte sont désactivés au profit d'un fondu calme et d'un affichage immédiat de chaque étape.
