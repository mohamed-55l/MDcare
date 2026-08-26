// Module JavaScript Frontend — Patients (CRUD, Validation, Recherche, Historique Timeline)

import { showToast, openModal, closeModal } from './app.js';
import { openAddPassageModal } from './passages.js';

let currentPatientsList = [];

export function initPatientsModule() {
  const addBtn = document.getElementById('btn-open-add-patient');
  if (addBtn) {
    addBtn.addEventListener('click', openAddPatientModal);
  }

  const searchInput = document.getElementById('patient-search-input');
  if (searchInput) {
    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        loadPatients(e.target.value);
      }, 250);
    });
  }

  loadPatients();
}

export async function loadPatients(search = '') {
  const tbody = document.getElementById('patients-table-body');
  const countBadge = document.getElementById('patient-count-badge');
  if (!tbody) return;

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      currentPatientsList = await window.__TAURI__.invoke('get_patients', { search: search || null });
    } else {
      currentPatientsList = getMockPatients().filter(p => 
        !search || 
        p.nom.toLowerCase().includes(search.toLowerCase()) || 
        p.prenom.toLowerCase().includes(search.toLowerCase()) ||
        p.numero_dossier.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (countBadge) {
      countBadge.textContent = `${currentPatientsList.length} Patient(s)`;
    }

    renderPatientsTable(currentPatientsList);
  } catch (err) {
    console.error('Erreur chargement patients:', err);
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-danger">Erreur: ${err}</td></tr>`;
  }
}

function renderPatientsTable(patients) {
  const tbody = document.getElementById('patients-table-body');
  if (!tbody) return;

  if (patients.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">Aucun patient trouvé.</td></tr>`;
    return;
  }

  tbody.innerHTML = patients.map(p => `
    <tr>
      <td><span class="badge-dossier">${escapeHTML(p.numero_dossier)}</span></td>
      <td><strong>${escapeHTML(p.nom.toUpperCase())}</strong> ${escapeHTML(p.prenom)}</td>
      <td>${formatDate(p.date_naissance)}</td>
      <td><span class="badge-age">${p.age} an(s)</span></td>
      <td>${formatSexe(p.sexe)}</td>
      <td>${escapeHTML(p.origine)}</td>
      <td>${p.telephone ? escapeHTML(p.telephone) : '<span class="text-muted">—</span>'}</td>
      <td class="text-right actions-cell">
        <button class="btn-icon btn-history" title="Consulter l'historique médical" data-id="${p.id}">
          📜
        </button>
        <button class="btn-icon btn-new-visit" title="Créer un nouveau passage" data-id="${p.id}">
          📝
        </button>
        <button class="btn-icon btn-edit" title="Modifier" data-id="${p.id}">
          ✏️
        </button>
        <button class="btn-icon btn-delete" title="Supprimer" data-id="${p.id}" data-name="${escapeHTML(p.nom)} ${escapeHTML(p.prenom)}">
          🗑️
        </button>
      </td>
    </tr>
  `).join('');

  // Attacher les évènements d'action
  tbody.querySelectorAll('.btn-history').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = parseInt(btn.getAttribute('data-id'), 10);
      openPatientHistoryModal(id);
    });
  });

  tbody.querySelectorAll('.btn-new-visit').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = parseInt(btn.getAttribute('data-id'), 10);
      openAddPassageModal(id);
    });
  });

  tbody.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = parseInt(btn.getAttribute('data-id'), 10);
      openEditPatientModal(id);
    });
  });

  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = parseInt(btn.getAttribute('data-id'), 10);
      const name = btn.getAttribute('data-name');
      confirmDeletePatient(id, name);
    });
  });
}

