# Cahier des Charges Technique (CDC v2) : Cartes VIP Collector (US-01)

- **Projet** : Minuit à l'Abri (`Noel-2026`)
- **Story liée** : `US-01` (Modèles graphiques collector, relief 3D, indicateurs Wrapped VIP & cryptographie)
- **Statut** : Stage 1A v2 (Spécification technique source de vérité mise à jour)
- **Contraintes de rédaction** : Zéro code applicatif produit à ce stDestinataire C, zéro tiret cadratin, aucune modification des fichiers métier (`public/`, `scripts/`, `tests/`, `cartes.json`).

---

## 1. Contexte, périmètre & veille GitHub-First

### 1.1 Objectif v2
Étendre le système de cartes chiffrées de Noël 2026 avec **4 modèles collector VIP exclusifs** (`papillon`, `velours-chic`, `minimal-atelier`, `rose-chauve-souris`), incluant :
1. Extension rétrocompatible du schéma chiffré (`style` optionnel dans `crypto.mjs`).
2. Activation automatique du style à l'ouverture et cloisonnement strict de `.template-picker` entre destinataires.
3. Suppression totale de toute mention `"Édition ..."` et de toute date sur la face des 4 cartes VIP (conservation des dates/souvenirs uniquement via le lien chiffré encodé dans le QR code).
4. Relief 3D renforcé (`translateZ(28px..42px)`, tranche visible, angle de respiration amplifié, ombres portées dynamiques) et parité stricte DOM/SVG <-> Export PNG `1080x1440`.
5. Indicateurs de chapitres Wrapped personnalisés selon `card.style` dans `wrapped.mjs`.

### 1.2 Décision GitHub-First & audit de licences SPDX
Conformément au protocole `github-first-scout`, la veille `"svg hand drawn butterfly botanical card css"` et `"greeting card canvas svg"` n'a retenu aucun dépôt externe pertinent. Le projet conserve :
- `public/js/vendor/qrcode.mjs` (licence **MIT**).
- WebCrypto natif (`SubtleCrypto`, AES-256-GCM) sans dépendance runtime.

**Décision d'architecture** : implémentation sur-mesure **100 % DOM/SVG natif** (`document.createElementNS`, zéro `innerHTML`) et **Canvas 2D natif** (`Path2D` / `bezierCurveTo`), **zéro nouvelle dépendance npm**.

---

## 2. Schéma de données & chiffrement (`crypto.mjs`)

### 2.1 Liste blanche stricte `ALLOWED_STYLES`
Dans `public/js/crypto.mjs`, exporter la liste blanche :

```js
export const ALLOWED_STYLES = new Set([
  'rouge',
  'neige',
  'nuit',
  'signature',
  'papillon',
  'velours-chic',
  'minimal-atelier',
  'rose-chauve-souris',
]);
```

### 2.2 Évolution de `validateCardPayload(raw)`
- Le champ `style` est optionnel dans `cartes.json` et dans le JSON déchiffré.
- **Règles de validation** :
  1. Si `source.style === undefined || source.style === null` : champ omis dans `clean` (rétrocompatibilité binaire totale ; repli sur `'rouge'` côté UI).
  2. Si `source.style` est fourni : `typeof source.style === 'string'` obligatoire (sinon `throw new Error('Style de carte invalide')`).
  3. Normalisation : `source.style.trim().toLowerCase()`.
  4. Si chaîne vide `''` : ignorée (équivalent à absent).
  5. Si non présente dans `ALLOWED_STYLES` : lever `new Error('Style de carte invalide')`.
  6. Sinon, affecter `clean.style = style`.

### 2.3 Chiffrement & zéro fuite dans `public/`
- `style` est chiffré dans l'enveloppe binaire `[version(1) | iv(12) | ciphertext+tag]` (AES-256-GCM, `ENVELOPE_VERSION = 0x01`, AAD `noel-2026:v1:<cardId>`).
- `scripts/build-cards.mjs` s'appuie déjà sur `validateCardPayload()` puis `encryptCardPayload()` : aucune fuite de `style`, prénom ou contenu VIP dans `public/`.

---

## 3. Sélection automatique, confidentialité & règle zéro date/édition VIP

