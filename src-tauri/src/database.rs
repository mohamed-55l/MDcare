// Module Gestionnaire SQLite - `hopital.db`

use rusqlite::{Connection, Result};
use sha2::{Digest, Sha256};
use std::fs;
use std::path::PathBuf;
use tauri::AppHandle;

/// Obtient le chemin absolu du fichier SQLite `hopital.db`
pub fn get_db_path(app_handle: &AppHandle) -> PathBuf {
    let mut path = app_handle
        .path_resolver()
        .app_data_dir()
        .unwrap_or_else(|| PathBuf::from("."));
    
    if !path.exists() {
        let _ = fs::create_dir_all(&path);
    }
    
    path.push("hopital.db");
    path
}

/// Ouvre une connexion à la base de données SQLite avec PRAGMAs optimisés
pub fn get_connection(db_path: &PathBuf) -> Result<Connection> {
    let conn = Connection::open(db_path)?;
    
    conn.execute_batch(
        "PRAGMA foreign_keys = ON;
         PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;"
    )?;
    
    Ok(conn)
}

/// Fonction de hachage de mot de passe sécurisé (SHA-256 + Sel)
pub fn hash_password(password: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(b"HOPITAL_SALT_2026_");
    hasher.update(password.as_bytes());
    hex::encode(hasher.finalize())
}

/// Initialise la base de données et crée le schéma complet
pub fn setup_database(app_handle: &AppHandle) -> Result<String, String> {
    let db_path = get_db_path(app_handle);
    println!("Initialisation des tables SQLite dans : {:?}", db_path);

    let conn = get_connection(&db_path).map_err(|e| format!("Erreur connexion SQLite: {}", e))?;

    create_tables(&conn).map_err(|e| format!("Erreur création tables: {}", e))?;
    // Migrations légères pour les bases déjà créées par une version précédente.
    let _ = conn.execute("ALTER TABLE patients ADD COLUMN age INTEGER", []);
    let _ = conn.execute("ALTER TABLE patients ADD COLUMN cin TEXT", []);
    let _ = conn.execute("ALTER TABLE passages ADD COLUMN medecin_nom TEXT", []);
    let _ = conn.execute("ALTER TABLE passages ADD COLUMN medecin_id INTEGER", []);
    let _ = conn.execute("ALTER TABLE signes_vitaux ADD COLUMN examens_complementaires TEXT", []);
    let _ = conn.execute("ALTER TABLE signes_vitaux ADD COLUMN gad TEXT", []);
    seed_default_data(&conn).map_err(|e| format!("Erreur données initiales: {}", e))?;

    Ok(format!("Base SQLite prête avec toutes les tables : {:?}", db_path.display()))
}

