# MDcare — Gestion des patients

Application de bureau locale pour la gestion de l'accueil et du suivi des patients. L'interface est construite en HTML, CSS et JavaScript ; le backend Tauri/Rust utilise SQLite pour les données locales.

## Fonctionnalités

- Gestion des patients et de leurs passages.
- Suivi des signes vitaux et des traitements.
- Gestion des médecins, techniciens et orientations.
- Authentification et gestion des comptes techniciens.
- Historique médical et tableaux de statistiques.
- Sauvegarde, exportation et restauration de la base de données.

## Technologies

- Tauri 1
- Rust 2021
- SQLite avec `rusqlite`
- HTML, CSS et JavaScript natifs
- npm pour les outils Tauri côté JavaScript

## Prérequis

- Node.js et npm.
- Rust stable avec Cargo.
- Les prérequis natifs de Tauri 1 pour votre système d'exploitation. Sous Windows, installez notamment Microsoft C++ Build Tools et le WebView2 Runtime.

Consultez le guide officiel de Tauri 1 pour les prérequis propres à votre plateforme : <https://v1.tauri.app/v1/guides/getting-started/prerequisites/>.

## Installation et lancement

À la racine du dépôt :

```powershell
npm ci
npm run dev
```

Pour compiler l'application de bureau :

```powershell
npm run build
```

Les paquets générés se trouvent dans `src-tauri/target/release/bundle/`. Ils ne sont pas suivis par Git.

## Structure du projet

```text
src/
  index.html       Interface de l'application
  css/             Styles
  js/              Modules JavaScript de l'interface
  logo.png         Logo utilisé par l'interface
  background.png   Image d'arrière-plan
src-tauri/
  src/             Commandes et logique métier Rust
  icons/           Icônes de l'application Tauri
  tauri.conf.json  Configuration Tauri et du packaging
  Cargo.toml       Dépendances et configuration Rust
```

## Données et confidentialité

La base SQLite `hopital.db` et ses sauvegardes sont stockées dans le répertoire de données de l'application, séparément des fichiers sources. Les données médicales réelles ne doivent pas être ajoutées au dépôt Git. Modifiez le compte administrateur initial et ses paramètres avant tout usage avec des données réelles.

## Développement

- Interface : `src/`
- Backend et commandes Tauri : `src-tauri/src/`
- Configuration de l'application : `src-tauri/tauri.conf.json`

Le projet ne définit pas encore de commande dédiée aux tests automatisés.