### 3.1 Activation automatique & isolation de `.template-picker`
- À l'ouverture dans `public/js/app.mjs` : `initialTemplate = currentCard.style ?? 'rouge'`.
- `COLLECTOR_TEMPLATES` dans `public/js/card-templates.mjs` reste strictement limité aux 4 styles classiques (`['rouge', 'neige', 'nuit', 'signature']`) pour préserver la compatibilité avec `tests/cards.test.mjs`.
- Un registre séparé `VIP_TEMPLATES` référence les 4 styles sur-mesure avec libellés éditoriaux neutres :
  - `'papillon'` (Destinataire A) : `'Papillons Violets'`
  - `'velours-chic'` (Destinataire B) : `'Nocturne Cramoisi'`
  - `'minimal-atelier'` (Destinataire C) : `'Atelier Minimal'`
  - `'rose-chauve-souris'` (Destinataire D) : `'Rose Poudré'`
- **Cloisonnement UI (`immersion-ui.mjs`)** :
  - `public/index.html` conserve uniquement les 4 boutons classiques dans `.template-picker`.
  - Si et seulement si `defaultTemplate` appartient à `VIP_TEMPLATES`, `initImmersionLayer()` crée **1 seul bouton** via `document.createElement('button')` (`data-template="<style>"`, `data-vip-template="true"`, `aria-pressed="true"`) et le pré-insère (`prepend`) en tête de `.template-picker`, en passant les 4 classiques à `aria-pressed="false"`.
  - Les 3 autres styles VIP n'apparaissent jamais dans le sélecteur d'une destinataire.

### 3.2 Règle absolue : zéro mention `"Édition ..."` et zéro date sur la face des cartes VIP
Pour les 4 styles VIP (`papillon`, `velours-chic`, `minimal-atelier`, `rose-chauve-souris`), **aussi bien en DOM qu'en export PNG `1080x1440`** :
1. **Suppression des mentions `"Édition ..."`** : aucun badge `"Édition spéciale"`, `"Édition publique"` ou `"Édition 2026"`. Si un badge discret est affiché, il utilise un libellé sans le mot édition ni date (ex. `'Pour toi'`, `'Atelier'`, `'Cœur'`, ou badge omis au profit de l'ornement d'en-tête).
2. **Suppression de toute date sur la face** :
   - Aucun tag `"25 DÉC"`, `"25.12"`, `"24 décembre 2026"`, `"X MOIS · 25.12"` ni `"MINUIT À L'ABRI · 2026"`.
   - Dans le pied de carte VIP (DOM + PNG) : remplacer `"MINUIT À L'ABRI · 2026"` par une ligne sobre sans date (ex. `"MINUIT À L'ABRI"`) et ne **jamais** injecter le repli par défaut `'25 décembre 2026'` pour la signature (`card.signature ?? ''`, ou signature personnelle fournie sans date).
   - Les métadonnées temporelles et souvenirs sont uniquement accessibles via le lien chiffré encodé dans le QR code (`#c=<cardId>.<key>`).

---

## 4. Architecture du relief 3D renforcé (`collectors.css` & `card-render.mjs`)

### 4.1 Correction structurelle `preserve-3d` sans aplatissement
En CSS, `overflow: hidden` sur `.sc-card` aplatit les enfants `transform-style: preserve-3d` et annule les translations `translateZ(...)`. Pour obtenir un **vrai relief 3D multicouche** sur les cartes VIP :
1. `.sc-card--vip` (ou `.collector-card[data-vip="true"] .sc-card`) conserve `transform-style: preserve-3d` et **n'applique pas** `overflow: hidden` directement sur le conteneur porteur des calques 3D.
2. Un sous-conteneur dédié `.sc-vip-surface` porte le fond papier/velours, la bordure, le `border-radius: 22px` et `overflow: hidden`, tandis que les calques d'ornements `.sc-vip-float` sont placés au-dessus en `transform-style: preserve-3d` avec des élévations réelles `translateZ(28px)` à `translateZ(42px)`.

### 4.2 Tranche de carte visible & angle de respiration renforcé
- **Tranche matérielle visible** :
  - Pseudo-élément `.sc-vip-card::before` (ou couche `.sc-vip-edge`) placé à `translateZ(-7px)` avec décalage subtil `(0, 5px)`, épaisseur visuelle `6px` à `8px` teintée selon le modèle (ex. lilas soutenu `#9E78CE` pour `papillon`, bleu nuit `#090F1E` pour `velours-chic`, carton coton chaud `#DDD5C7` pour `minimal-atelier`, rose framboise `#C98DA2` pour `rose-chauve-souris`) et `box-shadow` multi-niveaux.
