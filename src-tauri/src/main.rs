#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod backup;
mod database;
mod history;
mod models;
mod medecins;
mod orientations;
mod passages;
mod patients;
mod stats;
mod technicians;
mod treatments;
mod vitals;


#[tauri::command]
fn ping() -> String {
    "Pong! Backend Rust Tauri & SQLite en cours d'exécution.".to_string()
}

#[tauri::command]
fn get_db_info(app_handle: tauri::AppHandle) -> Result<String, String> {
    let path = database::get_db_path(&app_handle);
    Ok(format!("hopital.db localisé dans: {}", path.display()))
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let handle = app.handle();
            match database::setup_database(&handle) {
                Ok(msg) => println!("{}", msg),
                Err(err) => eprintln!("Erreur lors de l'initialisation de SQLite: {}", err),
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ping,
            get_db_info,
            // Patients
            patients::get_patients,
            patients::get_patient_by_id,
            patients::create_patient,
            patients::update_patient,
            patients::delete_patient,
            // Passages
            passages::get_passages,
            passages::get_passages_by_patient,
            passages::create_passage,
            passages::update_passage,
            passages::delete_passage,
            passages::get_dashboard_stats,
            medecins::get_medecins,
            medecins::create_medecin,
            medecins::update_medecin,
            medecins::delete_medecin,
            // Signes Vitaux
            vitals::get_vitals_by_passage,
            vitals::get_latest_vitals,
            vitals::create_vitals,
            vitals::update_vitals,
            vitals::delete_vitals,
            // Traitements
            treatments::get_treatments_by_passage,
            treatments::get_latest_treatments,
            treatments::create_treatment,
            treatments::update_treatment,
            treatments::delete_treatment,
            // Orientations
            orientations::get_destinations,
            orientations::create_destination,
            orientations::get_orientations,
            orientations::create_orientation,
            orientations::update_orientation,
            orientations::delete_orientation,
            // Techniciens & Auth
            technicians::login,
            technicians::get_technicians,
            technicians::create_technician,
            technicians::update_technician,
            technicians::change_password,
            technicians::delete_technician,
            // Historique
            history::get_patient_full_history,
            // Statistiques
            stats::get_advanced_stats,
            // Sauvegarde & Restauration
            backup::get_database_path,
            backup::get_database_info,
            backup::create_backup,
            backup::export_backup,
            backup::export_db_dialog,
            backup::list_backups,
            backup::restore_backup,
            backup::import_and_restore_db_dialog,
            backup::delete_backup,
        ])
        .run(tauri::generate_context!())
        .expect("Erreur lors du lancement de l'application Tauri");
}
