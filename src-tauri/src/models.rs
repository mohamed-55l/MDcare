// Structures de Données Rust (Modèles) pour l'application hospitalière

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Technicien {
    pub id: Option<i64>,
    pub nom: String,
    pub prenom: String,
    pub matricule: String,
    pub service: String,
    pub nom_utilisateur: String,
    pub mot_de_passe_hash: Option<String>,
    pub role: String, // "admin" ou "technicien"
    pub date_creation: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Medecin {
    pub id: Option<i64>,
    pub nom: String,
    pub prenom: String,
    pub specialite: String,
    pub date_creation: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Patient {
    pub id: Option<i64>,
    pub numero_dossier: String,
    pub nom: String,
    pub prenom: String,
    pub date_naissance: String,
    pub age: Option<i32>,
    pub sexe: String, // "M", "F", "Autre"
    pub origine: String,
    pub telephone: Option<String>,
    pub cin: Option<String>,
    pub date_creation: Option<String>,
    pub date_entree: Option<String>,
    pub motif_entree: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Passage {
    pub id: Option<i64>,
    pub patient_id: i64,
    pub patient_nom: Option<String>,
    pub patient_prenom: Option<String>,
    pub patient_numero_dossier: Option<String>,
    pub date_arrivee: String,
    pub origine: String,
    pub motif_consultation: String,
    pub niveau_priorite: String, // "HAUTE", "MOYENNE", "NORMALE"
    pub observation: Option<String>,
    pub technicien_id: i64,
    pub technicien_nom: Option<String>,
    pub medecin_nom: Option<String>,
    pub medecin_id: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SignesVitaux {
    pub id: Option<i64>,
    pub passage_id: i64,
    pub ta_systolique: Option<i32>,
    pub ta_diastolique: Option<i32>,
    pub temperature: Option<f64>,
    pub spo2: Option<i32>,
    pub fc: Option<i32>,
    pub fr: Option<i32>,
    pub ecg: String, // "NORMAL", "ANORMAL", "NON_REALISE"
    pub observation: Option<String>,
    pub examens_complementaires: Option<String>,
    pub gad: Option<String>,
    pub date_mesure: String,
    pub technicien_id: i64,
    pub technicien_nom: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Traitement {
    pub id: Option<i64>,
    pub passage_id: i64,
    pub nom_traitement: String,
    pub dose: String,
    pub voie_administration: String, // "Orale", "IV", "IM", "SC", "Autre"
    pub date_administration: String,
    pub technicien_id: i64,
    pub technicien_nom: Option<String>,
    pub observation: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Destination {
    pub id: Option<i64>,
    pub nom: String,
    pub description: Option<String>,
    pub actif: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Orientation {
    pub id: Option<i64>,
    pub passage_id: i64,
    pub destination_id: i64,
    pub destination_nom: Option<String>,
    pub date_orientation: String,
    pub observation: Option<String>,
    pub technicien_id: i64,
    pub technicien_nom: Option<String>,
}