// Modal Historique Chronologique Complet du Patient
export async function openPatientHistoryModal(patientId) {
  try {
    let data = null;
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      data = await window.__TAURI__.invoke('get_patient_full_history', { patientId });
    } else {
      data = getMockHistoryData(patientId);
    }

    const { patient, passages } = data;

    const passagesHTML = passages.length === 0 ? `
      <div class="empty-history text-center py-4 text-muted">
        <p>Aucun passage ni admission enregistré pour ce patient.</p>
      </div>
    ` : passages.map(item => {
      const p = item.passage;
      const vitals = item.vitals || [];
      const treatments = item.treatments || [];
      const ori = item.orientation;

      const vitalsHTML = vitals.length === 0 ? '<p class="text-muted text-xs">Aucune constante saisie.</p>' : vitals.map(v => `
        <div class="history-sub-card">
          <div class="history-sub-title">🩺 Signes vitaux (${formatDateTime(v.date_mesure)})</div>
          <div class="history-vitals-grid">
            <span>🩸 TA: <strong>${v.ta_systolique || '—'}/${v.ta_diastolique || '—'} mmHg</strong></span>
            <span>🌡️ Temp: <strong>${v.temperature ? `${v.temperature}°C` : '—'}</strong></span>
            <span>🫁 SpO₂: <strong>${v.spo2 ? `${v.spo2}%` : '—'}</strong></span>
            <span>❤️ FC: <strong>${v.fc ? `${v.fc} bpm` : '—'}</strong></span>
            <span>💨 FR: <strong>${v.fr ? `${v.fr} c/min` : '—'}</strong></span>
            <span>❤️🩹 ECG: <strong>${v.ecg}</strong></span>
          </div>
          ${v.observation ? `<p class="history-obs">Notes: ${escapeHTML(v.observation)}</p>` : ''}
        </div>
      `).join('');

      const treatmentsHTML = treatments.length === 0 ? '<p class="text-muted text-xs">Aucun traitement administré.</p>' : treatments.map(t => `
        <div class="history-sub-card">
          <div class="history-sub-title">💊 Traitement (${formatDateTime(t.date_administration)})</div>
          <p><strong>${escapeHTML(t.nom_traitement)}</strong> — Dose: ${escapeHTML(t.dose)} (${escapeHTML(t.voie_administration)})</p>
          ${t.observation ? `<p class="history-obs">Notes: ${escapeHTML(t.observation)}</p>` : ''}
        </div>
      `).join('');

      const orientationHTML = !ori ? '<p class="text-muted text-xs">Patient non encore orienté.</p>' : `
        <div class="history-sub-card border-purple-light">
          <div class="history-sub-title">🏥 Orientation (${formatDateTime(ori.date_orientation)})</div>
          <p>Destination: <span class="badge-dest">${escapeHTML(ori.destination_nom || '—')}</span></p>
          ${ori.observation ? `<p class="history-obs">Notes: ${escapeHTML(ori.observation)}</p>` : ''}
        </div>
      `;

      return `
        <div class="history-timeline-item">
          <div class="timeline-badge ${p.niveau_priorite.toLowerCase()}">
            ${p.niveau_priorite === 'HAUTE' ? '🔴' : p.niveau_priorite === 'MOYENNE' ? '🟠' : '🟢'}
          </div>
          <div class="timeline-content">
            <div class="timeline-header">
              <h3>Passage du ${formatDateTime(p.date_arrivee)}</h3>
              <span class="badge-priority ${p.niveau_priorite.toLowerCase()}">${p.niveau_priorite}</span>
            </div>
            <p class="motif-text"><strong>Motif:</strong> ${escapeHTML(p.motif_consultation)}</p>
            <p class="origin-text"><strong>Origine:</strong> ${escapeHTML(p.origine)} | <strong>Responsable:</strong> ${escapeHTML(p.technicien_nom || 'Admin')}</p>
            ${p.observation ? `<p class="history-obs">Observation: ${escapeHTML(p.observation)}</p>` : ''}

            <div class="history-section-blocks">
              ${vitalsHTML}
              ${treatmentsHTML}
              ${orientationHTML}
            </div>
          </div>
        </div>
      `;
    }).join('');

    const html = `
      <div class="patient-history-container">
        <!-- En-tête Administratif du Patient -->
        <div class="patient-info-banner mb-4">
          <div class="patient-info-main">
            <h2>[${escapeHTML(patient.numero_dossier)}] ${escapeHTML(patient.nom.toUpperCase())} ${escapeHTML(patient.prenom)}</h2>
            <div class="patient-tags">
              <span class="badge-age">${patient.age} an(s) (${formatDate(patient.date_naissance)})</span>
              <span class="badge-sex">${patient.sexe === 'M' ? '👨 Masculin' : patient.sexe === 'F' ? '👩 Féminin' : '👤 Autre'}</span>
              <span>📍 ${escapeHTML(patient.origine)}</span>
              <span>📞 ${patient.telephone ? escapeHTML(patient.telephone) : 'Non renseigné'}</span>
            </div>
          </div>
        </div>

        <!-- Chronologie des Passages -->
        <div class="history-timeline">
          ${passagesHTML}
        </div>

        <div class="form-actions mt-4">
          <button class="btn btn-outline" id="modal-cancel-btn">Fermer le Dossier</button>
        </div>
      </div>
    `;

    openModal(`Dossier & Historique — ${patient.nom.toUpperCase()} ${patient.prenom}`, html);
    document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  } catch (err) {
    showToast(`Erreur historique: ${err}`, "error");
  }
}

