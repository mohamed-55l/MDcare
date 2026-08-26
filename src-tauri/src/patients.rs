// Module Rust pour la gestion des patients (CRUD & Recherche)

use crate::database::{get_connection, get_db_path};
use crate::models::Patient;
use chrono::{Datelike, NaiveDate, Utc};
use rusqlite::params;
use tauri::AppHandle;

/// Calcule l'âge à partir de la date de naissance (Format YYYY-MM-DD)
pub fn calculate_age(dob_str: &str) -> i32 {
    if let Ok(dob) = NaiveDate::parse_from_str(dob_str, "%Y-%m-%d") {
        let now = Utc::now().date_naive();
        let mut age = now.year() - dob.year();
        if now.ordinal() < dob.ordinal() {
            age -= 1;
        }
        if age < 0 { 0 } else { age }
    } else {
        0
    }
}

/// Génère un numéro de dossier unique automatiquement (ex: PAT-2026-0001)
pub fn generate_dossier_number(conn: &rusqlite::Connection) -> String {
    let year = Utc::now().year();
    let count: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM patients WHERE strftime('%Y', date_creation) = ?1",
            [year.to_string()],
            |row| row.get(0),
        )
        .unwrap_or(0);
    format!("PAT-{}-{:04}", year, count + 1)
}

#[tauri::command]
pub fn get_patients(app_handle: AppHandle, search: Option<String>) -> Result<Vec<Patient>, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let mut sql = String::from(
        "SELECT id, numero_dossier, nom, prenom, date_naissance, sexe, origine, telephone, date_creation 
         FROM patients",
    );

    let mut params_vec: Vec<String> = Vec::new();

    if let Some(s) = search {
        let clean = s.trim();
        if !clean.is_empty() {
            sql.push_str(
                " WHERE numero_dossier LIKE ?1 OR nom LIKE ?1 OR prenom LIKE ?1 OR telephone LIKE ?1",
            );
            params_vec.push(format!("%{}%", clean));
        }
    }

    sql.push_str(" ORDER BY id DESC");

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    
    let patient_iter = if !params_vec.is_empty() {
        stmt.query_map([&params_vec[0]], |row| {
            let dob: String = row.get(4)?;
            let age = calculate_age(&dob);
            Ok(Patient {
                id: Some(row.get(0)?),
                numero_dossier: row.get(1)?,
                nom: row.get(2)?,
                prenom: row.get(3)?,
                date_naissance: dob,
                age: Some(age),
                sexe: row.get(5)?,
                origine: row.get(6)?,
                telephone: row.get(7)?,
                date_creation: Some(row.get(8)?),
            })
        })
        .map_err(|e| e.to_string())?
    } else {
        stmt.query_map([], |row| {
            let dob: String = row.get(4)?;
            let age = calculate_age(&dob);
            Ok(Patient {
                id: Some(row.get(0)?),
                numero_dossier: row.get(1)?,
                nom: row.get(2)?,
                prenom: row.get(3)?,
                date_naissance: dob,
                age: Some(age),
                sexe: row.get(5)?,
                origine: row.get(6)?,
                telephone: row.get(7)?,
                date_creation: Some(row.get(8)?),
            })
        })
        .map_err(|e| e.to_string())?
    };

    let mut patients = Vec::new();
    for p in patient_iter {
        if let Ok(patient) = p {
            patients.push(patient);
        }
    }

    Ok(patients)
}

#[tauri::command]
pub fn get_patient_by_id(app_handle: AppHandle, id: i64) -> Result<Patient, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    conn.query_row(
        "SELECT id, numero_dossier, nom, prenom, date_naissance, sexe, origine, telephone, date_creation 
         FROM patients WHERE id = ?1",
        [id],
        |row| {
            let dob: String = row.get(4)?;
            let age = calculate_age(&dob);
            Ok(Patient {
                id: Some(row.get(0)?),
                numero_dossier: row.get(1)?,
                nom: row.get(2)?,
                prenom: row.get(3)?,
                date_naissance: dob,
                age: Some(age),
                sexe: row.get(5)?,
                origine: row.get(6)?,
                telephone: row.get(7)?,
                date_creation: Some(row.get(8)?),
            })
        },
    )
    .map_err(|e| format!("Patient non trouvé: {}", e))
}

#[tauri::command]
pub fn create_patient(
    app_handle: AppHandle,
    nom: String,
    prenom: String,
    date_naissance: String,
    sexe: String,
    origine: String,
    telephone: Option<String>,
    numero_dossier: Option<String>,
) -> Result<Patient, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    // Auto-génération ou validation du numéro de dossier
    let num_dossier = match numero_dossier {
        Some(num) if !num.trim().is_empty() => num.trim().to_string(),
        _ => generate_dossier_number(&conn),
    };

    conn.execute(
        "INSERT INTO patients (numero_dossier, nom, prenom, date_naissance, sexe, origine, telephone)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            num_dossier,
            nom.trim(),
            prenom.trim(),
            date_naissance.trim(),
            sexe.trim(),
            origine.trim(),
            telephone,
        ],
    )
    .map_err(|e| {
        if e.to_string().contains("UNIQUE") {
            "Le numéro de dossier existe déjà dans le système.".to_string()
        } else {
            format!("Erreur lors de la création du patient: {}", e)
        }
    })?;

    let new_id = conn.last_insert_rowid();
    get_patient_by_id(app_handle, new_id)
}

#[tauri::command]
pub fn update_patient(
    app_handle: AppHandle,
    id: i64,
    nom: String,
    prenom: String,
    date_naissance: String,
    sexe: String,
    origine: String,
    telephone: Option<String>,
) -> Result<Patient, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE patients 
         SET nom = ?1, prenom = ?2, date_naissance = ?3, sexe = ?4, origine = ?5, telephone = ?6
         WHERE id = ?7",
        params![
            nom.trim(),
            prenom.trim(),
            date_naissance.trim(),
            sexe.trim(),
            origine.trim(),
            telephone,
            id
        ],
    )
    .map_err(|e| format!("Erreur modification patient: {}", e))?;

    get_patient_by_id(app_handle, id)
}

#[tauri::command]
pub fn delete_patient(app_handle: AppHandle, id: i64) -> Result<bool, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    let rows = conn
        .execute("DELETE FROM patients WHERE id = ?1", [id])
        .map_err(|e| format!("Erreur suppression patient: {}", e))?;

    Ok(rows > 0)
}
