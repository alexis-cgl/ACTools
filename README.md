<p align="center">
  <img src="docs/assets/icon-256.png" width="96" height="96" alt="Logo ACTools">
</p>

<h1 align="center">ACTools</h1>

<p align="center">
  Vos outils de travail, réunis dans une seule fenêtre Windows. 100 % local, hors ligne, sans compte.
</p>

<p align="center">
  <a href="https://github.com/alexis-cgl/ACTools/releases/latest/download/ACTools-win-Setup.exe"><strong>⬇ Télécharger pour Windows</strong></a>
  &nbsp;·&nbsp;
  <a href="https://alexis-cgl.github.io/ACTools/">Site de présentation</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/alexis-cgl/ACTools/releases">Toutes les versions</a>
</p>

<p align="center">
  <img src="docs/assets/accueil.png" alt="Page d'accueil d'ACTools" width="860">
</p>

## Applications incluses

- **RackFlow** : documentation des baies, équipements, ports, câblage et statut NAC. Disponible dans ACTools et en application séparée (`RackFlow.exe`, raccourci « RackFlow » dans le menu Démarrer). Un projet de la version web se récupère avec **Projet JSON** puis **Importer**.
- **Bloc-notes** : notes rapides enregistrées automatiquement.

Toutes les données restent dans `%LOCALAPPDATA%\ACTools Data`, sur votre ordinateur.

## Installer

1. Téléchargez **[`ACTools-win-Setup.exe`](https://github.com/alexis-cgl/ACTools/releases/latest/download/ACTools-win-Setup.exe)**.
2. Double-cliquez dessus. L'installation se fait pour votre compte Windows, **sans droits administrateur**, en quelques secondes.
3. ACTools s'ouvre. Un raccourci est ajouté au menu Démarrer et sur le Bureau.

Configuration : Windows 10 (1809 ou plus récent) ou Windows 11, 64 bits. Microsoft Edge WebView2 est nécessaire (déjà présent sur Windows 11 et la plupart des Windows 10 à jour).

### « Windows a protégé votre ordinateur »

Le logiciel n'est pas encore signé numériquement, SmartScreen peut donc afficher cet avertissement. Cliquez sur **Informations complémentaires**, vérifiez que l'application est bien `ACTools-win-Setup.exe`, puis **Exécuter quand même**.

Pour contrôler le fichier téléchargé, comparez son empreinte avec `SHA256SUMS.txt`, publié avec chaque version :

```powershell
Get-FileHash .\ACTools-win-Setup.exe -Algorithm SHA256
```

## Mises à jour

ACTools vérifie au démarrage si une nouvelle version est disponible (désactivable dans **Paramètres › Mises à jour**). Pour l'installer : **Paramètres › Mises à jour › Installer la version… et redémarrer**. Vos données sont conservées.

## Vos données

Tout reste sur votre ordinateur, dans `%LOCALAPPDATA%\ACTools Data`, séparé du dossier du programme. Des sauvegardes automatiques sont faites, et **Fichier › Enregistrer sous** crée une archive complète (`.actbackup`), restaurable avec **Fichier › Importer**.

ACTools ne contacte Internet que pour vérifier les mises à jour, auprès de GitHub. Aucun compte, aucune télémétrie.

## Désinstaller

**Paramètres Windows › Applications › Applications installées › ACTools › Désinstaller.** Vos données ne sont pas supprimées : effacez le dossier `%LOCALAPPDATA%\ACTools Data` si vous voulez tout retirer.

## Version portable

`ACTools-win-Portable.zip` (dans chaque version) : décompressez, puis lancez `ACTools.exe`. Elle ne se met pas à jour toute seule.

## Un problème, une idée ?

Ouvrez une [issue](https://github.com/alexis-cgl/ACTools/issues/new/choose).

---

Ce dépôt contient le site de présentation (`docs/`, publié par GitHub Pages) et les versions publiées d'ACTools. Le code source est développé dans un dépôt séparé.
