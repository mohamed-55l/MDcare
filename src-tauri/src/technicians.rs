// Module Rust pour l'Authentification, Sécurité et Gestion des Techniciens

use crate::database::{get_connection, get_db_path, hash_password};
use crate::models::Technicien;
use rusqlite::params;
use tauri::AppHandle;

#[tauri::command]
pub fn login(
    app_handle: AppHandle,
    nom_utilisateur: String,
    mot_de_passe: String,
) -> Result<Technicien, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let hashed_pw = hash_password(&mot_de_passe);

    let res = conn.query_row(
        "SELECT id, nom, prenom, matricule, service, nom_utilisateur, role, date_creation 
         FROM techniciens 
         WHERE nom_utilisateur = ?1 AND mot_de_passe_hash = ?2",
        params![nom_utilisateur.trim(), hashed_pw],
        |row| {
            Ok(Technicien {
                id: Some(row.get(0)?),
                nom: row.get(1)?,
                prenom: row.get(2)?,
                matricule: row.get(3)?,
                service: row.get(4)?,
                nom_utilisateur: row.get(5)?,
                mot_de_passe_hash: None, // Sécurité: ne jamais renvoyer le hash au frontend
                role: row.get(6)?,
                date_creation: Some(row.get(7)?),
            })
        },
    );

    res.map_err(|_| "Nom d'utilisateur ou mot de passe incorrect.".to_string())
}

#[tauri::command]
pub fn get_technicians(app_handle: AppHandle) -> Result<Vec<Technicien>, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, nom, prenom, matricule, service, nom_utilisateur, role, date_creation 
             FROM techniciens 
             ORDER BY id ASC",
        )
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(Technicien {
                id: Some(row.get(0)?),
                nom: row.get(1)?,
                prenom: row.get(2)?,
                matricule: row.get(3)?,
                service: row.get(4)?,
                nom_utilisateur: row.get(5)?,
                mot_de_passe_hash: None,
                role: row.get(6)?,
                date_creation: Some(row.get(7)?),
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for t in iter {
        if let Ok(tech) = t {
            list.push(tech);
        }
    }

    Ok(list)
}

#[tauri::command]
pub fn create_technician(
    app_handle: AppHandle,
    nom: String,
    prenom: String,
    matricule: String,
    service: String,
    nom_utilisateur: String,
    mot_de_passe: String,
    role: String,
) -> Result<Technicien, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let hashed_pw = hash_password(&mot_de_passe);

    conn.execute(
        "INSERT INTO techniciens (nom, prenom, matricule, service, nom_utilisateur, mot_de_passe_hash, role)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            nom.trim(),
            prenom.trim(),
            matricule.trim(),
            service.trim(),
            nom_utilisateur.trim(),
            hashed_pw,
            role.trim()
        ],
    )
    .map_err(|e| {
        if e.to_string().contains("matricule") {
            "Le matricule existe déjà.".to_string()
        } else if e.to_string().contains("nom_utilisateur") {
            "Le nom d'utilisateur est déjà utilisé.".to_string()
        } else {
            format!("Erreur création technicien: {}", e)
        }
    })?;

    let new_id = conn.last_insert_rowid();

    conn.query_row(
        "SELECT id, nom, prenom, matricule, service, nom_utilisateur, role, date_creation 
         FROM techniciens WHERE id = ?1",
        [new_id],
        |row| {
            Ok(Technicien {
                id: Some(row.get(0)?),
                nom: row.get(1)?,
                prenom: row.get(2)?,
                matricule: row.get(3)?,
                service: row.get(4)?,
                nom_utilisateur: row.get(5)?,
                mot_de_passe_hash: None,
                role: row.get(6)?,
                date_creation: Some(row.get(7)?),
            })
        },
    )
    .map_err(|e| format!("Erreur récupération: {}", e))
}

#[tauri::command]
pub fn update_technician(
    app_handle: AppHandle,
    id: i64,
    nom: String,
    prenom: String,
    matricule: String,
    service: String,
    role: String,
) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let rows = conn
        .execute(
            "UPDATE techniciens SET nom = ?1, prenom = ?2, matricule = ?3, service = ?4, role = ?5 WHERE id = ?6",
            params![nom.trim(), prenom.trim(), matricule.trim(), service.trim(), role.trim(), id],
        )
        .map_err(|e| format!("Erreur modification: {}", e))?;

    Ok(rows > 0)
}

#[tauri::command]
pub fn change_password(
    app_handle: AppHandle,
    id: i64,
    nouveau_mot_de_passe: String,
) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let hashed_pw = hash_password(&nouveau_mot_de_passe);

    let rows = conn
        .execute(
            "UPDATE techniciens SET mot_de_passe_hash = ?1 WHERE id = ?2",
            params![hashed_pw, id],
        )
        .map_err(|e| format!("Erreur changement mot de passe: {}", e))?;

    Ok(rows > 0)
}

#[tauri::command]
pub fn delete_technician(app_handle: AppHandle, id: i64) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    // Empêcher la suppression du compte administrateur principal #1
    if id == 1 {
        return Err("Le compte administrateur principal ne peut pas être supprimé.".to_string());
    }

    let rows = conn
        .execute("DELETE FROM techniciens WHERE id = ?1", [id])
        .map_err(|e| format!("Erreur suppression technicien: {}", e))?;

    Ok(rows > 0)
}