/// Création des tables et contraintes de clés étrangères
fn create_tables(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        -- Table Techniciens / Utilisateurs
        CREATE TABLE IF NOT EXISTS techniciens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL,
            prenom TEXT NOT NULL,
            matricule TEXT UNIQUE NOT NULL,
            service TEXT NOT NULL,
            nom_utilisateur TEXT UNIQUE NOT NULL,
            mot_de_passe_hash TEXT NOT NULL,
            role TEXT CHECK(role IN ('admin', 'technicien')) NOT NULL DEFAULT 'technicien',
            date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- Table Patients
        CREATE TABLE IF NOT EXISTS patients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            numero_dossier TEXT UNIQUE NOT NULL,
            nom TEXT NOT NULL,
            prenom TEXT NOT NULL,
            date_naissance DATE NOT NULL,
            age INTEGER NOT NULL DEFAULT 0,
            sexe TEXT CHECK(sexe IN ('M', 'F')) NOT NULL,
            origine TEXT NOT NULL,
            telephone TEXT,
            cin TEXT,
            date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- Table Passages / Admissions
        CREATE TABLE IF NOT EXISTS passages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER NOT NULL,
            date_arrivee DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            origine TEXT NOT NULL,
            motif_consultation TEXT NOT NULL,
            niveau_priorite TEXT CHECK(niveau_priorite IN ('HAUTE', 'MOYENNE', 'NORMALE')) NOT NULL,
            observation TEXT,
            technicien_id INTEGER NOT NULL,
            medecin_nom TEXT,
            medecin_id INTEGER,
            FOREIGN KEY(patient_id) REFERENCES patients(id) ON DELETE CASCADE,
            FOREIGN KEY(technicien_id) REFERENCES techniciens(id)
        );

        CREATE TABLE IF NOT EXISTS medecins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL,
            prenom TEXT NOT NULL,
            specialite TEXT NOT NULL,
            date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- Table Signes Vitaux
        CREATE TABLE IF NOT EXISTS signes_vitaux (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            passage_id INTEGER NOT NULL,
            ta_systolique INTEGER,
            ta_diastolique INTEGER,
            temperature REAL,
            spo2 INTEGER,
            fc INTEGER,
            fr INTEGER,
            ecg TEXT CHECK(ecg IN ('NORMAL', 'ANORMAL', 'NON_REALISE')) DEFAULT 'NON_REALISE',
            observation TEXT,
            examens_complementaires TEXT,
            gad TEXT,
            date_mesure DATETIME DEFAULT CURRENT_TIMESTAMP,
            technicien_id INTEGER NOT NULL,
            FOREIGN KEY(passage_id) REFERENCES passages(id) ON DELETE CASCADE,
            FOREIGN KEY(technicien_id) REFERENCES techniciens(id)
        );

        -- Table Traitements Administrés
        CREATE TABLE IF NOT EXISTS traitements_administres (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            passage_id INTEGER NOT NULL,
            nom_traitement TEXT NOT NULL,
            dose TEXT NOT NULL,
            voie_administration TEXT CHECK(voie_administration IN ('Orale', 'IV', 'IM', 'SC', 'Autre')) NOT NULL,
            date_administration DATETIME DEFAULT CURRENT_TIMESTAMP,
            technicien_id INTEGER NOT NULL,
            observation TEXT,
            FOREIGN KEY(passage_id) REFERENCES passages(id) ON DELETE CASCADE,
            FOREIGN KEY(technicien_id) REFERENCES techniciens(id)
        );

        -- Table Destinations
        CREATE TABLE IF NOT EXISTS destinations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT UNIQUE NOT NULL,
            description TEXT,
            actif INTEGER DEFAULT 1
        );

        -- Table Orientations
        CREATE TABLE IF NOT EXISTS orientations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            passage_id INTEGER UNIQUE NOT NULL,
            destination_id INTEGER NOT NULL,
            date_orientation DATETIME DEFAULT CURRENT_TIMESTAMP,
            observation TEXT,
            technicien_id INTEGER NOT NULL,
            FOREIGN KEY(passage_id) REFERENCES passages(id) ON DELETE CASCADE,
            FOREIGN KEY(destination_id) REFERENCES destinations(id),
            FOREIGN KEY(technicien_id) REFERENCES techniciens(id)
        );

        -- Index pour accélérer les recherches fréquentes
        CREATE INDEX IF NOT EXISTS idx_patients_dossier ON patients(numero_dossier);
        CREATE INDEX IF NOT EXISTS idx_patients_nom_prenom ON patients(nom, prenom);
        CREATE INDEX IF NOT EXISTS idx_passages_patient ON passages(patient_id);
        CREATE INDEX IF NOT EXISTS idx_passages_date ON passages(date_arrivee);
        "
    )?;
    Ok(())
}

/// Insertion des données initiales par défaut (Admin & Destinations)
fn seed_default_data(conn: &Connection) -> Result<()> {
    // 1. Administrateur par défaut
    let count_admin: i64 = conn.query_row(
        "SELECT COUNT(*) FROM techniciens WHERE nom_utilisateur = 'admin'",
        [],
        |row| row.get(0),
    )?;

    if count_admin == 0 {
        let hash = hash_password("admin123");
        conn.execute(
            "INSERT INTO techniciens (nom, prenom, matricule, service, nom_utilisateur, mot_de_passe_hash, role)
             VALUES ('DAOUDI', 'Mohamed', 'ADM001', 'Administration Hospitalière', 'admin', ?1, 'admin')",
            [&hash],
        )?;
        println!("Compte administrateur créé par défaut (admin / admin123).");
    }

    // 2. Destinations par défaut
    let destinations = [
        ("Urgences", "Service des Urgences Générales"),
        ("Cardiologie", "Unité de soins cardiologiques"),
        ("Réanimation", "Soins intensifs et réanimation"),
        ("Pédiatrie", "Consultation et hospitalisation pédiatrique"),
        ("Bloc opératoire", "Chirurgie et intervention"),
        ("Hospitalisation", "Hospitalisation générale"),
        ("Retour à domicile", "Patient autorisé à regagner son domicile"),
        ("Transfert", "Transfert vers un autre établissement de santé"),
    ];

    for (nom, desc) in destinations.iter() {
        conn.execute(
            "INSERT INTO destinations (nom, description, actif) VALUES (?1, ?2, 1)
             ON CONFLICT(nom) DO NOTHING",
            [nom, desc],
        )?;
    }

    Ok(())
}