// Formulaire Ajout Patient
function openAddPatientModal() {
  const html = `
    <form id="form-patient" class="form-grid">
      <div class="form-group">
        <label>N° Dossier (Optionnel - Auto-généré si vide)</label>
        <input type="text" id="patient-num-dossier" placeholder="Ex: PAT-2026-0001">
      </div>
      <div class="form-group">
        <label>Nom <span class="required">*</span></label>
        <input type="text" id="patient-nom" required placeholder="Ex: BENALI">
      </div>
      <div class="form-group">
        <label>Prénom <span class="required">*</span></label>
        <input type="text" id="patient-prenom" required placeholder="Ex: Mohamed">
      </div>
      <div class="form-group">
        <label>Date de Naissance <span class="required">*</span></label>
        <input type="date" id="patient-dob" required>
        <small class="help-text" id="calculated-age-preview">Âge: —</small>
      </div>
      <div class="form-group">
        <label>Sexe <span class="required">*</span></label>
        <select id="patient-sexe" required>
          <option value="M">Masculin (M)</option>
          <option value="F">Féminin (F)</option>
          <option value="Autre">Autre</option>
        </select>
      </div>
      <div class="form-group">
        <label>Origine / Ville <span class="required">*</span></label>
        <input type="text" id="patient-origine" required placeholder="Ex: Alger / Oran">
      </div>
      <div class="form-group form-full">
        <label>Numéro de Téléphone</label>
        <input type="tel" id="patient-telephone" placeholder="Ex: 0550 12 34 56">
      </div>
      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Enregistrer le Patient</button>
      </div>
    </form>
  `;

  openModal("Enregistrer un Nouveau Patient", html);

  const dobInput = document.getElementById('patient-dob');
  const agePreview = document.getElementById('calculated-age-preview');
  if (dobInput) {
    dobInput.addEventListener('change', () => {
      if (dobInput.value) {
        const age = calculateAgeFrontend(dobInput.value);
        agePreview.textContent = `Âge calculé: ${age} an(s)`;
      }
    });
  }

  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-patient')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await savePatient();
  });
}

async function savePatient() {
  const nom = document.getElementById('patient-nom').value;
  const prenom = document.getElementById('patient-prenom').value;
  const date_naissance = document.getElementById('patient-dob').value;
  const sexe = document.getElementById('patient-sexe').value;
  const origine = document.getElementById('patient-origine').value;
  const telephone = document.getElementById('patient-telephone').value || null;
  const numero_dossier = document.getElementById('patient-num-dossier').value || null;

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      await window.__TAURI__.invoke('create_patient', {
        nom, prenom, date_naissance, sexe, origine, telephone, numero_dossier
      });
    } else {
      currentPatientsList.unshift({
        id: Date.now(),
        numero_dossier: numero_dossier || `PAT-2026-000${currentPatientsList.length + 1}`,
        nom, prenom, date_naissance, age: calculateAgeFrontend(date_naissance), sexe, origine, telephone
      });
    }

    closeModal();
    showToast(`Patient ${nom.toUpperCase()} ${prenom} enregistré avec succès !`, "success");
    loadPatients();
  } catch (err) {
    showToast(`Erreur: ${err}`, "error");
  }
}

// Formulaire Modification Patient
async function openEditPatientModal(id) {
  let patient = currentPatientsList.find(p => p.id === id);
  if (!patient && window.__TAURI__) {
    try {
      patient = await window.__TAURI__.invoke('get_patient_by_id', { id });
    } catch (e) {
      showToast(e, "error");
      return;
    }
  }

  if (!patient) return;

  const html = `
    <form id="form-edit-patient" class="form-grid">
      <div class="form-group">
        <label>N° Dossier (Non modifiable)</label>
        <input type="text" value="${escapeHTML(patient.numero_dossier)}" disabled class="disabled-input">
      </div>
      <div class="form-group">
        <label>Nom <span class="required">*</span></label>
        <input type="text" id="edit-patient-nom" value="${escapeHTML(patient.nom)}" required>
      </div>
      <div class="form-group">
        <label>Prénom <span class="required">*</span></label>
        <input type="text" id="edit-patient-prenom" value="${escapeHTML(patient.prenom)}" required>
      </div>
      <div class="form-group">
        <label>Date de Naissance <span class="required">*</span></label>
        <input type="date" id="edit-patient-dob" value="${patient.date_naissance}" required>
      </div>
      <div class="form-group">
        <label>Sexe <span class="required">*</span></label>
        <select id="edit-patient-sexe" required>
          <option value="M" ${patient.sexe === 'M' ? 'selected' : ''}>Masculin (M)</option>
          <option value="F" ${patient.sexe === 'F' ? 'selected' : ''}>Féminin (F)</option>
          <option value="Autre" ${patient.sexe === 'Autre' ? 'selected' : ''}>Autre</option>
        </select>
      </div>
      <div class="form-group">
        <label>Origine / Ville <span class="required">*</span></label>
        <input type="text" id="edit-patient-origine" value="${escapeHTML(patient.origine)}" required>
      </div>
      <div class="form-group form-full">
        <label>Numéro de Téléphone</label>
        <input type="tel" id="edit-patient-telephone" value="${patient.telephone ? escapeHTML(patient.telephone) : ''}">
      </div>
      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Mettre à jour</button>
      </div>
    </form>
  `;

  openModal(`Modifier le Patient ${patient.numero_dossier}`, html);

  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-edit-patient')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom = document.getElementById('edit-patient-nom').value;
    const prenom = document.getElementById('edit-patient-prenom').value;
    const date_naissance = document.getElementById('edit-patient-dob').value;
    const sexe = document.getElementById('edit-patient-sexe').value;
    const origine = document.getElementById('edit-patient-origine').value;
    const telephone = document.getElementById('edit-patient-telephone').value || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_patient', {
          id, nom, prenom, date_naissance, sexe, origine, telephone
        });
      } else {
        patient.nom = nom;
        patient.prenom = prenom;
        patient.date_naissance = date_naissance;
        patient.sexe = sexe;
        patient.origine = origine;
        patient.telephone = telephone;
      }
      closeModal();
      showToast("Fiche patient mise à jour.", "success");
      loadPatients();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Confirmation Suppression Patient
