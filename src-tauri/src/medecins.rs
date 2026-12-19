use crate::database::{get_connection, get_db_path};
use crate::models::Medecin;
use rusqlite::params;
use tauri::AppHandle;

#[tauri::command]
pub fn get_medecins(app_handle: AppHandle) -> Result<Vec<Medecin>, String> {
    let conn = get_connection(&get_db_path(&app_handle)).map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare("SELECT id, nom, prenom, specialite, date_creation FROM medecins ORDER BY nom, prenom").map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |row| Ok(Medecin { id: Some(row.get(0)?), nom: row.get(1)?, prenom: row.get(2)?, specialite: row.get(3)?, date_creation: Some(row.get(4)?) })).map_err(|e| e.to_string())?;
    Ok(rows.filter_map(Result::ok).collect())
}

#[tauri::command]
pub fn create_medecin(app_handle: AppHandle, nom: String, prenom: String, specialite: String) -> Result<Medecin, String> {
    let conn = get_connection(&get_db_path(&app_handle)).map_err(|e| e.to_string())?;
    conn.execute("INSERT INTO medecins (nom, prenom, specialite) VALUES (?1, ?2, ?3)", params![nom.trim(), prenom.trim(), specialite.trim()]).map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    conn.query_row("SELECT id, nom, prenom, specialite, date_creation FROM medecins WHERE id=?1", [id], |row| Ok(Medecin { id: Some(row.get(0)?), nom: row.get(1)?, prenom: row.get(2)?, specialite: row.get(3)?, date_creation: Some(row.get(4)?) })).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_medecin(app_handle: AppHandle, id: i64, nom: String, prenom: String, specialite: String) -> Result<bool, String> {
    let conn = get_connection(&get_db_path(&app_handle)).map_err(|e| e.to_string())?;
    Ok(conn.execute("UPDATE medecins SET nom=?1, prenom=?2, specialite=?3 WHERE id=?4", params![nom.trim(), prenom.trim(), specialite.trim(), id]).map_err(|e| e.to_string())? > 0)
}

#[tauri::command]
pub fn delete_medecin(app_handle: AppHandle, id: i64) -> Result<bool, String> {
    let conn = get_connection(&get_db_path(&app_handle)).map_err(|e| e.to_string())?;
    Ok(conn.execute("DELETE FROM medecins WHERE id=?1", [id]).map_err(|e| e.to_string())? > 0)
}