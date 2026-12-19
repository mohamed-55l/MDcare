// Module Rust pour la Sauvegarde & Restauration de la base SQLite hopital.db
// Gestion complète avec Checkpoint WAL, validation d'intégrité, export et restauration sûre.

use crate::database::get_db_path;
use rusqlite::{Connection, OpenFlags};
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::api::dialog::blocking::FileDialogBuilder;
use tauri::AppHandle;

/// Ouvre la boîte de dialogue native Windows pour enregistrer directement la base au format .db
#[tauri::command]
pub fn export_db_dialog(app_handle: AppHandle, source_path: Option<String>) -> Result<Value, String> {
    let timestamp = chrono::Local::now().format("%Y%m%d_%H%M%S").to_string();
    let default_name = match &source_path {
        Some(p) if !p.trim().is_empty() => PathBuf::from(p)
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string(),
        _ => format!("hopital_sauvegarde_{}.db", timestamp),
    };

    let chosen_path = FileDialogBuilder::new()
        .set_title("Exporter la Base de Données SQLite (.db)")
        .set_file_name(&default_name)
        .add_filter("Base de Données SQLite (*.db)", &["db", "sqlite"])
        .save_file();

    match chosen_path {
        Some(dest_path) => {
            let dest_str = dest_path.to_string_lossy().to_string();
            export_backup(app_handle, source_path, dest_str)
        }
        None => Ok(json!({
            "cancelled": true,
            "message": "Exportation annulée par l'utilisateur."
        })),
    }
}

/// Ouvre la boîte de dialogue native Windows pour sélectionner et restaurer directement un fichier .db
#[tauri::command]
pub fn import_and_restore_db_dialog(app_handle: AppHandle) -> Result<Value, String> {
    let chosen_path = FileDialogBuilder::new()
        .set_title("Sélectionner une Base de Données SQLite à Restaurer (.db)")
        .add_filter("Base de Données SQLite (*.db)", &["db", "sqlite"])
        .pick_file();

    match chosen_path {
        Some(source_path) => {
            let source_str = source_path.to_string_lossy().to_string();
            restore_backup(app_handle, source_str)
        }
        None => Ok(json!({
            "cancelled": true,
            "message": "Restauration annulée par l'utilisateur."
        })),
    }
}

/// Force l'écriture de toutes les transactions du journal WAL dans le fichier principal hopital.db
fn checkpoint_database(db_path: &PathBuf) -> Result<(), String> {
    if db_path.exists() {
        let conn = Connection::open(db_path)
            .map_err(|e| format!("Erreur ouverture SQLite pour checkpoint: {}", e))?;
        conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")
            .map_err(|e| format!("Erreur lors du checkpoint WAL: {}", e))?;
    }
    Ok(())
}

/// Vérifie qu'un fichier est une base SQLite intègre et exploitable
fn verify_sqlite_file(file_path: &PathBuf) -> Result<(), String> {
    if !file_path.exists() {
        return Err(format!("Le fichier n'existe pas : {:?}", file_path));
    }

    let conn = Connection::open_with_flags(
        file_path,
        OpenFlags::SQLITE_OPEN_READ_ONLY,
    ).map_err(|e| format!("Le fichier sélectionné n'est pas une base SQLite valide : {}", e))?;

    let mut stmt = conn.prepare("PRAGMA quick_check(1);")
        .map_err(|e| format!("Impossible de préparer le test d'intégrité : {}", e))?;

    let status: String = stmt.query_row([], |row| row.get(0))
        .map_err(|e| format!("Échec du contrôle d'intégrité : {}", e))?;

    if status.to_lowercase() != "ok" {
        return Err(format!("Intégrité de la base compromise : {}", status));
    }

    Ok(())
}

/// Retourne le chemin absolu de la base de données active
#[tauri::command]
pub fn get_database_path(app_handle: AppHandle) -> Result<String, String> {
    let db_path = get_db_path(&app_handle);
    Ok(db_path.to_string_lossy().to_string())
}

