// Module Rust pour la gestion des Destinations et Orientations Hospitalières

use crate::database::{get_connection, get_db_path};
use crate::models::{Destination, Orientation};
use rusqlite::params;
use tauri::AppHandle;

#[tauri::command]
pub fn get_destinations(app_handle: AppHandle) -> Result<Vec<Destination>, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare("SELECT id, nom, description, actif FROM destinations WHERE actif = 1 ORDER BY nom ASC")
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            let actif_int: i32 = row.get(3)?;
            Ok(Destination {
                id: Some(row.get(0)?),
                nom: row.get(1)?,
                description: row.get(2)?,
                actif: actif_int == 1,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for d in iter {
        if let Ok(dest) = d {
            list.push(dest);
        }
    }

    Ok(list)
}

#[tauri::command]
pub fn create_destination(
    app_handle: AppHandle,
    nom: String,
    description: Option<String>,
) -> Result<Destination, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT INTO destinations (nom, description, actif) VALUES (?1, ?2, 1)",
        params![nom.trim(), description],
    )
    .map_err(|e| format!("Erreur création destination: {}", e))?;

    let new_id = conn.last_insert_rowid();

    conn.query_row(
        "SELECT id, nom, description, actif FROM destinations WHERE id = ?1",
        [new_id],
        |row| {
            let actif_int: i32 = row.get(3)?;
            Ok(Destination {
                id: Some(row.get(0)?),
                nom: row.get(1)?,
                description: row.get(2)?,
                actif: actif_int == 1,
            })
        },
    )
    .map_err(|e| format!("Erreur récupération destination: {}", e))
}

#[tauri::command]
pub fn get_orientations(app_handle: AppHandle, search: Option<String>) -> Result<Vec<Orientation>, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let mut sql = String::from(
        "SELECT o.id, o.passage_id, o.destination_id, d.nom as dest_nom, 
                o.date_orientation, o.observation, o.technicien_id, (tech.nom || ' ' || tech.prenom) as tech_nom
         FROM orientations o
         JOIN passages p ON o.passage_id = p.id
         JOIN patients pt ON p.patient_id = pt.id
         JOIN destinations d ON o.destination_id = d.id
         JOIN techniciens tech ON o.technicien_id = tech.id",
    );

    let mut params_vec: Vec<String> = Vec::new();

    if let Some(s) = search {
        let clean = s.trim();
        if !clean.is_empty() {
            sql.push_str(" WHERE pt.numero_dossier LIKE ?1 OR pt.nom LIKE ?1 OR pt.prenom LIKE ?1 OR d.nom LIKE ?1");
            params_vec.push(format!("%{}%", clean));
        }
    }

    sql.push_str(" ORDER BY o.id DESC");

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;

    let iter = if !params_vec.is_empty() {
        stmt.query_map([&params_vec[0]], |row| {
            Ok(Orientation {
                id: Some(row.get(0)?),
                passage_id: row.get(1)?,
                destination_id: row.get(2)?,
                destination_nom: Some(row.get(3)?),
                date_orientation: row.get(4)?,
                observation: row.get(5)?,
                technicien_id: row.get(6)?,
                technicien_nom: Some(row.get(7)?),
            })
        })
        .map_err(|e| e.to_string())?
    } else {
        stmt.query_map([], |row| {
            Ok(Orientation {
                id: Some(row.get(0)?),
                passage_id: row.get(1)?,
                destination_id: row.get(2)?,
                destination_nom: Some(row.get(3)?),
                date_orientation: row.get(4)?,
                observation: row.get(5)?,
                technicien_id: row.get(6)?,
                technicien_nom: Some(row.get(7)?),
            })
        })
        .map_err(|e| e.to_string())?
    };

    let mut list = Vec::new();
    for o in iter {
        if let Ok(ori) = o {
            list.push(ori);
        }
    }

    Ok(list)
}

#[tauri::command]
pub fn create_orientation(
    app_handle: AppHandle,
    passage_id: i64,
    destination_id: i64,
    observation: Option<String>,
    technicien_id: i64,
) -> Result<Orientation, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT INTO orientations (passage_id, destination_id, observation, technicien_id)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(passage_id) DO UPDATE SET 
            destination_id = excluded.destination_id,
            date_orientation = CURRENT_TIMESTAMP,
            observation = excluded.observation,
            technicien_id = excluded.technicien_id",
        params![passage_id, destination_id, observation, technicien_id],
    )
    .map_err(|e| format!("Erreur orientation: {}", e))?;

    let mut stmt = conn
        .prepare(
            "SELECT o.id, o.passage_id, o.destination_id, d.nom as dest_nom, 
                    o.date_orientation, o.observation, o.technicien_id, (tech.nom || ' ' || tech.prenom) as tech_nom
             FROM orientations o
             JOIN destinations d ON o.destination_id = d.id
             JOIN techniciens tech ON o.technicien_id = tech.id
             WHERE o.passage_id = ?1",
        )
        .map_err(|e| e.to_string())?;

    stmt.query_row([passage_id], |row| {
        Ok(Orientation {
            id: Some(row.get(0)?),
            passage_id: row.get(1)?,
            destination_id: row.get(2)?,
            destination_nom: Some(row.get(3)?),
            date_orientation: row.get(4)?,
            observation: row.get(5)?,
            technicien_id: row.get(6)?,
            technicien_nom: Some(row.get(7)?),
        })
    })
    .map_err(|e| format!("Erreur récupération orientation: {}", e))
}

#[tauri::command]
pub fn update_orientation(
    app_handle: AppHandle,
    id: i64,
    destination_id: i64,
    observation: Option<String>,
) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let rows = conn
        .execute(
            "UPDATE orientations SET destination_id = ?1, observation = ?2 WHERE id = ?3",
            params![destination_id, observation, id],
        )
        .map_err(|e| format!("Erreur modification orientation: {}", e))?;

    Ok(rows > 0)
}

#[tauri::command]
pub fn delete_orientation(app_handle: AppHandle, id: i64) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let rows = conn
        .execute("DELETE FROM orientations WHERE id = ?1", [id])
        .map_err(|e| format!("Erreur suppression orientation: {}", e))?;

    Ok(rows > 0)
}
