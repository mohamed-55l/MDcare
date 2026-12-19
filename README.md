<div align="center">
  <h1>MDcare</h1>
  <p><strong>A clearer workflow for better patient care.</strong></p>
  <p>A local-first desktop application for managing patient intake and care workflows.</p>
  <img src="docs/images/mdcare-welcome.png" alt="MDcare welcome screen" width="860">
  <br>
  <a href="https://v1.tauri.app/">Tauri 1</a> ·
  <a href="https://www.rust-lang.org/">Rust</a> ·
  <a href="https://www.sqlite.org/">SQLite</a>
</div>

## What it does

- Organizes patients, visits, and medical history.
- Records vital signs, treatments, and care orientations.
- Provides dashboards and operational statistics.
- Supports local database backup, export, and restore.

## Get started

**Requirements:** Node.js, npm, Rust, and the [Tauri 1 platform prerequisites](https://v1.tauri.app/v1/guides/getting-started/prerequisites/).

```bash
npm ci
npm run dev
```

Create a desktop build with `npm run build`. Installers are generated under `src-tauri/target/release/bundle/`.

## Data & privacy

The SQLite database and backups are stored locally in the application's data directory. Do not commit real patient information to this repository. Review your organization's security and privacy requirements before using the app with real clinical data.