- **Respiration 3D plus marquée** :
  - Animation dédiée `.tilt-stage--vip:not(.is-user-active) .tilt-card` oscillant entre `rotateX(+-3.2deg)` et `rotateY(+-6.2deg)` (contre `+-1.6deg / +-3deg` sur les classiques), et interaction pointeur/gyroscope portée à `+-10deg` dans `card-render.mjs` (paramétrée proprement via `--tilt-max-deg`).
- **Ombres portées réelles sur calques détachés** :
  - Chaque élément détaché (`translateZ(28px..42px)`) projette une ombre portée directionnelle dynamique pilotée par `--px` / `--py` via `filter: drop-shadow(calc(var(--px, 0) * -6px) calc(8px - var(--py, 0) * 5px) 8px rgba(15, 10, 28, 0.28))`.
- **Repli `prefers-reduced-motion: reduce`** : désactivation complète de la respiration et des décalages `translateZ` / `rotateY` (`transform: none !important`, `animation: none !important`).

---

## 5. Spécification des 4 modèles VIP (Parité DOM/SVG <-> Export PNG `1080x1440`)

### 5.1 Organisation modulaire
- `public/js/card-templates-vip.mjs` : builders DOM + SVG (`createElementNS`, zéro `innerHTML`), exportant `VIP_TEMPLATES` et `VIP_BUILDERS`.
- `public/js/card-png-vip.mjs` : builders Canvas 2D `1080x1440` (`Path2D` / `bezierCurveTo`), exportant `VIP_PNG_DRAWERS`.
- Enregistrement obligatoire des 2 nouveaux fichiers dans `SHELL_URLS` de `public/sw.js` (tout en conservant `'noel-2026-v4'` exigé par `tests/pwa.test.mjs`) et ajout à la liste d'audit de `tests/pwa.test.mjs`.

