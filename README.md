# Croquis de rampe aluminium — mise à jour des poteaux et colonnes

Application Web/PWA prête pour GitHub Pages. Aucune installation de serveur n’est requise.

## Nouveautés

- **Colonne** : carré avec un X à l’intérieur.
- **Poteau 3 po** : carré vide avec cote extérieure, flèches et texte « 3 po ».
- **Poteau 1,75 po** : carré vide plus petit avec cote extérieure, flèches et texte « 1,75 po ».
- Les trois symboles peuvent être déposés plusieurs fois.
- Avec **Sélectionner**, un symbole peut être glissé sur le plan; le carré, les flèches et la cote se déplacent ensemble.
- Les symboles sont inclus dans le brouillon automatique, les croquis enregistrés, la réouverture, la duplication, l’export JSON, le PNG et le PDF.

## Remplacement des fichiers sur GitHub

1. Décompresser l’archive.
2. Ouvrir le dépôt `Croquis-de-rampe-aluminium` dans GitHub.
3. Choisir **Add file → Upload files**.
4. Téléverser **tout le contenu** de ce dossier à la racine du dépôt, y compris `.nojekyll` et le dossier `icons`.
5. Confirmer le remplacement des fichiers existants et choisir **Commit changes**.
6. Attendre quelques minutes, puis actualiser l’application.

Si l’ancienne version apparaît encore, fermer complètement l’application installée et la rouvrir. Au besoin, vider uniquement le cache du site; ne pas effacer ses données si des croquis locaux doivent être conservés. Une exportation JSON préalable est recommandée.

## Utilisation des nouveaux symboles

1. Choisir **Colonne**, **Poteau 3 po** ou **Poteau 1,75 po**.
2. Toucher le plan pour déposer le symbole; répéter pour en ajouter plusieurs.
3. Choisir **Sélectionner**.
4. Toucher et faire glisser le symbole jusqu’à l’emplacement voulu.
5. Utiliser **Supprimer la sélection** pour enlever le symbole sélectionné.

## Sauvegarde locale

- Le brouillon actif est sauvegardé automatiquement dans le navigateur.
- **Enregistrer** ajoute ou met à jour un croquis dans IndexedDB.
- **Mes croquis (local)** permet d’ouvrir, dupliquer, supprimer, exporter et importer les croquis.
- Les données restent propres à l’appareil et au navigateur jusqu’à une future intégration SharePoint.

## Fichiers

- `index.html` — interface
- `styles.css` — mise en page téléphone/tablette/ordinateur
- `app.js` — dessin, symboles, déplacement, export et interface
- `storage.js` — IndexedDB, brouillon et import/export JSON
- `manifest.webmanifest` — installation PWA
- `service-worker.js` — cache hors ligne
- `offline.html` — page de secours
- `icons/` — icônes 192 et 512 px
- `.nojekyll` — publication GitHub Pages

## Vérification rapide après publication

1. Déposer les trois symboles.
2. Déplacer chacun avec **Sélectionner**.
3. Enregistrer le croquis.
4. Fermer et rouvrir l’application.
5. Ouvrir **Mes croquis (local)** et vérifier que les symboles gardent leur position.
6. Finaliser, puis vérifier l’aperçu et l’impression/PDF.