/// Retourne des informations détaillées sur la base de données active (taille, date, nombre d'enregistrements)
#[tauri::command]
pub fn get_database_info(app_handle: AppHandle) -> Result<Value, String> {
    let db_path = get_db_path(&app_handle);
    let exists = db_path.exists();
    let size_bytes = if exists {
        fs::metadata(&db_path).map(|m| m.len()).unwrap_or(0)
    } else {
        0
    };

    let modified = if exists {
        fs::metadata(&db_path)
            .and_then(|m| m.modified())
            .map(|t| {
                let d: chrono::DateTime<chrono::Local> = t.into();
                d.format("%d/%m/%Y à %H:%M").to_string()
            })
            .unwrap_or_else(|_| "—".to_string())
    } else {
        "—".to_string()
    };

    let (patients_count, passages_count) = if exists {
        if let Ok(conn) = Connection::open(&db_path) {
            let patients: i64 = conn.query_row("SELECT COUNT(*) FROM patients", [], |r| r.get(0)).unwrap_or(0);
            let passages: i64 = conn.query_row("SELECT COUNT(*) FROM passages", [], |r| r.get(0)).unwrap_or(0);
            (patients, passages)
        } else {
            (0, 0)
        }
    } else {
        (0, 0)
    };

    Ok(json!({
        "path": db_path.to_string_lossy(),
        "exists": exists,
        "size_bytes": size_bytes,
        "modified": modified,
        "patients_count": patients_count,
        "passages_count": passages_count,
    }))
}

/// Crée une sauvegarde physique complète de hopital.db dans AppData/backups après checkpoint WAL
#[tauri::command]
pub fn create_backup(app_handle: AppHandle) -> Result<Value, String> {
    let db_path = get_db_path(&app_handle);

    if !db_path.exists() {
        return Err("La base de données principale n'existe pas encore.".to_string());
    }

    // Checkpoint WAL obligatoire pour flusher toutes les transactions en attente
    checkpoint_database(&db_path)?;

    // Répertoire de backup dans AppData
    let backup_dir = app_handle
        .path_resolver()
        .app_data_dir()
        .ok_or("Impossible de localiser le répertoire AppData")?
        .join("backups");

    fs::create_dir_all(&backup_dir)
        .map_err(|e| format!("Impossible de créer le dossier de sauvegarde : {}", e))?;

    // Nom de fichier horodaté
    let timestamp = chrono::Local::now().format("%Y%m%d_%H%M%S").to_string();
    let backup_filename = format!("hopital_backup_{}.db", timestamp);
    let backup_path = backup_dir.join(&backup_filename);

    // Copie physique du fichier SQLite
    fs::copy(&db_path, &backup_path)
        .map_err(|e| format!("Erreur lors de la copie de la base : {}", e))?;

    let backup_size = fs::metadata(&backup_path)
        .map(|m| m.len())
        .unwrap_or(0);

    Ok(json!({
        "success": true,
        "filename": backup_filename,
        "path": backup_path.to_string_lossy(),
        "size_bytes": backup_size,
        "timestamp": timestamp,
        "message": "Sauvegarde créée avec succès."
    }))
}

/// Exporte la base active ou une sauvegarde existante vers un chemin quelconque (ex: Clé USB, Bureau)
#[tauri::command]
pub fn export_backup(
    app_handle: AppHandle,
    source_path: Option<String>,
    destination_path: String,
) -> Result<Value, String> {
    let src = match source_path {
        Some(ref p) if !p.trim().is_empty() => PathBuf::from(p),
        _ => {
            let db_path = get_db_path(&app_handle);
            let _ = checkpoint_database(&db_path);
            db_path
        }
    };

    if !src.exists() {
        return Err(format!("Le fichier source à exporter n'existe pas : {:?}", src));
    }

    let dest = PathBuf::from(&destination_path);
    if let Some(parent) = dest.parent() {
        let _ = fs::create_dir_all(parent);
    }

    fs::copy(&src, &dest)
        .map_err(|e| format!("Erreur lors de l'exportation vers le fichier de destination : {}", e))?;

    let size_bytes = fs::metadata(&dest).map(|m| m.len()).unwrap_or(0);

    Ok(json!({
        "success": true,
        "destination": destination_path,
        "size_bytes": size_bytes,
        "message": "Exportation réussie vers l'emplacement choisi."
    }))
}

