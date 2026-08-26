// Module Rust pour la gestion des Traitements Administrés

use crate::database::{get_connection, get_db_path};
use crate::models::Traitement;
use rusqlite::params;
use tauri::AppHandle;

#[tauri::command]
pub fn get_treatments_by_passage(app_handle: AppHandle, passage_id: i64) -> Result<Vec<Traitement>, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT t.id, t.passage_id, t.nom_traitement, t.dose, t.voie_administration, 
                    t.date_administration, t.technicien_id, (tech.nom || ' ' || tech.prenom) as tech_nom, t.observation
             FROM traitements_administres t
             JOIN techniciens tech ON t.technicien_id = tech.id
             WHERE t.passage_id = ?1
             ORDER BY t.id DESC",
        )
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([passage_id], |row| {
            Ok(Traitement {
                id: Some(row.get(0)?),
                passage_id: row.get(1)?,
                nom_traitement: row.get(2)?,
                dose: row.get(3)?,
                voie_administration: row.get(4)?,
                date_administration: row.get(5)?,
                technicien_id: row.get(6)?,
                technicien_nom: Some(row.get(7)?),
                observation: row.get(8)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for tr in iter {
        if let Ok(traitement) = tr {
            list.push(traitement);
        }
    }

    Ok(list)
}

#[tauri::command]
pub fn get_latest_treatments(app_handle: AppHandle, search: Option<String>) -> Result<Vec<Traitement>, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let mut sql = String::from(
        "SELECT t.id, t.passage_id, t.nom_traitement, t.dose, t.voie_administration, 
                t.date_administration, t.technicien_id, (tech.nom || ' ' || tech.prenom) as tech_nom, t.observation
         FROM traitements_administres t
         JOIN passages p ON t.passage_id = p.id
         JOIN patients pt ON p.patient_id = pt.id
         JOIN techniciens tech ON t.technicien_id = tech.id",
    );

    let mut params_vec: Vec<String> = Vec::new();

    if let Some(s) = search {
        let clean = s.trim();
        if !clean.is_empty() {
            sql.push_str(" WHERE pt.numero_dossier LIKE ?1 OR pt.nom LIKE ?1 OR pt.prenom LIKE ?1 OR t.nom_traitement LIKE ?1");
            params_vec.push(format!("%{}%", clean));
        }
    }

    sql.push_str(" ORDER BY t.id DESC LIMIT 50");

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;

    let iter = if !params_vec.is_empty() {
        stmt.query_map([&params_vec[0]], |row| {
            Ok(Traitement {
                id: Some(row.get(0)?),
                passage_id: row.get(1)?,
                nom_traitement: row.get(2)?,
                dose: row.get(3)?,
                voie_administration: row.get(4)?,
                date_administration: row.get(5)?,
                technicien_id: row.get(6)?,
                technicien_nom: Some(row.get(7)?),
                observation: row.get(8)?,
            })
        })
        .map_err(|e| e.to_string())?
    } else {
        stmt.query_map([], |row| {
            Ok(Traitement {
                id: Some(row.get(0)?),
                passage_id: row.get(1)?,
                nom_traitement: row.get(2)?,
                dose: row.get(3)?,
                voie_administration: row.get(4)?,
                date_administration: row.get(5)?,
                technicien_id: row.get(6)?,
                technicien_nom: Some(row.get(7)?),
                observation: row.get(8)?,
            })
        })
        .map_err(|e| e.to_string())?
    };

    let mut list = Vec::new();
    for tr in iter {
        if let Ok(traitement) = tr {
            list.push(traitement);
        }
    }

    Ok(list)
}

#[tauri::command]
pub fn create_treatment(
    app_handle: AppHandle,
    passage_id: i64,
    nom_traitement: String,
    dose: String,
    voie_administration: String,
    observation: Option<String>,
    technicien_id: i64,
) -> Result<Traitement, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT INTO traitements_administres (passage_id, nom_traitement, dose, voie_administration, observation, technicien_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![
            passage_id,
            nom_traitement.trim(),
            dose.trim(),
            voie_administration.trim(),
            observation,
            technicien_id
        ],
    )
    .map_err(|e| format!("Erreur enregistrement traitement: {}", e))?;

    let new_id = conn.last_insert_rowid();

    conn.query_row(
        "SELECT t.id, t.passage_id, t.nom_traitement, t.dose, t.voie_administration, 
                t.date_administration, t.technicien_id, (tech.nom || ' ' || tech.prenom) as tech_nom, t.observation
         FROM traitements_administres t
         JOIN techniciens tech ON t.technicien_id = tech.id
         WHERE t.id = ?1",
        [new_id],
        |row| {
            Ok(Traitement {
                id: Some(row.get(0)?),
                passage_id: row.get(1)?,
                nom_traitement: row.get(2)?,
                dose: row.get(3)?,
                voie_administration: row.get(4)?,
                date_administration: row.get(5)?,
                technicien_id: row.get(6)?,
                technicien_nom: Some(row.get(7)?),
                observation: row.get(8)?,
            })
        },
    )
    .map_err(|e| format!("Erreur récupération traitement: {}", e))
}

#[tauri::command]
pub fn update_treatment(
    app_handle: AppHandle,
    id: i64,
    nom_traitement: String,
    dose: String,
    voie_administration: String,
    observation: Option<String>,
) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let rows = conn
        .execute(
            "UPDATE traitements_administres 
             SET nom_traitement = ?1, dose = ?2, voie_administration = ?3, observation = ?4
             WHERE id = ?5",
            params![nom_traitement.trim(), dose.trim(), voie_administration.trim(), observation, id],
        )
        .map_err(|e| format!("Erreur modification traitement: {}", e))?;

    Ok(rows > 0)
}

#[tauri::command]
pub fn delete_treatment(app_handle: AppHandle, id: i64) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let rows = conn
        .execute("DELETE FROM traitements_administres WHERE id = ?1", [id])
        .map_err(|e| format!("Erreur suppression traitement: {}", e))?;

    Ok(rows > 0)
}
