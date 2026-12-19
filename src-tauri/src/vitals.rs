// Module Rust pour la prise et consultation des Signes Vitaux

use crate::database::{get_connection, get_db_path};
use crate::models::SignesVitaux;
use rusqlite::params;
use tauri::AppHandle;

#[tauri::command]
pub fn get_vitals_by_passage(app_handle: AppHandle, passage_id: i64) -> Result<Vec<SignesVitaux>, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT sv.id, sv.passage_id, sv.ta_systolique, sv.ta_diastolique, sv.temperature, 
                    sv.spo2, sv.fc, sv.fr, sv.ecg, sv.observation, sv.date_mesure, 
                    sv.technicien_id, (t.nom || ' ' || t.prenom) as tech_nom
             FROM signes_vitaux sv
             JOIN techniciens t ON sv.technicien_id = t.id
             WHERE sv.passage_id = ?1
             ORDER BY sv.id DESC",
        )
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([passage_id], |row| {
            Ok(SignesVitaux {
                id: Some(row.get(0)?),
                passage_id: row.get(1)?,
                ta_systolique: row.get(2)?,
                ta_diastolique: row.get(3)?,
                temperature: row.get(4)?,
                spo2: row.get(5)?,
                fc: row.get(6)?,
                fr: row.get(7)?,
                ecg: row.get(8)?,
                observation: row.get(9)?,
                date_mesure: row.get(10)?,
                technicien_id: row.get(11)?,
                technicien_nom: Some(row.get(12)?),
                examens_complementaires: None, gad: None,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for v in iter {
        if let Ok(vitals) = v {
            list.push(vitals);
        }
    }

    Ok(list)
}

#[tauri::command]
pub fn get_latest_vitals(app_handle: AppHandle, search: Option<String>) -> Result<Vec<SignesVitaux>, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let mut sql = String::from(
        "SELECT sv.id, sv.passage_id, sv.ta_systolique, sv.ta_diastolique, sv.temperature, 
                sv.spo2, sv.fc, sv.fr, sv.ecg, sv.observation, sv.date_mesure, 
                sv.technicien_id, (t.nom || ' ' || t.prenom) as tech_nom
         FROM signes_vitaux sv
         JOIN passages p ON sv.passage_id = p.id
         JOIN patients pt ON p.patient_id = pt.id
         JOIN techniciens t ON sv.technicien_id = t.id",
    );

    let mut params_vec: Vec<String> = Vec::new();

    if let Some(s) = search {
        let clean = s.trim();
        if !clean.is_empty() {
            sql.push_str(" WHERE pt.numero_dossier LIKE ?1 OR pt.nom LIKE ?1 OR pt.prenom LIKE ?1");
            params_vec.push(format!("%{}%", clean));
        }
    }

    sql.push_str(" ORDER BY sv.id DESC LIMIT 50");

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map(rusqlite::params_from_iter(&params_vec), |row| {
            Ok(SignesVitaux {
                id: Some(row.get(0)?),
                passage_id: row.get(1)?,
                ta_systolique: row.get(2)?,
                ta_diastolique: row.get(3)?,
                temperature: row.get(4)?,
                spo2: row.get(5)?,
                fc: row.get(6)?,
                fr: row.get(7)?,
                ecg: row.get(8)?,
                observation: row.get(9)?,
                date_mesure: row.get(10)?,
                technicien_id: row.get(11)?,
                technicien_nom: Some(row.get(12)?),
                examens_complementaires: None, gad: None,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for v in iter {
        if let Ok(vitals) = v {
            list.push(vitals);
        }
    }

    Ok(list)
}

#[tauri::command]
pub fn create_vitals(
    app_handle: AppHandle,
    passage_id: i64,
    ta_systolique: Option<i32>,
    ta_diastolique: Option<i32>,
    temperature: Option<f64>,
    spo2: Option<i32>,
    fc: Option<i32>,
    fr: Option<i32>,
    ecg: String,
    observation: Option<String>,
    examens_complementaires: Option<String>,
    gad: Option<String>,
    technicien_id: i64,
) -> Result<SignesVitaux, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let ecg_clean = match ecg.trim().to_uppercase().replace('É', "E").as_str() {
        "NORMAL" => "NORMAL",
        "ANORMAL" => "ANORMAL",
        _ => "NON_REALISE",
    };

    conn.execute(
        "INSERT INTO signes_vitaux (passage_id, ta_systolique, ta_diastolique, temperature, spo2, fc, fr, ecg, observation, examens_complementaires, gad, technicien_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
        params![
            passage_id,
            ta_systolique,
            ta_diastolique,
            temperature,
            spo2,
            fc,
            fr,
            ecg_clean,
            observation,
            examens_complementaires,
            gad,
            technicien_id
        ],
    )
    .map_err(|e| format!("Erreur enregistrement signes vitaux: {}", e))?;

    let new_id = conn.last_insert_rowid();

    conn.query_row(
        "SELECT sv.id, sv.passage_id, sv.ta_systolique, sv.ta_diastolique, sv.temperature, 
                sv.spo2, sv.fc, sv.fr, sv.ecg, sv.observation, sv.date_mesure, 
                sv.technicien_id, (t.nom || ' ' || t.prenom) as tech_nom
         FROM signes_vitaux sv
         JOIN techniciens t ON sv.technicien_id = t.id
         WHERE sv.id = ?1",
        [new_id],
        |row| {
            Ok(SignesVitaux {
                id: Some(row.get(0)?),
                passage_id: row.get(1)?,
                ta_systolique: row.get(2)?,
                ta_diastolique: row.get(3)?,
                temperature: row.get(4)?,
                spo2: row.get(5)?,
                fc: row.get(6)?,
                fr: row.get(7)?,
                ecg: row.get(8)?,
                observation: row.get(9)?,
                date_mesure: row.get(10)?,
                technicien_id: row.get(11)?,
                technicien_nom: Some(row.get(12)?),
                examens_complementaires: None, gad: None,
            })
        },
    )
    .map_err(|e| format!("Erreur récupération signes vitaux: {}", e))
}

#[tauri::command]
pub fn delete_vitals(app_handle: AppHandle, id: i64) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let rows = conn
        .execute("DELETE FROM signes_vitaux WHERE id = ?1", [id])
        .map_err(|e| format!("Erreur suppression signes vitaux: {}", e))?;

    Ok(rows > 0)
}

#[tauri::command]
pub fn update_vitals(
    app_handle: AppHandle,
    id: i64,
    ta_systolique: Option<i32>, ta_diastolique: Option<i32>, temperature: Option<f64>,
    spo2: Option<i32>, fc: Option<i32>, fr: Option<i32>, ecg: String,
    observation: Option<String>, examens_complementaires: Option<String>, gad: Option<String>,
) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;
    let ecg_clean = match ecg.trim().to_uppercase().as_str() { "NORMAL" => "NORMAL", "ANORMAL" => "ANORMAL", _ => "NON_REALISE" };
    let rows = conn.execute(
        "UPDATE signes_vitaux SET ta_systolique=?1, ta_diastolique=?2, temperature=?3, spo2=?4, fc=?5, fr=?6, ecg=?7, observation=?8, examens_complementaires=?9, gad=?10 WHERE id=?11",
        params![ta_systolique, ta_diastolique, temperature, spo2, fc, fr, ecg_clean, observation, examens_complementaires, gad, id],
    ).map_err(|e| format!("Erreur modification signes vitaux: {}", e))?;
    Ok(rows > 0)
}