/// Liste toutes les sauvegardes disponibles dans le dossier AppData/backups
#[tauri::command]
pub fn list_backups(app_handle: AppHandle) -> Result<Value, String> {
    let backup_dir = app_handle
        .path_resolver()
        .app_data_dir()
        .ok_or("Impossible de localiser AppData")?
        .join("backups");

    if !backup_dir.exists() {
        return Ok(json!([]));
    }

    let mut backups: Vec<Value> = Vec::new();

    let entries = fs::read_dir(&backup_dir)
        .map_err(|e| format!("Erreur lecture dossier des sauvegardes : {}", e))?;

    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) == Some("db") {
            let filename = path.file_name().unwrap_or_default().to_string_lossy().to_string();
            let size_bytes = fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
            let modified = fs::metadata(&path)
                .and_then(|m| m.modified())
                .map(|t| {
                    let d: chrono::DateTime<chrono::Local> = t.into();
                    d.format("%d/%m/%Y à %H:%M").to_string()
                })
                .unwrap_or_else(|_| "—".to_string());

            let is_safety = filename.starts_with("avant_restauration_");

            backups.push(json!({
                "filename": filename,
                "path": path.to_string_lossy(),
                "size_bytes": size_bytes,
                "modified": modified,
                "is_safety": is_safety
            }));
        }
    }

    // Tri par nom décroissant (nom de fichier horodaté)
    backups.sort_by(|a, b| {
        b["filename"].as_str().unwrap_or("").cmp(a["filename"].as_str().unwrap_or(""))
    });

    Ok(json!(backups))
}

/// Restaure une sauvegarde (fichier interne ou fichier externe) vers hopital.db avec toutes les garanties
#[tauri::command]
pub fn restore_backup(app_handle: AppHandle, backup_path: String) -> Result<Value, String> {
    let db_path = get_db_path(&app_handle);
    let source = PathBuf::from(&backup_path);

    if !source.exists() {
        return Err(format!("Le fichier de sauvegarde n'existe pas : {}", backup_path));
    }

    // 1. Valider l'intégrité de la base à restaurer
    verify_sqlite_file(&source)?;

    // 2. Répertoire de backup et sauvegarde automatique de sécurité avant restauration
    let backup_dir = app_handle
        .path_resolver()
        .app_data_dir()
        .ok_or("Impossible de localiser AppData")?
        .join("backups");

    fs::create_dir_all(&backup_dir)
        .map_err(|e| format!("Impossible d'accéder au dossier des sauvegardes : {}", e))?;

    let safety_timestamp = chrono::Local::now().format("%Y%m%d_%H%M%S").to_string();
    let safety_backup_path = backup_dir.join(format!("avant_restauration_{}.db", safety_timestamp));

    if db_path.exists() {
        // Checkpoint WAL de la base active avant de la sauvegarder
        let _ = checkpoint_database(&db_path);
        let _ = fs::copy(&db_path, &safety_backup_path);
    }

    // 3. Supprimer les fichiers résiduels WAL et SHM pour éviter les corruptions de pages
    let parent_dir = db_path.parent().unwrap_or_else(|| Path::new("."));
    let wal_path = parent_dir.join("hopital.db-wal");
    let shm_path = parent_dir.join("hopital.db-shm");
    let _ = fs::remove_file(&wal_path);
    let _ = fs::remove_file(&shm_path);

    // 4. Copie physique du fichier de sauvegarde vers hopital.db
    fs::copy(&source, &db_path)
        .map_err(|e| format!("Erreur lors de la copie de restauration : {}", e))?;

    // 5. Configurer et tester la nouvelle base restaurée
    let conn = Connection::open(&db_path)
        .map_err(|e| format!("Erreur d'ouverture de la base restaurée : {}", e))?;

    conn.execute_batch(
        "PRAGMA foreign_keys = ON;
         PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;"
    ).map_err(|e| format!("Erreur lors de la configuration de la base restaurée : {}", e))?;

    let patients_count: i64 = conn.query_row("SELECT COUNT(*) FROM patients", [], |r| r.get(0)).unwrap_or(0);
    let passages_count: i64 = conn.query_row("SELECT COUNT(*) FROM passages", [], |r| r.get(0)).unwrap_or(0);

    Ok(json!({
        "success": true,
        "message": format!("Base restaurée avec succès ({} patients, {} passages).", patients_count, passages_count),
        "safety_backup": safety_backup_path.to_string_lossy(),
        "patients_count": patients_count,
        "passages_count": passages_count,
    }))
}

