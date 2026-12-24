Pistes audio personnalisees pour Minuit a l'Abri
================================================

Depose tes MP3 ici (ex. feliz-navidad.mp3, carol-of-the-bells.mp3, jingle-bell-rock.mp3),
puis lance :

  npm run sync:audio

Formats acceptes : .mp3, .m4a, .ogg (caracteres autorises : lettres, chiffres, espaces, ., _, -).
Le script met a jour public/audio/manifest.json automatiquement.

Notes :
  - Tous les classiques de Noel ajoutes ici apparaissent dans le menu son et
    s'enchainent automatiquement dans le mode "Musique de Noel".
  - Optionnel : cheminee.mp3 et boite-a-musique.mp3 remplacent les syntheses
    Web Audio pour les ambiances "Cheminee douce" et "Boite a musique".
  - Tant qu'aucun fichier n'est present, le site bascule silencieusement sur la
    synthese Web Audio sans erreur 404.