### 5.2 Modèle 1 : `papillon` (Destinataire A | Libellé : `Papillons Violets`)
- **Palette & WCAG** : fond dégrDestinataire C `#F5EEFC` -> `#EFE4FA` -> `#E8DAF7`, double bordure `#C7ACE8` / `rgba(107, 63, 160, 0.34)`, encre prune `#2B1742` (`14.20:1` / `12.12:1` AAA), accents améthyste `#6B3FA0` (`6.51:1` / `5.56:1` AA+). Zéro date, zéro `"Édition"`.
- **Relief 3D & illustration** :
  - Fines branches violettes courbes en trait plume (`stroke="#6B3FA0"`, `stroke-linecap="round"`) posées en plan intermédiaire (`translateZ(28px)`).
  - **Papillons 3D aux ailes pliées** : en DOM, chaque papillon est composé de 2 demi-ailes SVG gauche/droite pivotées en 3D (`rotateY(-26deg)` et `rotateY(26deg)`) sur leur axe dorsal à `translateZ(36px..42px)`, avec ombre portée réelle et nervures asymétriques en courbes de Bézier + pointillés de vol.
  - **Parité PNG `1080x1440`** : mêmes branches, pointillés `setLineDash([4, 10])` et papillons en perspective douce (raccourci perspectif sur l'aile repliée + ombre portée Canvas).

### 5.3 Modèle 2 : `velours-chic` (Destinataire B | Libellé : `Nocturne Cramoisi`)
- **Palette & WCAG** : esthétique Pinterest dark feminine chic. Cadre extérieur et ombres bleu nuit `#0D162C` / `#162544`, velours intérieur cramoisi `#7A0F1E` -> `#4A0813`, encre ivoire parchemin `#FAF3EC` (`9.97:1` -> `14.30:1` AAA), accents platine rosé `#D8DEE9` / `#E5D4D8` (`8.12:1` AAA) et filet éditorial noir/nuit `#090F1E`. Zéro date, zéro `"Édition"`.
- **Relief 3D & illustration** :
  - **Sceau de cire cramoisi** (en `translateZ(38px)` avec ombre portée réelle) : silhouette organique à 8 lobes `#5C0915`, cœur en relief `#8C1324`, liseré platine rosé et étoile fine `#FAF3EC`.
  - **Nœud chic éditorial** (ruban stylisé en trait fin/remplissage bordeaux et liseré platine, détaché à `translateZ(32px)`).
  - **Parité PNG `1080x1440`** : cadre bleu nuit, dégrDestinataire C cramoisi, filets éditoriaux, sceau de cire et nœud reproduits au Canvas 2D.

### 5.4 Modèle 3 : `minimal-atelier` (Destinataire C | Libellé : `Atelier Minimal`)
- **Palette & WCAG** : papier coton blanc cassé chaud `#F7F4EE`, encre fusain doux `#232326` (`14.28:1` AAA). Touches douces : sauge antique `#5D7564` (`4.56:1` AA), terracotta rosé `#B85D4B` (`4.07:1`), ocre sable `#C59B5F` (`2.32:1`). Terracotta et ocre sont strictement réservés aux tracés décoratifs `aria-hidden="true"`. Zéro date, zéro `"Édition"`.
- **Relief 3D & illustration** :
  - Double filet architectural `1px` et 4 repères d'angle d'atelier (`#232326`).
  - Timbre d'atelier minimal sans date (ex. monogramme / repère `« ATELIER »` encadré `1px`, zéro mention `25.12` ni `X MOIS`).
  - Fine branche botanique (`#5D7564`, baies `#B85D4B`) et micro-étoiles (`#C59B5F`).
  - **Vignettes chien & câlin minimalistes** : deux micro-illustrations continues en trait monolinéaire doux (`1.3px`, `stroke-linecap="round"`, `#232326` avec touche `#B85D4B` / `#C59B5F`) : une silhouette de petit chien stylisé et un pictogramme minimaliste de câlin, détachés en calques `translateZ(30px..36px)` avec ombre portée douce.
  - **Parité PNG `1080x1440`** : double filet, repères d'angle, timbre sans date, branche botanique et vignettes chien & câlin reproduits par `Path2D` / `bezierCurveTo`.

### 5.5 Modèle 4 : `rose-chauve-souris` (Destinataire D | Libellé : `Rose Poudré`)
- **Palette & WCAG vérifiés** :
  - Fond dégrDestinataire C rose poudré / framboise douce : `#FFF2F6` (haut) -> `#FCE2EB` (milieu) -> `#F3C4D4` (bas).
  - Encre principale (texte, titre, signature) : bordeaux prune profond `#3B1322` (ratio **`14.81:1`** sur `#FFF2F6`, **`10.49:1`** sur `#F3C4D4`, WCAG AAA).
  - Accent texte/filets : framboise profond `#832A4B` (ratio **`8.04:1`** sur `#FFF2F6`, **`5.70:1`** sur `#F3C4D4`, WCAG AA+).
  - Accent nocturne mignon (chauve-souris & détails) : prune nocturne `#5A3A48` (ratio **`9.04:1`** / **`6.40:1`**, WCAG AA+).
  - Zéro date, zéro `"Édition"`.
- **Relief 3D & illustration** :
  - **Fleurs délicates** à 5 pétales en trait fin `#832A4B` et cœur poudré, réparties aux angles floraux (`translateZ(28px)`).
  - **Épingles décoratives perlées** (tête nacrée `#FFFDF9` cerclée `#832A4B` + tige fine oblique) piquées sur le cadre (`translateZ(34px)`).
  - **Nœud papillon / ruban chic** en tête ou bordure (`translateZ(36px)` avec ombre portée).
  - **Chauve-souris dessinée mignonne** (oreilles arrondies douces, ailes festonnées symétriques en courbes de Bézier `#5A3A48`, joues rosées `#E38AA7` et petits yeux ronds brillants `#FFFDF9`), détachée à `translateZ(42px)` avec ombre portée réelle.
  - **Parité PNG `1080x1440`** : dégrDestinataire C rose poudré, fleurs, épingles perlées, nœud chic et chauve-souris mignonne reproduits à l'identique en Canvas 2D.

---

## 6. Indicateurs de chapitres Wrapped personnalisés (`wrapped.mjs`)

### 6.1 Contrat d'interface (`wrapped.mjs` & CSS)
- `createWrappedController(opts)` lit `opts.card.style` (validé contre `VIP_TEMPLATES`, sinon mode barre classique conservé).
- `#wrapped-progress` reçoit l'attribut `data-wrapped-style="<style>"` (ex. `papillon`, `velours-chic`, `minimal-atelier`, `rose-chauve-souris`).
- Chaque item correspondant aux slides (`0..slides.length - 1`) devient un indicateur thématique accessible (`data-state="done|active|todo"`, attribut `--fill` `[0..1]` ou classe active) tout en conservant le pilotage temporel à `60 fps` de `updateProgressFills(...)` :
  1. **`papillon` (Destinataire A)** : papillons violets SVG (`createElementNS`) dont les ailes battent doucement sur l'indicateur actif (`@keyframes` CSS désactivé sous `prefers-reduced-motion`).
  2. **`velours-chic` (Destinataire B)** : **pièce 3D animée qui tourne à Pile ou Face (`rotateY`)** entre les chapitres (face Pile cramoisi `#7A0F1E`, face Face bleu nuit `#0D162C` cerclée platine `#D8DEE9`, rotation `180deg` fluide au changement de chapitre et léger reflet sur la tranche).
  3. **`minimal-atelier` (Destinataire C)** : cercles minimalistes stylés à **double filet** (`1px`) affichant les chiffres **`1`** et **`2`** pour les 2 chapitres (et symbole `✦` ou `3` pour la carte finale), en encre `#F7F4EE` / `#C59B5F` sur le fond sombre Wrapped.
  4. **`rose-chauve-souris` (Destinataire D)** : **médaillons fleuris `1` et `2` rose doux** (couronne de pétales SVG/CSS autour des chiffres `1` et `2`, et `✦` fleuri pour la carte), teinte rose poudré `#F3C4D4` / `#FFF2F6`.
- Les indicateurs personnalisés respectent `min-height: 44px` si rendus interactifs ou restent non intrusifs (`aria-hidden="true"` sur `#wrapped-progress` déjà en place dans `index.html`, pilotés via les zones tactiles et boutons `Précédent`/`Suivant`).

---

## 7. Budgets techniques, accessibilité & matrice de risques

### 7.1 Budgets & garde-fous
- **Budget CSS + JS additionnel non compressé** :
  - Cible de référence v1 : `< 18 Ko`. En v2 (avec 4e modèle Destinataire D, relief `translateZ`, vignettes chien & câlin et 4 indicateurs Wrapped), viser une factorisation stricte des primitives SVG/Canvas afin de **rester sous `24 Ko` maximum non compressé** (objectif optimisé : `18 à 22 Ko`, soit CSS `<= 6,5 Ko`, `card-templates-vip.mjs <= 6,5 Ko`, `card-png-vip.mjs <= 6,5 Ko`, colle `crypto.mjs` / `wrapped.mjs` / `immersion-ui.mjs` / `app.mjs` / `card-render.mjs` `<= 2,5 Ko`).
- **Sécurité DOM** : `0` `innerHTML`, `0` tiret cadratin (`\u2014`), `100 %` `createElement` / `createElementNS` / `textContent`.
- **Responsive & ergonomie** : `scrollWidth <= clientWidth` dès `320px`, cibles tactiles `.template-btn` `>= 44px`, `prefers-reduced-motion: reduce` respecté sur tous les effets 3D, battements de papillons et rotations de pièce.

### 7.2 Matrice de risques v2

| Risque | Impact | Probabilité | Mesure d'atténuation |
| :--- | :--- | :--- | :--- |
| Aplatissement du relief `translateZ(28..42px)` à cause d'un `overflow: hidden` parent | Élevé | Élevée | Séparer `.sc-vip-surface` (`overflow: hidden`) de `.sc-vip-card` et `.sc-vip-float` (`transform-style: preserve-3d`). |
| Fuite de date (`25 décembre 2026` ou `25.12`) via repli par défaut dans `card-templates.mjs` / `card-png.mjs` / `wrapped.mjs` | Élevé | Moyenne | Surcharger explicitement le contexte VIP (`signature`, `badge`, `footerKicker`) sans date par défaut et bloquer `"Édition"`/`"25"` en test unitaire sur les rendus VIP. |
| Dépassement du budget poids suite aux 4 modèles + indicateurs Wrapped | Moyen | Moyenne | Paramétrer 1 helper par famille de forme (papillon, fleur, étoile, médaillon) partagé en SVG et en Canvas `Path2D`. |
| Rupture de `tests/cards.test.mjs` ou `tests/pwa.test.mjs` | Élevé | Faible | Garder `COLLECTOR_TEMPLATES` à 4 entrées, conserver `'noel-2026-v4'` dans `sw.js` et ajouter les nouveaux `.mjs` dans `SHELL_URLS` et `tests/pwa.test.mjs`. |
| Lisibilité / débordement à `320px` avec 5 boutons `.template-btn` et les ornements `translateZ` | Moyen | Moyenne | Tester Playwright à `320px`, `390px` et `1366px` ; contenir les ornements flottants dans l'enveloppe horizontale de la carte. |
