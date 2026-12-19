<div align="center">

<img src="src-tauri/icons/128x128.png" alt="MDcare logo" width="96">

# MDcare

**Better management, for better care.**

A 100% offline desktop application for managing patient intake, visits and care workflows in a hospital setting.

![Tauri](https://img.shields.io/badge/Tauri-1.x-24C8DB?logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-2021-000000?logo=rust&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black)
![Platform](https://img.shields.io/badge/platform-Windows-0078D6?logo=windows&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

[**⬇ Download the latest release**](https://github.com/mohamed-55l/MDcare/releases/latest)

<img src="docs/screenshots/01-login.png" alt="MDcare login screen" width="860">

</div>

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack & architecture](#tech-stack--architecture)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [Data & security](#data--security)
- [Related projects](#related-projects)
- [Author](#author)
- [License](#license)

## Overview

MDcare was built during a hospital internship to replace the paper register used at the patient reception desk. It covers the full intake workflow: patient registration, visit tracking, vital signs, administered treatments, orientation to hospital departments, and activity statistics.

All data stays **on the machine** in a local SQLite database: no internet connection and no server are required.

> The user interface is in French, as it was designed for a French-speaking hospital staff.

## Features

| Module | Description |
| --- | --- |
| 🔐 **Authentication** | User accounts with `admin` / `technician` roles and SHA-256 hashed passwords. |
| 📊 **Dashboard** | Today's patients and visits, high-priority cases, patients awaiting orientation. |
| 👤 **Patients** | Create, edit, search and filter patients; full medical history per patient. |
| 📝 **Visits** | Admissions with priority level, reason for consultation, origin and assigned technician. |
| ❤️ **Vital signs** | Blood pressure, temperature, SpO₂, heart rate, respiratory rate and ECG status. |
| 💊 **Treatments** | Administered treatments (oral, IV, IM, SC…) with timestamps. |
| 🏥 **Orientations** | Patient routing to hospital departments and destinations. |
| 🧑‍⚕️ **Staff** | Management of technicians, doctors and user accounts. |
| 📈 **Statistics** | 7-day attendance, breakdown by urgency and destination, top patient origins. |
| 💾 **Backup & restore** | Database backup, export to USB drive, restore with integrity check. |
| 🎨 **Themes** | Several selectable UI themes. |

## Screenshots

| Dashboard | Patients |
| :---: | :---: |
| <img src="docs/screenshots/02-dashboard.png" width="420"> | <img src="docs/screenshots/03-patients.png" width="420"> |
| **Visits** | **Vital signs** |
| <img src="docs/screenshots/04-passages.png" width="420"> | <img src="docs/screenshots/05-signes-vitaux.png" width="420"> |
| **Treatments** | **Orientations** |
| <img src="docs/screenshots/06-traitements.png" width="420"> | <img src="docs/screenshots/07-orientations.png" width="420"> |
| **Technicians** | **Doctors** |
| <img src="docs/screenshots/08-techniciens.png" width="420"> | <img src="docs/screenshots/09-medecins.png" width="420"> |
| **Statistics** | **Backup & database** |
| <img src="docs/screenshots/10-statistiques.png" width="420"> | <img src="docs/screenshots/11-sauvegarde.png" width="420"> |

## Tech stack & architecture

```text
┌──────────────────────────────┐      invoke()      ┌──────────────────────────────┐
│  UI (WebView)                │ ─────────────────▶ │  Tauri backend (Rust)        │
│  HTML · CSS · JavaScript     │ ◀───────────────── │  Business commands           │
└──────────────────────────────┘       JSON         └──────────────┬───────────────┘
                                                                   │ rusqlite
                                                                   ▼
                                                    ┌──────────────────────────────┐
                                                    │  SQLite: hopital.db (local)  │
                                                    └──────────────────────────────┘
```

- **Frontend:** vanilla HTML, CSS and JavaScript (no framework).
- **Backend:** Rust + [Tauri 1](https://v1.tauri.app/), one Tauri command per business operation.
- **Database:** embedded SQLite through `rusqlite` (WAL mode).
- **Main Rust crates:** `tauri`, `rusqlite`, `serde`, `chrono`, `sha2`.

## Getting started

### Install the app

Download the Windows installer (`MDcare_x.y.z_x64-setup.exe`) from the [Releases page](https://github.com/mohamed-55l/MDcare/releases) and run it.

### Build from source

**Requirements**

- [Node.js](https://nodejs.org/) (LTS) and npm
- [Rust](https://www.rust-lang.org/tools/install) stable (Cargo)
- [Tauri 1 prerequisites](https://v1.tauri.app/v1/guides/getting-started/prerequisites/). On Windows: *Microsoft C++ Build Tools* and *WebView2 Runtime*

**Run in development mode**

```bash
git clone https://github.com/mohamed-55l/MDcare.git
cd MDcare
npm ci
npm run dev
```

**Build the installer**

```bash
npm run build
```

Installers (`.exe`, `.msi`) are generated in `src-tauri/target/release/bundle/`.

**Regenerate the app icons** from the high-resolution source `app-icon.png`:

```bash
npm run tauri icon app-icon.png
```

## Project structure

```text
MDcare/
├── src/                    # User interface
│   ├── index.html
│   ├── css/styles.css
│   ├── js/                 # One JS module per screen (patients, visits, vitals…)
│   ├── logo.png
│   └── background.png
├── src-tauri/              # Rust / Tauri backend
│   ├── src/
│   │   ├── main.rs         # Entry point and command registration
│   │   ├── database.rs     # SQLite schema and seed data
│   │   ├── models.rs       # Shared data structures
│   │   ├── patients.rs  passages.rs  vitals.rs  treatments.rs
│   │   ├── orientations.rs  technicians.rs  medecins.rs
│   │   └── history.rs  stats.rs  backup.rs
│   ├── icons/              # Generated application icons
│   ├── Cargo.toml
│   └── tauri.conf.json
├── docs/screenshots/       # Images used in this README
├── app-icon.png            # High-resolution icon source
└── package.json
```

## Data & security

- The `hopital.db` database and its backups are stored in the **application data directory** (`%APPDATA%` on Windows), never inside the repository.
- On first launch, a default administrator account is created: **`admin` / `admin123`**. ⚠️ **Change this password immediately** before any real use.
- Never commit real patient data: `.gitignore` already excludes `*.db`, `*.sqlite` files and the `backups/` folder.

## Related projects

This application is part of a suite built during the same hospital internship:

- **[MDlab](https://github.com/mohamed-55l/MDlab)**: medical laboratory information system (patients, analyses, lab statistics).
- **[MDstock](https://github.com/mohamed-55l/MDstock)**: medication and medical supply stock management.

## Author

**Mohamed Daoudi**, built during a hospital internship.

[![GitHub](https://img.shields.io/badge/GitHub-mohamed--55l-181717?logo=github)](https://github.com/mohamed-55l)

## License

Distributed under the MIT License. See [LICENSE](LICENSE) for details.
