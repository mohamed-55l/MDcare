// Module Rust pour la gestion des passages / admissions (CRUD & Filtres)

use crate::database::{get_connection, get_db_path};
use crate::models::Passage;
use rusqlite::params;
use tauri::AppHandle;

#[tauri::command]
pub fn get_passages(
    app_handle: AppHandle,
    search: Option<String>,
    priority: Option<String>,
    date_filter: Option<String>,
) -> Result<Vec<Passage>, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let mut sql = String::from(
        "SELECT p.id, p.patient_id, pt.nom, pt.prenom, pt.numero_dossier, p.date_arrivee, 
                p.origine, p.motif_consultation, p.niveau_priorite, p.observation, 
                p.technicien_id, (t.nom || ' ' || t.prenom) as tech_nom
         FROM passages p
         JOIN patients pt ON p.patient_id = pt.id
         JOIN techniciens t ON p.technicien_id = t.id
         WHERE 1=1",
    );

    let mut params_vec: Vec<String> = Vec::new();
    let mut param_idx = 1;

    if let Some(s) = search {
        let clean = s.trim();
        if !clean.is_empty() {
            sql.push_str(&format!(
                " AND (pt.numero_dossier LIKE ?{} OR pt.nom LIKE ?{} OR pt.prenom LIKE ?{})",
                param_idx, param_idx, param_idx
            ));
            params_vec.push(format!("%{}%", clean));
            param_idx += 1;
        }
    }

    if let Some(prio) = priority {
        let clean = prio.trim();
        if !clean.is_empty() && clean != "TOUS" {
            sql.push_str(&format!(" AND p.niveau_priorite = ?{}", param_idx));
            params_vec.push(clean.to_string());
            param_idx += 1;
        }
    }

    if let Some(df) = date_filter {
        let clean = df.trim();
        if !clean.is_empty() {
            sql.push_str(&format!(" AND date(p.date_arrivee) = ?{}", param_idx));
            params_vec.push(clean.to_string());
        }
    }

    sql.push_str(" ORDER BY p.id DESC");

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;

    let passage_iter = stmt
        .query_map(rusqlite::params_from_iter(params_vec.iter()), |row| {
            Ok(Passage {
                id: Some(row.get(0)?),
                patient_id: row.get(1)?,
                patient_nom: Some(row.get(2)?),
                patient_prenom: Some(row.get(3)?),
                patient_numero_dossier: Some(row.get(4)?),
                date_arrivee: row.get(5)?,
                origine: row.get(6)?,
                motif_consultation: row.get(7)?,
                niveau_priorite: row.get(8)?,
                observation: row.get(9)?,
                technicien_id: row.get(10)?,
                technicien_nom: Some(row.get(11)?),
                medecin_nom: None,
                medecin_id: None,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut passages = Vec::new();
    for p in passage_iter {
        if let Ok(passage) = p {
            passages.push(passage);
        }
    }

    Ok(passages)
}

#[tauri::command]
pub fn get_passages_by_patient(app_handle: AppHandle, patient_id: i64) -> Result<Vec<Passage>, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT p.id, p.patient_id, pt.nom, pt.prenom, pt.numero_dossier, p.date_arrivee, 
                    p.origine, p.motif_consultation, p.niveau_priorite, p.observation, 
                    p.technicien_id, (t.nom || ' ' || t.prenom) as tech_nom
             FROM passages p
             JOIN patients pt ON p.patient_id = pt.id
             JOIN techniciens t ON p.technicien_id = t.id
             WHERE p.patient_id = ?1
             ORDER BY p.id DESC",
        )
        .map_err(|e| e.to_string())?;

    let passage_iter = stmt
        .query_map([patient_id], |row| {
            Ok(Passage {
                id: Some(row.get(0)?),
                patient_id: row.get(1)?,
                patient_nom: Some(row.get(2)?),
                patient_prenom: Some(row.get(3)?),
                patient_numero_dossier: Some(row.get(4)?),
                date_arrivee: row.get(5)?,
                origine: row.get(6)?,
                motif_consultation: row.get(7)?,
                niveau_priorite: row.get(8)?,
                observation: row.get(9)?,
                technicien_id: row.get(10)?,
                technicien_nom: Some(row.get(11)?),
                medecin_nom: None,
                medecin_id: None,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut passages = Vec::new();
    for p in passage_iter {
        if let Ok(passage) = p {
            passages.push(passage);
        }
    }

    Ok(passages)
}

#[tauri::command]
pub fn create_passage(
    app_handle: AppHandle,
    patient_id: i64,
    origine: String,
    motif_consultation: String,
    niveau_priorite: String,
    observation: Option<String>,
    technicien_id: i64,
    medecin_nom: Option<String>,
    medecin_id: Option<i64>,
) -> Result<Passage, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT INTO passages (patient_id, origine, motif_consultation, niveau_priorite, observation, technicien_id, medecin_nom, medecin_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            patient_id,
            origine.trim(),
            motif_consultation.trim(),
            niveau_priorite.trim(),
            observation,
            technicien_id
            , medecin_nom, medecin_id
        ],
    )
    .map_err(|e| format!("Erreur lors de la création du passage: {}", e))?;

    let new_id = conn.last_insert_rowid();
    
    // Renvoyer le passage nouvellement créé
    let mut stmt = conn
        .prepare(
            "SELECT p.id, p.patient_id, pt.nom, pt.prenom, pt.numero_dossier, p.date_arrivee, 
                    p.origine, p.motif_consultation, p.niveau_priorite, p.observation, 
                    p.technicien_id, (t.nom || ' ' || t.prenom) as tech_nom, p.medecin_nom
             FROM passages p
             JOIN patients pt ON p.patient_id = pt.id
             JOIN techniciens t ON p.technicien_id = t.id
             WHERE p.id = ?1",
        )
        .map_err(|e| e.to_string())?;

    stmt.query_row([new_id], |row| {
        Ok(Passage {
            id: Some(row.get(0)?),
            patient_id: row.get(1)?,
            patient_nom: Some(row.get(2)?),
            patient_prenom: Some(row.get(3)?),
            patient_numero_dossier: Some(row.get(4)?),
            date_arrivee: row.get(5)?,
            origine: row.get(6)?,
            motif_consultation: row.get(7)?,
            niveau_priorite: row.get(8)?,
            observation: row.get(9)?,
            technicien_id: row.get(10)?,
            technicien_nom: Some(row.get(11)?),
            medecin_nom: row.get(12)?,
            medecin_id: None,
        })
    })
    .map_err(|e| format!("Erreur récupération passage: {}", e))
}

#[tauri::command]
pub fn update_passage(
    app_handle: AppHandle,
    id: i64,
    origine: String,
    motif_consultation: String,
    niveau_priorite: String,
    observation: Option<String>,
) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let rows = conn
        .execute(
            "UPDATE passages 
             SET origine = ?1, motif_consultation = ?2, niveau_priorite = ?3, observation = ?4
             WHERE id = ?5",
            params![origine.trim(), motif_consultation.trim(), niveau_priorite.trim(), observation, id],
        )
        .map_err(|e| format!("Erreur mise à jour passage: {}", e))?;

    Ok(rows > 0)
}

#[tauri::command]
pub fn delete_passage(app_handle: AppHandle, id: i64) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let rows = conn
        .execute("DELETE FROM passages WHERE id = ?1", [id])
        .map_err(|e| format!("Erreur suppression passage: {}", e))?;

    Ok(rows > 0)
}

#[tauri::command]
pub fn get_dashboard_stats(app_handle: AppHandle) -> Result<serde_json::Value, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let today_patients: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM patients WHERE date(date_creation) = date(datetime('now', '+1 hours'))",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let today_passages: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM passages WHERE date(date_arrivee) = date(datetime('now', '+1 hours'))",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let priority_high: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM passages WHERE date(date_arrivee) = date(datetime('now', '+1 hours')) AND niveau_priorite = 'HAUTE'",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let priority_medium: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM passages WHERE date(date_arrivee) = date(datetime('now', '+1 hours')) AND niveau_priorite = 'MOYENNE'",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let priority_normal: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM passages WHERE date(date_arrivee) = date(datetime('now', '+1 hours')) AND niveau_priorite = 'NORMALE'",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let pending_orientation: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM passages p WHERE p.id NOT IN (SELECT passage_id FROM orientations)",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    Ok(serde_json::json!({
        "today_patients": today_patients,
        "patients_today": today_patients,
        "today_passages": today_passages,
        "passages_today": today_passages,
        "priority_high": priority_high,
        "priority_medium": priority_medium,
        "priority_normal": priority_normal,
        "pending_orientation": pending_orientation,
    }))
}
