// Module Rust pour la Sauvegarde & Restauration de la base SQLite hopital.db
// Copie physique du fichier .db vers un chemin choisi par l'utilisateur, et restauration.

use crate::database::{get_connection, get_db_path};
use rusqlite::params;
use serde_json::{json, Value};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

/// Retourne le chemin absolu de la base de données active
#[tauri::command]
pub fn get_database_path(app_handle: AppHandle) -> Result<String, String> {
    let db_path = get_db_path(&app_handle);
    Ok(db_path.to_string_lossy().to_string())
}

/// Crée une sauvegarde physique de hopital.db dans le dossier de données de l'application
/// Nommage automatique: hopital_backup_YYYYMMDD_HHMMSS.db
#[tauri::command]
pub fn create_backup(app_handle: AppHandle) -> Result<Value, String> {
    let db_path = get_db_path(&app_handle);

    // Répertoire de backup dans AppData
    let backup_dir = app_handle
        .path_resolver()
        .app_data_dir()
        .ok_or("Impossible de localiser le répertoire AppData")?
        .join("backups");

    fs::create_dir_all(&backup_dir)
        .map_err(|e| format!("Impossible de créer le dossier de backup: {}", e))?;

    // Nom de fichier horodaté
    let timestamp = chrono::Local::now().format("%Y%m%d_%H%M%S").to_string();
    let backup_filename = format!("hopital_backup_{}.db", timestamp);
    let backup_path = backup_dir.join(&backup_filename);

    // Copie physique du fichier SQLite
    fs::copy(&db_path, &backup_path)
        .map_err(|e| format!("Erreur lors de la copie: {}", e))?;

    let backup_size = fs::metadata(&backup_path)
        .map(|m| m.len())
        .unwrap_or(0);

    Ok(json!({
        "success": true,
        "filename": backup_filename,
        "path": backup_path.to_string_lossy(),
        "size_bytes": backup_size,
        "timestamp": timestamp,
    }))
}

/// Liste toutes les sauvegardes disponibles dans le dossier backups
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
        .map_err(|e| format!("Erreur lecture dossier: {}", e))?;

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

            backups.push(json!({
                "filename": filename,
                "path": path.to_string_lossy(),
                "size_bytes": size_bytes,
                "modified": modified,
            }));
        }
    }

    // Tri par date décroissante (nom de fichier horodaté)
    backups.sort_by(|a, b| {
        b["filename"].as_str().unwrap_or("").cmp(a["filename"].as_str().unwrap_or(""))
    });

    Ok(json!(backups))
}

/// Restaure une sauvegarde: remplace hopital.db par le fichier de backup sélectionné
#[tauri::command]
pub fn restore_backup(app_handle: AppHandle, backup_path: String) -> Result<Value, String> {
    let db_path = get_db_path(&app_handle);
    let source = PathBuf::from(&backup_path);

    if !source.exists() {
        return Err(format!("Le fichier de sauvegarde n'existe pas: {}", backup_path));
    }

    // Créer une sauvegarde automatique avant restauration
    let safety_timestamp = chrono::Local::now().format("%Y%m%d_%H%M%S").to_string();
    let backup_dir = app_handle
        .path_resolver()
        .app_data_dir()
        .ok_or("Impossible de localiser AppData")?
        .join("backups");

    let _ = fs::create_dir_all(&backup_dir);
    let safety_backup_path = backup_dir.join(format!("avant_restauration_{}.db", safety_timestamp));
    let _ = fs::copy(&db_path, &safety_backup_path);

    // Remplacement de la base active
    fs::copy(&source, &db_path)
        .map_err(|e| format!("Erreur restauration: {}", e))?;

    Ok(json!({
        "success": true,
        "message": "Base de données restaurée avec succès.",
        "safety_backup": safety_backup_path.to_string_lossy(),
    }))
}

/// Supprime une sauvegarde spécifique
#[tauri::command]
pub fn delete_backup(backup_path: String) -> Result<Value, String> {
    let path = PathBuf::from(&backup_path);
    if !path.exists() {
        return Err("Fichier introuvable.".to_string());
    }

    fs::remove_file(&path).map_err(|e| format!("Erreur suppression: {}", e))?;

    Ok(json!({
        "success": true,
        "message": "Sauvegarde supprimée.",
    }))
}
