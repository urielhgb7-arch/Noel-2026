Pistes audio personnalisees pour Minuit a l'Abri
================================================

Vous pouvez deposer jusqu'a 3 fichiers MP3 dans ce dossier :
  - musique-noel.mp3      (Musique de Noel)
  - cheminee.mp3          (Cheminee douce)
  - boite-a-musique.mp3   (Boite a musique)

Pour activer un ou plusieurs MP3 sans provoquer d'erreur 404 dans le navigateur
lorsqu'un fichier est absent, ajoutez son nom dans manifest.json :

  {
    "files": ["musique-noel.mp3", "cheminee.mp3", "boite-a-musique.mp3"]
  }

Tant qu'un fichier n'est pas liste dans manifest.json (ou ne peut pas etre lu),
le site bascule automatiquement et silencieusement sur la synthese Web Audio.
