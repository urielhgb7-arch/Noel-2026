# Sprint Board — Noel-2026 (« Minuit à l'Abri »)

## Sprint Goal
Créer et chiffrer les 3 cartes VIP personnalisées de Noël 2026 (Destinataire A, Destinataire B, Destinataire C) avec leurs 3 styles visuels dédiés et fidélité d'export PNG 1080x1440.

## WIP Status
- WIP limit: 2 stories max
- Active stories: 2 (`US-01`, `US-02`)

## Backlog & Gates Status

### US-01 : Modèles graphiques collector & intégration cryptographique (3 pts)
- **DoR status**: Validée (taille <= 5 pts, critères Gherkin définis, périmètre isolé)
- **Gate actuelle**: DONE
- **Description**: Schéma `style` optionnel dans `cartes.json` et `crypto.mjs`, sélection automatique à l'ouverture, et implémentation des 3 nouveaux modèles DOM et export PNG `1080x1440` (`papillon`, `velours-chic`, `minimal-atelier`).
- **Critères Gherkin**:
  ```gherkin
  Given un lien chiffré contenant le paramètre style
  When l'utilisatrice ouvre la page de carte
  Then le style visuel correspondant (papillon, velours-chic ou minimal-atelier) s'applique immédiatement
  And l'export PNG génère une image de 1080x1440 pixels parfaitement fidèle
  ```

### US-02 : Rédaction des contenus VIP & génération des artefacts (2 pts)
- **DoR status**: Validée (taille <= 5 pts, critères Gherkin définis, périmètre isolé)
- **Gate actuelle**: DONE
- **Description**: Intégration des messages personnalisés et chapitres Wrapped pour Destinataire A, Destinataire B et Destinataire C dans `cartes.json`, puis chiffrage et génération des `.enc` et `LIENS.md`.
- **Critères Gherkin**:
  ```gherkin
  Given les textes originaux d'Uriel pour Destinataire A, Destinataire B et Destinataire C
  When les données sont insérées dans cartes.json et compilées via build-cards.mjs
  Then les fichiers chiffrés .enc et le fichier LIENS.md sont mis à jour sans erreur
  ```

## Definition of Done (DoD) Gate
- Tests unitaires et d'intégration au vert
- Validation visuelle multi-viewports (PC et Mobile)
- Zéro régression de sécurité (chiffrement AES-256-GCM intact)
- Documentation et rapport de sprint à jour

## Board Columns

| TODO | HTML_PREVIEW | HTML_PREVIEW | TDD_RED | IN_DEV | REDTEAM_QA | DONE |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| - | - | - | - | - | - | US-01, US-02 |
