// Module Rust pour le calcul des Statistiques Globales et Indicateurs Cliniques (100% Hors-Ligne)

use crate::database::{get_connection, get_db_path};
use serde_json::{json, Value};
use tauri::AppHandle;

#[tauri::command]
pub fn get_advanced_stats(app_handle: AppHandle) -> Result<Value, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    // 1. Total Patients
    let total_patients: i64 = conn
        .query_row("SELECT COUNT(*) FROM patients", [], |r| r.get(0))
        .unwrap_or(0);

    // 2. Total Passages
    let total_passages: i64 = conn
        .query_row("SELECT COUNT(*) FROM passages", [], |r| r.get(0))
        .unwrap_or(0);

    // 3. Passages du mois en cours
    let passages_this_month: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM passages WHERE strftime('%Y-%m', date_arrivee) = strftime('%Y-%m', datetime('now', '+1 hours'))",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);

    // 4. Décompte par priorité
    let priority_high: i64 = conn
        .query_row("SELECT COUNT(*) FROM passages WHERE niveau_priorite = 'HAUTE'", [], |r| r.get(0))
        .unwrap_or(0);

    let priority_medium: i64 = conn
        .query_row("SELECT COUNT(*) FROM passages WHERE niveau_priorite = 'MOYENNE'", [], |r| r.get(0))
        .unwrap_or(0);

    let priority_normal: i64 = conn
        .query_row("SELECT COUNT(*) FROM passages WHERE niveau_priorite = 'NORMALE'", [], |r| r.get(0))
        .unwrap_or(0);

    let priority_high_percent = if total_passages > 0 {
        (priority_high as f64 / total_passages as f64 * 100.0).round()
    } else {
        0.0
    };

    // 5. Passages des 7 derniers jours
    let mut stmt_days = conn
        .prepare(
            "WITH RECURSIVE jours(jour) AS (
                SELECT date(datetime('now', '+1 hours', '-6 days'))
                UNION ALL
                SELECT date(jour, '+1 day') FROM jours WHERE jour < date(datetime('now', '+1 hours'))
             )
             SELECT jours.jour, COUNT(p.id)
             FROM jours LEFT JOIN passages p ON date(datetime(p.date_arrivee, '+1 hours')) = jours.jour
             GROUP BY jours.jour ORDER BY jours.jour ASC",
        )
        .map_err(|e| e.to_string())?;

    let days_iter = stmt_days
        .query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?)))
        .map_err(|e| e.to_string())?;

    let mut days_list = Vec::new();
    for d in days_iter {
        if let Ok((jour, count)) = d {
            days_list.push(json!({ "date": jour, "count": count }));
        }
    }

    // 6. Répartition par destination d'orientation
    let mut stmt_dest = conn
        .prepare(
            "SELECT d.nom, COUNT(o.id) as total 
             FROM destinations d 
             LEFT JOIN orientations o ON d.id = o.destination_id 
             GROUP BY d.id HAVING total > 0 
             ORDER BY total DESC",
        )
        .map_err(|e| e.to_string())?;

    let dest_iter = stmt_dest
        .query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?)))
        .map_err(|e| e.to_string())?;

    let mut dest_list = Vec::new();
    for d in dest_iter {
        if let Ok((nom, count)) = d {
            dest_list.push(json!({ "destination": nom, "count": count }));
        }
    }

    // 7. Répartition par origine des patients
    let mut stmt_orig = conn
        .prepare(
            "SELECT origine, COUNT(*) as total 
             FROM patients 
             GROUP BY origine 
             ORDER BY total DESC LIMIT 6",
        )
        .map_err(|e| e.to_string())?;

    let orig_iter = stmt_orig
        .query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?)))
        .map_err(|e| e.to_string())?;

    let mut orig_list = Vec::new();
    for o in orig_iter {
        if let Ok((origine, count)) = o {
            orig_list.push(json!({ "origine": origine, "count": count }));
        }
    }

    Ok(json!({
        "total_patients": total_patients,
        "total_passages": total_passages,
        "passages_this_month": passages_this_month,
        "priority_high_percent": priority_high_percent,
        "priority_high": priority_high,
        "priority_medium": priority_medium,
        "priority_normal": priority_normal,
        "passages_by_day": days_list,
        "destinations": dest_list,
        "origins": orig_list,
    }))
}
