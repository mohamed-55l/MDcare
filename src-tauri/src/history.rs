// Module Rust pour la construction de l'Historique Chronologique Complet d'un Patient

use crate::database::{get_connection, get_db_path};
use crate::models::{Passage, Patient, SignesVitaux, Traitement, Orientation};
use crate::patients::calculate_age;
use serde_json::{json, Value};
use tauri::AppHandle;

#[tauri::command]
pub fn get_patient_full_history(app_handle: AppHandle, patient_id: i64) -> Result<Value, String> {
    let db_path = get_db_path(&app_handle);
    let conn = get_connection(&db_path).map_err(|e| e.to_string())?;

    // 1. Récupération des informations administratives du patient
    let patient = conn.query_row(
        "SELECT id, numero_dossier, nom, prenom, date_naissance, age, sexe, origine, telephone, cin, date_creation,
            (SELECT date_arrivee FROM passages WHERE patient_id = patients.id ORDER BY date_arrivee DESC LIMIT 1),
            (SELECT motif_consultation FROM passages WHERE patient_id = patients.id ORDER BY date_arrivee DESC LIMIT 1)
         FROM patients WHERE id = ?1",
        [patient_id],
        |row| {
            let dob: String = row.get(4)?;
            let age: i32 = row.get::<_, Option<i32>>(5)?.unwrap_or_else(|| calculate_age(&dob));
            Ok(Patient {
                id: Some(row.get(0)?),
                numero_dossier: row.get(1)?,
                nom: row.get(2)?,
                prenom: row.get(3)?,
                date_naissance: dob,
                age: Some(age),
                sexe: row.get(6)?,
                origine: row.get(7)?,
                telephone: row.get(8)?,
                cin: row.get(9)?,
                date_creation: Some(row.get(10)?),
                date_entree: row.get(11)?,
                motif_entree: row.get(12)?,
            })
        },
    ).map_err(|e| format!("Patient non trouvé: {}", e))?;

    // 2. Récupération de tous les passages du patient
    let mut stmt_passages = conn.prepare(
        "SELECT p.id, p.patient_id, p.date_arrivee, p.origine, p.motif_consultation, 
                  p.niveau_priorite, p.observation, p.technicien_id, (t.nom || ' ' || t.prenom) as tech_nom,
                  p.medecin_id, COALESCE(m.nom || ' ' || m.prenom, p.medecin_nom) as medecin_nom
         FROM passages p
         JOIN techniciens t ON p.technicien_id = t.id
              LEFT JOIN medecins m ON p.medecin_id = m.id
         WHERE p.patient_id = ?1
         ORDER BY p.id DESC"
    ).map_err(|e| e.to_string())?;

    let passages_iter = stmt_passages.query_map([patient_id], |row| {
        Ok(Passage {
            id: Some(row.get(0)?),
            patient_id: row.get(1)?,
            patient_nom: Some(patient.nom.clone()),
            patient_prenom: Some(patient.prenom.clone()),
            patient_numero_dossier: Some(patient.numero_dossier.clone()),
            date_arrivee: row.get(2)?,
            origine: row.get(3)?,
            motif_consultation: row.get(4)?,
            niveau_priorite: row.get(5)?,
            observation: row.get(6)?,
            technicien_id: row.get(7)?,
            technicien_nom: Some(row.get(8)?),
            medecin_nom: row.get(10)?,
            medecin_id: row.get(9)?,
        })
    }).map_err(|e| e.to_string())?;

    let mut history_passages = Vec::new();

    for passage_res in passages_iter {
        if let Ok(passage) = passage_res {
            let pid = passage.id.unwrap();

            // 3. Récupération des signes vitaux du passage
            let mut stmt_vitals = conn.prepare(
                "SELECT sv.id, sv.passage_id, sv.ta_systolique, sv.ta_diastolique, sv.temperature, 
                        sv.spo2, sv.fc, sv.fr, sv.ecg, sv.observation, sv.date_mesure, 
                        sv.technicien_id, (t.nom || ' ' || t.prenom) as tech_nom
                 FROM signes_vitaux sv
                 JOIN techniciens t ON sv.technicien_id = t.id
                 WHERE sv.passage_id = ?1 ORDER BY sv.id DESC"
            ).map_err(|e| e.to_string())?;

            let vitals_iter = stmt_vitals.query_map([pid], |row| {
                Ok(SignesVitaux {
                    id: Some(row.get(0)?), passage_id: row.get(1)?, ta_systolique: row.get(2)?,
                    ta_diastolique: row.get(3)?, temperature: row.get(4)?, spo2: row.get(5)?,
                    fc: row.get(6)?, fr: row.get(7)?, ecg: row.get(8)?, observation: row.get(9)?,
                    date_mesure: row.get(10)?, technicien_id: row.get(11)?, technicien_nom: Some(row.get(12)?),
                    examens_complementaires: None, gad: None,
                })
            }).map_err(|e| e.to_string())?;

            let mut vitals_list = Vec::new();
            for v in vitals_iter { if let Ok(vital) = v { vitals_list.push(vital); } }

            // 4. Récupération des traitements du passage
            let mut stmt_treatments = conn.prepare(
                "SELECT t.id, t.passage_id, t.nom_traitement, t.dose, t.voie_administration, 
                        t.date_administration, t.technicien_id, (tech.nom || ' ' || tech.prenom) as tech_nom, t.observation
                 FROM traitements_administres t
                 JOIN techniciens tech ON t.technicien_id = tech.id
                 WHERE t.passage_id = ?1 ORDER BY t.id DESC"
            ).map_err(|e| e.to_string())?;

            let treatments_iter = stmt_treatments.query_map([pid], |row| {
                Ok(Traitement {
                    id: Some(row.get(0)?), passage_id: row.get(1)?, nom_traitement: row.get(2)?,
                    dose: row.get(3)?, voie_administration: row.get(4)?, date_administration: row.get(5)?,
                    technicien_id: row.get(6)?, technicien_nom: Some(row.get(7)?), observation: row.get(8)?,
                })
            }).map_err(|e| e.to_string())?;

            let mut treatments_list = Vec::new();
            for tr in treatments_iter { if let Ok(t) = tr { treatments_list.push(t); } }

            // 5. Récupération de l'orientation du passage
            let orientation_res = conn.query_row(
                "SELECT o.id, o.passage_id, o.destination_id, d.nom as dest_nom, 
                        o.date_orientation, o.observation, o.technicien_id, (tech.nom || ' ' || tech.prenom) as tech_nom
                 FROM orientations o
                 JOIN destinations d ON o.destination_id = d.id
                 JOIN techniciens tech ON o.technicien_id = tech.id
                 WHERE o.passage_id = ?1",
                [pid],
                |row| {
                    Ok(Orientation {
                        id: Some(row.get(0)?), passage_id: row.get(1)?, destination_id: row.get(2)?,
                        destination_nom: Some(row.get(3)?), date_orientation: row.get(4)?, observation: row.get(5)?,
                        technicien_id: row.get(6)?, technicien_nom: Some(row.get(7)?),
                    })
                },
            ).ok();

            history_passages.push(json!({
                "passage": passage,
                "vitals": vitals_list,
                "treatments": treatments_list,
                "orientation": orientation_res,
            }));
        }
    }

    Ok(json!({
        "patient": patient,
        "passages": history_passages,
    }))
}
