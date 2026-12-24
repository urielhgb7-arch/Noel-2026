# Minuit à l'Abri

Site statique de voeux de Noël 2026 (HTML5, CSS3, ES Modules) avec décompte vers le 25 décembre 2026 à 00:00 (heure locale), scène de minuit animée, parcours d'ouverture façon « Spotify Wrapped » et cartes personnalisées chiffrées en AES-256-GCM côté client via WebCrypto.

## Préparation des cartes

1. Ouvrir `cartes.json` à la racine et renseigner chaque destinataire :
   - `id` : identifiant interne stable (lettres, chiffres, `-`, `_`).
   - `prenom` : prénom affiché sur la carte (obligatoire pour `"special"`, optionnel pour `"public"`).
   - `couleur` : couleur hexadécimale `#RRGGBB` qui adapte le thème Wrapped et la carte tout en garantissant un contraste WCAG AA (>= 4.5:1).
   - `type` : `"public"` (carte standard, `texte` optionnel avec message commun par défaut) ou `"special"` (finition dorée dédiée et message personnel).
   - `texte` : message de voeux (obligatoire pour `"special"`, optionnel pour `"public"`).
   - `signature` (optionnel) : mention de pied de carte (max 80 caractères).
   - `bandeau` (optionnel) : court message défilant en continu en haut de la carte (max 160 caractères).
   - `slides` (optionnel) : tableau de 1 à 4 chapitres Wrapped `{ etiquette, titre, texte }` présentés avant la carte finale (`etiquette` <= 60 car., `titre` <= 100 car., `texte` <= 400 car.). Si `slides` est omis, le client génère automatiquement deux chapitres d'introduction adaptés.

L'accès libre à `/` sans fragment `#c=` ouvre la version publique anonyme (3 chapitres universels puis carte collector publique 3D avec bandeau défilant, QR code et export PNG `1080x1440` sans nom personnel).

2. Générer les fichiers chiffrés dans `public/cards/` et les liens privés :

```bash
npm run build:cards -- --base-url https://votre-domaine.vercel.app
```

Pour modifier un texte ou ajouter des proches tout en conservant les liens déjà envoyés :

```bash
npm run build:cards:keep -- --base-url https://votre-domaine.vercel.app
```

3. Ouvrir `LIENS.md` (ou `liens.csv`) à la racine du projet et copier le lien personnel `#c=...` de chaque destinataire.

## Vérification locale et tests

```bash
npm test
npm run dev
```

Pour prévisualiser la séquence de minuit avant 00:00, ouvrir `http://127.0.0.1:4173/?preview=1` (ou utiliser le bouton « Aperçu de minuit »).

## Déploiement Vercel

Les fichiers `cartes.json`, `.cards-keys.json`, `LIENS.md` et `liens.csv` sont exclus par `.gitignore` et `.vercelignore`.

```bash
vercel --prod
```