/// Supprime une sauvegarde spécifique du disque
#[tauri::command]
pub fn delete_backup(backup_path: String) -> Result<Value, String> {
    let path = PathBuf::from(&backup_path);
    if !path.exists() {
        return Err("Fichier introuvable sur le disque.".to_string());
    }

    fs::remove_file(&path).map_err(|e| format!("Erreur lors de la suppression : {}", e))?;

    Ok(json!({
        "success": true,
        "message": "Sauvegarde supprimée avec succès.",
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn test_checkpoint_and_verify_sqlite() {
        let temp_dir = std::env::temp_dir().join("test_hopital_backup");
        let _ = fs::create_dir_all(&temp_dir);
        let test_db = temp_dir.join("test_hopital.db");
        let _ = fs::remove_file(&test_db);

        // Créer une base SQLite de test avec WAL
        {
            let conn = Connection::open(&test_db).unwrap();
            conn.execute_batch(
                "PRAGMA journal_mode = WAL;
                 CREATE TABLE patients (id INTEGER PRIMARY KEY, nom TEXT);
                 INSERT INTO patients (nom) VALUES ('Benali'), ('Mansouri');"
            ).unwrap();
        }

        // Tester le checkpoint WAL
        let cp_res = checkpoint_database(&test_db);
        assert!(cp_res.is_ok(), "Checkpoint failed: {:?}", cp_res);

        // Tester la vérification d'intégrité
        let verify_res = verify_sqlite_file(&test_db);
        assert!(verify_res.is_ok(), "Verification failed: {:?}", verify_res);

        // Nettoyage
        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn test_backup_and_restore_cycle() {
        let temp_dir = std::env::temp_dir().join("test_hopital_cycle");
        let _ = fs::create_dir_all(&temp_dir);
        let live_db = temp_dir.join("live_hopital.db");
        let backup_db = temp_dir.join("backup_hopital.db");
        let safety_db = temp_dir.join("safety_hopital.db");
        let _ = fs::remove_file(&live_db);
        let _ = fs::remove_file(&backup_db);
        let _ = fs::remove_file(&safety_db);

        // 1. Créer la base active et insérer 2 patients
        {
            let conn = Connection::open(&live_db).unwrap();
            conn.execute_batch(
                "PRAGMA journal_mode = WAL;
                 CREATE TABLE patients (id INTEGER PRIMARY KEY, nom TEXT);
                 INSERT INTO patients (nom) VALUES ('Patient Un'), ('Patient Deux');"
            ).unwrap();
        }

        // 2. Checkpoint et Sauvegarde
        assert!(checkpoint_database(&live_db).is_ok());
        fs::copy(&live_db, &backup_db).unwrap();
        assert!(backup_db.exists());

        // 3. Modifier la base active (ajouter un 3ème patient)
        {
            let conn = Connection::open(&live_db).unwrap();
            conn.execute("INSERT INTO patients (nom) VALUES ('Patient Trois')", []).unwrap();
            let count: i64 = conn.query_row("SELECT COUNT(*) FROM patients", [], |r| r.get(0)).unwrap();
            assert_eq!(count, 3);
        }

        // 4. Simuler la restauration depuis backup_db vers live_db
        assert!(verify_sqlite_file(&backup_db).is_ok());
        let _ = checkpoint_database(&live_db);
        fs::copy(&live_db, &safety_db).unwrap();
        fs::copy(&backup_db, &live_db).unwrap();

        // 5. Vérifier que live_db est bien revenu à 2 patients
        {
            let conn = Connection::open(&live_db).unwrap();
            let count: i64 = conn.query_row("SELECT COUNT(*) FROM patients", [], |r| r.get(0)).unwrap();
            assert_eq!(count, 2, "La base restaurée doit contenir exactement 2 patients");
        }

        // 6. Nettoyage
        let _ = fs::remove_dir_all(&temp_dir);
    }
}
