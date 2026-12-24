# Cahier des Charges Technique (CDC) : Cartes VIP Collector (US-01)

- **Projet** : Minuit à l'Abri (`Noel-2026`)
- **Story liée** : `US-01` (Modèles graphiques collector & intégration cryptographique)
- **Statut** : Stage 1A (Spécification technique source de vérité)
- **Contraintes de rédaction** : Zéro code applicatif produit à ce stade, zéro tiret cadratin, aucune modification des fichiers métier (`public/`, `scripts/`, `tests/`, `cartes.json`).

---

## 1. Contexte, périmètre & veille GitHub-First

### 1.1 Objectif
Ajouter 3 modèles collector exclusifs (`papillon`, `velours-chic`, `minimal-atelier`) au système de cartes chiffrées de Noël 2026, avec :
1. Extension rétrocompatible du schéma chiffré (`style` optionnel dans `crypto.mjs`).
2. Activation automatique du style à l'ouverture et cloisonnement strict des sélecteurs entre destinataires.
3. Parité visuelle stricte entre le rendu DOM/SVG (`card-templates.mjs` + `collectors.css`) et l'export PNG haute définition `1080x1440` (`card-png.mjs`).

### 1.2 Décision GitHub-First & audit de licences SPDX
Conformément au protocole `github-first-scout`, une recherche sur les mots-clés `"svg hand drawn butterfly botanical card css"` et `"greeting card canvas svg"` n'a identifié aucun dépôt externe pertinent justifiant une dépendance tierce.
Le projet embarque déjà :
- `public/js/vendor/qrcode.mjs` (licence **MIT**, conservé tel quel).
- WebCrypto natif (`SubtleCrypto`, AES-256-GCM) sans dépendance runtime.

**Décision d'architecture** : implémentation sur-mesure **100 % DOM/SVG natif** (`document.createElementNS`, zéro `innerHTML`) et **Canvas 2D natif** (`Path2D` / `bezierCurveTo`), **zéro nouvelle dépendance npm**.

---

## 2. Schéma de données & chiffrement (`crypto.mjs`)

### 2.1 Liste blanche stricte et normalisation
Dans `public/js/crypto.mjs`, ajouter la constante exportée :

```js
export const ALLOWED_STYLES = new Set([
  'rouge',
  'neige',
  'nuit',
  'signature',
  'papillon',
  'velours-chic',
  'minimal-atelier',
]);
```