function confirmDeletePatient(id, name) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Êtes-vous sûr de vouloir supprimer définitivement le dossier du patient <strong>${escapeHTML(name)}</strong> ?</p>
      <p class="text-muted text-sm mb-4">⚠️ Cette action supprimera également tous ses passages et l'historique associé.</p>
      <div class="form-actions">
        <button class="btn btn-outline" id="cancel-delete">Annuler</button>
        <button class="btn btn-danger" id="confirm-delete">Oui, Supprimer</button>
      </div>
    </div>
  `;

  openModal("Confirmation de suppression", html);

  document.getElementById('cancel-delete')?.addEventListener('click', closeModal);
  document.getElementById('confirm-delete')?.addEventListener('click', async () => {
    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('delete_patient', { id });
      } else {
        currentPatientsList = currentPatientsList.filter(p => p.id !== id);
      }
      closeModal();
      showToast("Patient supprimé de la base de données.", "warning");
      loadPatients();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Helpers Utilitaires
function calculateAgeFrontend(dobStr) {
  const dob = new Date(dobStr);
  const diff = Date.now() - dob.getTime();
  const ageDate = new Date(diff);
  return Math.abs(ageDate.getUTCFullYear() - 1970);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

function formatDateTime(str) {
  if (!str) return '—';
  const d = new Date(str);
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatSexe(sexe) {
  if (sexe === 'M') return '<span class="badge-sex m">👨 M</span>';
  if (sexe === 'F') return '<span class="badge-sex f">👩 F</span>';
  return '<span class="badge-sex">👤 Autre</span>';
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}

function getMockPatients() {
  return [
    { id: 1, numero_dossier: 'PAT-2026-0001', nom: 'BENALI', prenom: 'Mohamed', date_naissance: '1985-04-12', age: 41, sexe: 'M', origine: 'Alger', telephone: '0550 12 34 56' },
    { id: 2, numero_dossier: 'PAT-2026-0002', nom: 'KHALDI', prenom: 'Amina', date_naissance: '1992-11-25', age: 33, sexe: 'F', origine: 'Oran', telephone: '0661 98 76 54' },
  ];
}

function getMockHistoryData(id) {
  return {
    patient: { id: 1, numero_dossier: 'PAT-2026-0001', nom: 'BENALI', prenom: 'Mohamed', date_naissance: '1985-04-12', age: 41, sexe: 'M', origine: 'Alger', telephone: '0550 12 34 56' },
    passages: [
      {
        passage: { id: 1, date_arrivee: new Date().toISOString(), origine: 'Urgences', motif_consultation: 'Douleurs thoraciques aiguës', niveau_priorite: 'HAUTE', technicien_nom: 'Admin' },
        vitals: [{ date_mesure: new Date().toISOString(), ta_systolique: 120, ta_diastolique: 80, temperature: 37.2, spo2: 98, fc: 72, fr: 16, ecg: 'NORMAL' }],
        treatments: [{ date_administration: new Date().toISOString(), nom_traitement: 'Paracétamol', dose: '1g', voie_administration: 'IV' }],
        orientation: { date_orientation: new Date().toISOString(), destination_nom: 'Cardiologie' }
      }
    ]
  };
}