### 2.2 Évolution de `validateCardPayload(raw)`
- Le champ `style` devient un attribut optionnel du payload de carte (`cartes.json` et JSON déchiffré).
- **Règles de validation** :
  1. Si `source.style === undefined || source.style === null` : champ omis dans l'objet `clean` retourné (rétrocompatibilité binaire totale avec les enveloppes existantes ; la couche UI applique `'rouge'` par défaut).
  2. Si `source.style` est fourni : `typeof source.style === 'string'` obligatoire (sinon `throw new Error('Style de carte invalide')`).
  3. Normalisation par `source.style.trim().toLowerCase()`.
  4. Si la chaîne normalisée est vide (`''`), elle est ignorée (comportement identique à l'absence de `style`).
  5. Sinon, vérification `ALLOWED_STYLES.has(style)` ; en cas d'échec, lever `new Error('Style de carte invalide')`.
  6. Si valide, affecter `clean.style = style`.

### 2.3 Chiffrement & zéro fuite dans `public/`
- `style` fait partie intégrante du JSON sérialisé avant chiffrement dans `encryptCardPayload(payload, cardId, keyBytes)`.
- L'enveloppe binaire `[version(1) | iv(12) | ciphertext+tag]` (AES-256-GCM, `ENVELOPE_VERSION = 0x01`, AAD `noel-2026:v1:<cardId>`) reste inchangée.
- `scripts/build-cards.mjs` passe déjà `rawWithDefault` dans `validateCardPayload()` puis `encryptCardPayload()` : aucune modification bloquante requise sur le script de compilation, et aucun identifiant de style ou prénom VIP n'est écrit en clair dans `public/`.

---

## 3. Sélection automatique & confidentialité inter-destinataires

### 3.1 Résolution du style par défaut à l'ouverture
Dans `public/js/app.mjs` (et `public/js/immersion-ui.mjs`) :
- À l'issue de `resolveCardFromHash()`, calculer le style initial :
  `initialTemplate = currentCard.style ?? 'rouge'`.
- Passer ce style initial à `initImmersionLayer({ ..., defaultTemplate: initialTemplate })` ainsi qu'au premier appel `renderCardDom({ cardEl }, currentCard, currentShareUrl, immersion.getTemplate())`.
- Conséquence : si une carte possède `style: 'papillon'` (ou `'velours-chic'`, `'minimal-atelier'`, ou même `'nuit'`), ce style est affiché immédiatement à l'ouverture de la carte au lieu de `'rouge'`.

### 3.2 Confidentialité dans `.template-picker`
Afin qu'un destinataire ne puisse pas deviner l'existence d'autres cartes ou styles personnalisés dédiés à d'autres personnes :
1. **Registres séparés** :
   - `COLLECTOR_TEMPLATES` dans `public/js/card-templates.mjs` reste strictement inchangé (`['rouge', 'neige', 'nuit', 'signature']`), ce qui garantit aussi la compatibilité avec le test existant dans `tests/cards.test.mjs`.
   - Un registre distinct `VIP_TEMPLATES` (ex. dans `public/js/card-templates-vip.mjs` ou `card-templates.mjs`) recense les libellés éditoriaux neutres des 3 modèles VIP :
     - `papillon` : `'Papillons Violets'`
     - `velours-chic` : `'Nocturne Cramoisi'`
     - `minimal-atelier` : `'Atelier Minimal'`
2. **Injection sélective côté DOM (`immersion-ui.mjs`)** :
   - Le HTML statique `public/index.html` conserve uniquement les 4 boutons classiques dans `.template-picker`.
   - Si et seulement si `defaultTemplate` appartient à `VIP_TEMPLATES` (`papillon`, `velours-chic`, `minimal-atelier`), `initImmersionLayer()` crée **1 seul bouton** via `document.createElement('button')` (`type="button"`, `className="template-btn"`, `data-template="<style>"`, `textContent="<Libellé neutre>"`, `aria-pressed="true"`) et l'insère **en tête** de `.template-picker` (`pickerEl.prepend(vipBtn)`).
   - Aucun bouton, texte ou libellé des deux autres styles VIP n'est ajouté au DOM.
   - Si `defaultTemplate` est absent ou fait partie des 4 styles classiques, aucun bouton supplémentaire n'est injecté, et `aria-pressed` est synchronisé sur les 4 boutons existants.
   - Limite de périmètre transparente : sur une application 100 % statique, les assets JS/CSS de rendu des 3 styles restent présents dans le bundle client, mais ne contiennent **aucune donnée personnelle** (ni prénom, ni message, ni lien vers un destinataire) et l'interface `.template-picker` n'expose jamais les autres styles VIP.

---

## 4. Spécification des 3 nouveaux modèles (Parité DOM/SVG <-> Export PNG `1080x1440`)

### 4.1 Architecture de parité et découpage anti-bloat
Pour respecter la limite de maintenance (`<= +35` lignes nettes sur les fichiers cœur lorsque possible) et le budget de taille `< 18 Ko`, les builders des 3 styles VIP sont isolés en deux modules dédiés légers :
- `public/js/card-templates-vip.mjs` : builders DOM + illustrations SVG (`createElementNS`, zéro `innerHTML`), exportant `VIP_TEMPLATES` et `VIP_BUILDERS`.
- `public/js/card-png-vip.mjs` : builders Canvas 2D `1080x1440` (`Path2D` / `bezierCurveTo`), exportant `VIP_PNG_DRAWERS`.
- `public/js/card-templates.mjs` et `public/js/card-png.mjs` importent ces dictionnaires et délèguent par simple lookup (`builders[templateId] ?? buildRougeCard`).
- **Exigence Service Worker (`public/sw.js`) & Tests PWA (`tests/pwa.test.mjs`)** :
  - Tout nouveau module ajouté dans `public/js/` doit être ajouté à `SHELL_URLS` dans `public/sw.js` tout en conservant le marqueur `'noel-2026-v4'` exigé par `tests/pwa.test.mjs`.
  - Ces nouveaux fichiers doivent également être couverts par le contrôle `tests/pwa.test.mjs` (zéro `.innerHTML`, zéro `\u2014`).

Chaque modèle partage le contrat structurel commun :
- En-tête : badge (`resolveCardHeadings(card).badge`), salutation (`greeting`), titre (`#card-name`), étiquette ou timbre de date.
- Corps : `appendMessageParagraphs(msg, card.texte)` côté DOM et `drawFittedBody(...)` côté PNG (`Cormorant Garamond`, ajustement dynamique de `36px` à `17px`).
- Pied de carte : mention `MINUIT À L'ABRI · 2026`, signature (`card.signature ?? '25 décembre 2026'`), QR code `#card-qr` sur cartouche `#FFFDF9` (`168px` DOM / `154px` dans cartouche `178x178` PNG).
- Bandeau optionnel : `resolveMarqueeText(card)` (marquee animé DOM, pilule statique PNG si non vide).

### 4.2 Modèle 1 : `papillon` (Exaucée | Libellé : `Papillons Violets`)
- **Identité visuelle** : papeterie poétique lavande et améthyste, légèreté aérienne et trait d'illustration artisanal à la plume.
- **Palette & contrastes WCAG 2.1 vérifiés** :
  - Fond papier : dégradé multi-teintes `#F5EEFC` (haut) -> `#EFE4FA` (milieu) -> `#E8DAF7` (bas).
  - Bordure double : externe `#C7ACE8` (`2px`), interne `rgba(107, 63, 160, 0.34)` (`1px`).
  - Encre principale (corps de texte, titre, signature) : prune profond `#2B1742` (ratio **`14.20:1`** sur `#F5EEFC`, **`12.12:1`** sur `#E8DAF7`, WCAG AAA).
  - Encre d'accent (badge, date, salutation, filets, tracés de papillons) : améthyste `#6B3FA0` (ratio **`6.51:1`** sur `#F5EEFC`, **`5.56:1`** sur `#E8DAF7`, WCAG AA+ / AAA grand texte).
  - Fond pilule badge / bandeau PNG : `#6B3FA0` avec texte `#FFFDF9` (ratio `6.98:1`), ou contour `#6B3FA0` sur `#F5EEFC`.
- **Illustrations trait fin plume (SVG DOM <-> Canvas 2D)** :
  - 3 papillons de tailles étagées (principal en haut à droite, moyen en marge gauche, petit au-dessus du pied de carte), positionnés sans chevaucher la zone de lecture du texte.
  - Géométrie partagée : ailes supérieures et inférieures asymétriques en courbes de Bézier cubiques (`C` en SVG, `bezierCurveTo` en Canvas 2D), nervures intérieures fines (`opacity: 0.45`), corps fuselé et 2 antennes courbes.
  - Attributs de trait : `stroke="#6B3FA0"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, lavis d'aile optionnel très léger `rgba(107, 63, 160, 0.09)` pour la profondeur sans alourdir.
  - Trajectoires de vol : 2 courbes organiques en pointillés fins (`stroke-dasharray="2 6"` en SVG, `setLineDash([4, 10])` en Canvas 2D).

### 4.3 Modèle 2 : `velours-chic` (Méla | Libellé : `Nocturne Cramoisi`)
- **Identité visuelle** : esthétique Pinterest dark feminine chic, éditorial haute couture associant velours cramoisi profond et encadrement bleu nuit.
- **Palette & contrastes WCAG 2.1 vérifiés** :
  - Encadrement extérieur & ombres : bleu nuit profond `#0D162C` (cadre externe / passe-partout) avec liseré intérieur `#162544` et ombre diffuse `rgba(9, 15, 30, 0.65)`.
  - Fond intérieur velours : dégradé radial/vertical cramoisi `#7A0F1E` (haut/centre éclairé) -> `#4A0813` (bords/bas).
  - Encre principale (titre, texte, signature) : ivoire parchemin `#FAF3EC` (ratio **`9.97:1`** sur `#7A0F1E`, **`14.30:1`** sur `#4A0813`, **`16.35:1`** sur `#0D162C`, WCAG AAA).
  - Accents secondaires (salutation, date, filets) : platine rosé / argent froid `#D8DEE9` (ratio **`8.12:1`** sur `#7A0F1E`, WCAG AAA) avec touche éditoriale `#E5D4D8`.
  - Filet éditorial Vogue/noir : double filet fin `#090F1E` (`1.5px`) doublé d'un liseré platine `rgba(216, 222, 233, 0.45)` (`1px`).
- **Ornement signature (sceau de cire cramoisi)** :
  - Sceau vectoriel placé en en-tête (ou coin supérieur droit éditorial) dessiné via `createElementNS` (DOM) et `Path2D`/courbes (PNG).
  - Constitution : silhouette organique irrégulière à 8 lobes doux (`#5C0915`), disque central en relief (`#8C1324`), liseré platine rosé discret (`rgba(229, 212, 216, 0.55)`) et étoile fine à 4 branches `#FAF3EC` au centre.
  - Badge pilule en fond bleu nuit `#0D162C`, bordure `1px solid rgba(216, 222, 233, 0.48)`, texte `#FAF3EC`.

### 4.4 Modèle 3 : `minimal-atelier` (Adé | Libellé : `Atelier Minimal`)
- **Identité visuelle** : papeterie d'atelier graphique épurée, précision typographique et micro-détails botaniques colorés avec retenue.
- **Palette & garde-fous WCAG 2.1 vérifiés** :
  - Fond papier coton blanc cassé chaud non pur : `#F7F4EE`.
  - Encre fusain/anthracite doux non pur : `#232326` (ratio **`14.28:1`** sur `#F7F4EE`, WCAG AAA ; valeur supérieure à `13.4:1`).
  - Touches de couleurs douces :
    - Sauge antique `#5D7564` (ratio **`4.56:1`** sur `#F7F4EE`, conforme WCAG AA pour texte et ornements).
    - Terracotta rosé `#B85D4B` (ratio `4.07:1` sur `#F7F4EE`).
    - Ocre sable `#C59B5F` (ratio `2.32:1` sur `#F7F4EE`).
  - **Règle stricte de contraste** : `#B85D4B` et `#C59B5F` étant inférieurs à `4.5:1` sur `#F7F4EE`, ils sont **exclusivement utilisés pour des éléments décoratifs non textuels** (`aria-hidden="true"` : tige, baies, micro-étoiles, points d'accent). Tout texte lisible (corps, badge, date, timbre, signature) utilise `#232326` (`14.28:1`) ou `#5D7564` (`4.56:1`).
- **Micro-détails d'atelier (DOM/SVG <-> Canvas 2D)** :
  - Double filet architectural `1px` : cadre externe `rgba(35, 35, 38, 0.22)` et cadre interne `rgba(35, 35, 38, 0.48)`.
  - 4 repères d'angle d'atelier (équerres de coupe fines `10px` en `#232326` à 55 % d'opacité aux 4 coins).
  - Timbre minimal en haut à droite : cartouche rectangulaire bordé `1px solid #232326`, police monospace en encre `#232326` affichant `« X MOIS · 25.12 »` (voir section 6 pour confirmation du `X` en `US-02`).
  - Fine branche botanique minimaliste en trait plume (`stroke-width: 1.1`, `stroke-linecap="round"`) en sauge antique `#5D7564` avec micro-baies `#B85D4B` et 3 micro-étoiles à 4 branches `#C59B5F` disposées en respiration autour de la séparation en-tête/corps.

---

## 5. Budgets techniques, accessibilité & qualité

### 5.1 Budget poids (CSS + JS non compressé)
- **Plafond contractuel** : **`< 18 Ko` (18 432 octets)** d'ajouts cumulés non compressés.
- **Répartition cible par fichier** :
  - `public/css/collectors.css` : `+ 4,5 Ko` max (styles des 3 cartes, thème pilules actives, responsive `320px`, `prefers-reduced-motion`).
  - `public/js/card-templates-vip.mjs` : `<= 5,5 Ko` (SVG/DOM pur factorisé via helpers de tracé).
  - `public/js/card-png-vip.mjs` : `<= 5,5 Ko` (Canvas 2D `1080x1440` factorisé via `Path2D`/courbes partagées).
  - `public/js/crypto.mjs` + `immersion-ui.mjs` + `app.mjs` + `card-templates.mjs` + `card-png.mjs` + `sw.js` : `+ 1,5 Ko` cumulés max.
  - **Total projeté** : `~ 15,5 à 17,0 Ko` (marge de sécurité `>= 1 Ko` sous le plafond de `18 Ko`).

### 5.2 Contraintes sécurité, DOM, responsive & motion
- **Sécurité DOM** : `0` `innerHTML`, `0` `outerHTML`, `0` `insertAdjacentHTML`. Tous les nœuds SVG sont créés via `document.createElementNS('http://www.w3.org/2000/svg', ...)` ; tout texte utilisateur passe par `textContent` / `createTextNode`.
- **Responsive 320px** :
  - `scrollWidth <= clientWidth` dès `320px` de largeur d'écran (mobile étroit).
  - Attention particulière au conteneur `.template-picker` avec 5 boutons (1 VIP + 4 classiques) et à `.sc-card` (`width: clamp(288px, 88vw, 390px)` ou ajustement de marge sur `<= 340px` pour absorber les `4px` de padding de `.tilt-stage--interactive` sans débordement horizontal).
- **Cibles tactiles** : tous les `.template-btn` (y compris le bouton VIP injecté) conservent `min-height: 44px` et un espacement `gap >= 0.45rem`.
- **Accessibilité & Motion** :
  - `prefers-reduced-motion: reduce` respecté : aucune animation continue sur les nouveaux ornements (papillons, sceau, branche) lorsque la préférence système est active, et marquee replié en bloc centré statique comme sur les 4 modèles existants.
  - Attributs `aria-hidden="true"` sur tous les SVG/ornements décoratifs.
  - Contraste actif du bouton sélectionné `.template-btn[aria-pressed="true"]` adapté si nécessaire tout en maintenant `>= 4.5:1`.

---

## 6. Découpage par lots & matrice de risques

### 6.1 Plan d'exécution par lots (Stage 1B -> Stage 4)
1. **Stage 1B (`unedy-design-da`)** : maquettes HTML interactives PC (`1366px`) + Mobile (`320px`/`390px`) des 3 styles (`papillon`, `velours-chic`, `minimal-atelier`) avec les 5 états et validation visuelle par le demandeur avant tout codage JS.
2. **Stage 2 (`unedy-bdd-tdd-tester`)** : tests RED dans `tests/cards.test.mjs` et `tests/pwa.test.mjs` couvrant :
   - Validation `ALLOWED_STYLES` (acceptation des 7 styles, rejet d'un style inconnu, rétrocompatibilité sans `style`).
   - Chiffrement/déchiffrement AES-256-GCM avec `style`.
   - Résolution du template par défaut (`resolveInitialTemplate`) et isolation de `.template-picker` (zéro fuite des 2 autres styles VIP).
   - Parité export PNG (`renderTemplateToPngBlob` / `drawers`) et contrôle des contrastes WCAG.
   - Budget `< 18 Ko`, `0` `innerHTML`, `0` tiret cadratin, validité `SHELL_URLS` dans `sw.js`.
3. **Stage 3 (`unedy-frontend-craft`)** : implémentation minimale GREEN (`crypto.mjs`, `card-templates-vip.mjs`, `card-templates.mjs`, `card-png-vip.mjs`, `card-png.mjs`, `immersion-ui.mjs`, `app.mjs`, `collectors.css`, `sw.js`), contrôle Doxygen et `vouh-surgeon.mjs --security`.
4. **Stage 4A & 4B (`unedy-redteam-auditor` + `unedy-qa-browser`)** : audit sécurité indépendant + recette Playwright sur `320px`, `390px` et `1366px`, vérification `scrollWidth <= clientWidth`, cibles `>= 44px`, console `0` erreur et comparaison visuelle DOM vs PNG `1080x1440`.

### 6.2 Risques identifiés et mesures d'atténuation

| Risque | Impact | Probabilité | Mesure d'atténuation |
| :--- | :--- | :--- | :--- |
| Débordement du budget additionnel `> 18 Ko` avec 3 illustrations SVG + Canvas détaillées | Moyen | Moyenne | Factoriser les primitives de tracé (1 fonction papillon paramétrée en échelle/rotation/miroir plutôt que 3 tracés complets dupliqués ; idem pour la branche et le sceau). |
| Régression du test `tests/cards.test.mjs` sur `COLLECTOR_TEMPLATES` | Élevé | Faible | Laisser `COLLECTOR_TEMPLATES` strictement à 4 entrées et isoler les 3 modèles VIP dans `VIP_TEMPLATES`. |
| Rupture de `tests/pwa.test.mjs` (version `sw.js` ou fichier absent de `SHELL_URLS`) | Élevé | Moyenne | Conserver `'noel-2026-v4'` dans `public/sw.js` et référencer `card-templates-vip.mjs` / `card-png-vip.mjs` dans `SHELL_URLS` dès leur création. |
| Contraste insuffisant des touches terracotta `#B85D4B` (`4.07:1`) et ocre `#C59B5F` (`2.32:1`) sur `#F7F4EE` | Élevé | Faible | Interdire ces 2 couleurs sur tout texte lisible dans `minimal-atelier` ; les réserver exclusivement aux tracés décoratifs `aria-hidden="true"`. |
| Ambiguïté sur la valeur littérale `« X MOIS · 25.12 »` du timbre `minimal-atelier` (Adé) | Faible | Moyenne | Prévoir le libellé dans le timbre minimal et confirmer avec le demandeur en `US-02` si `X` reste littéral ou doit être remplacé par un nombre de mois exact (ou un champ optionnel dédié). |
| Débordement horizontal à `320px` avec `.tilt-stage--interactive` + 5 boutons `.template-btn` | Moyen | Moyenne | Vérifier `flex-wrap: wrap` sur `.template-picker` et borner `.sc-card` à `min(88vw, 390px)` / `clamp(288px, 88vw, 390px)` en mobile étroit. |
