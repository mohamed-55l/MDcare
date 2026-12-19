// Module JavaScript Frontend — Passages / Admissions (CRUD, Priorités, Dashboard Sync)

import { showToast, openModal, closeModal } from './app.js';

let currentPassagesList = [];

export function initPassagesModule() {
  const addBtn = document.getElementById('btn-open-add-passage');
  if (addBtn) {
    addBtn.addEventListener('click', () => openAddPassageModal());
  }

  const searchInput = document.getElementById('passage-search-input');
  const prioSelect = document.getElementById('passage-priority-filter');
  const dateInput = document.getElementById('passage-date-filter');

  let timer;
  const triggerLoad = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      loadPassages(searchInput?.value, prioSelect?.value, dateInput?.value);
    }, 200);
  };

  searchInput?.addEventListener('input', triggerLoad);
  prioSelect?.addEventListener('change', triggerLoad);
  dateInput?.addEventListener('change', triggerLoad);

  // Bouton rafraîchir sur le Dashboard
  document.getElementById('dash-refresh-btn')?.addEventListener('click', () => {
    refreshDashboard();
  });

  loadPassages();
  refreshDashboard();
}

export async function loadPassages(search = '', priority = 'TOUS', dateFilter = '') {
  const tbody = document.getElementById('passages-table-body');
  const countBadge = document.getElementById('passage-count-badge');
  if (!tbody) return;

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      currentPassagesList = await window.__TAURI__.invoke('get_passages', {
        search: search || null,
        priority: priority === 'TOUS' ? null : priority,
        dateFilter: dateFilter || null,
      });
    } else {
      currentPassagesList = getMockPassages().filter(p =>
        (!search || p.patient_nom.toLowerCase().includes(search.toLowerCase()) || p.patient_numero_dossier.toLowerCase().includes(search.toLowerCase())) &&
        (priority === 'TOUS' || p.niveau_priorite === priority)
      );
    }

    if (countBadge) countBadge.textContent = `${currentPassagesList.length} Passage(s)`;
    renderPassagesTable(currentPassagesList);
  } catch (err) {
    console.error('Erreur chargement passages:', err);
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-danger">Erreur: ${err}</td></tr>`;
  }
}

function renderPassagesTable(passages) {
  const tbody = document.getElementById('passages-table-body');
  if (!tbody) return;

  if (passages.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">Aucun passage trouvé.</td></tr>`;
    return;
  }

  tbody.innerHTML = passages.map(p => `
    <tr>
      <td>${formatDateTime(p.date_arrivee)}</td>
      <td><span class="badge-dossier">${p.patient_numero_dossier || '—'}</span></td>
      <td><strong>${(p.patient_nom || '').toUpperCase()}</strong> ${p.patient_prenom || ''}</td>
      <td>${formatPriorityBadge(p.niveau_priorite)}</td>
      <td>${escapeHTML(p.motif_consultation)}</td>
      <td>${escapeHTML(p.origine)}</td>
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(p.technicien_nom || 'Admin')}</span></td>
      <td class="text-right actions-cell">
        <button class="btn-icon btn-edit-passage" title="Modifier" data-id="${p.id}">✏️</button>
        <button class="btn-icon btn-delete-passage" title="Supprimer" data-id="${p.id}">🗑️</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-edit-passage').forEach(btn => {
    btn.addEventListener('click', () => openEditPassageModal(parseInt(btn.getAttribute('data-id'), 10)));
  });

  tbody.querySelectorAll('.btn-delete-passage').forEach(btn => {
    btn.addEventListener('click', () => confirmDeletePassage(parseInt(btn.getAttribute('data-id'), 10)));
  });
}

// Formulaire Nouvel Admission / Passage
export async function openAddPassageModal(preselectedPatientId = null) {
  let patients = [];
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      patients = await window.__TAURI__.invoke('get_patients', { search: null });
    } else {
      patients = [{ id: 1, numero_dossier: 'PAT-2026-0001', nom: 'BENALI', prenom: 'Mohamed', origine: 'Alger' }];
    }
  } catch (e) {
    console.error('Erreur chargement patients pour passage:', e);
  }

  if (patients.length === 0) {
    showToast("Veuillez d'abord enregistrer au moins un patient !", "warning");
    return;
  }

  const patientOptions = patients.map(p => `
    <option value="${p.id}" ${preselectedPatientId === p.id ? 'selected' : ''} data-origine="${escapeHTML(p.origine)}">
      [${p.numero_dossier}] ${p.nom.toUpperCase()} ${p.prenom} (${p.origine})
    </option>
  `).join('');

  const html = `
    <form id="form-passage" class="form-grid">
      <div class="form-group form-full">
        <label>Patient Concerné <span class="required">*</span></label>
        <select id="passage-patient-id" required>
          <option value="">-- Sélectionner un patient --</option>
          ${patientOptions}
        </select>
      </div>

      <div class="form-group">
        <label>Origine / Provenance <span class="required">*</span></label>
        <input type="text" id="passage-origine" required placeholder="Ex: Urgences / Domicile / Ambulance">
      </div>

      <div class="form-group">
        <label>Niveau de Priorité <span class="required">*</span></label>
        <select id="passage-priorite" required>
          <option value="HAUTE">🔴 HAUTE PRIORITÉ (Urgence)</option>
          <option value="MOYENNE" selected>🟠 PRIORITÉ MOYENNE</option>
          <option value="NORMALE">🟢 PRIORITÉ NORMALE</option>
        </select>
      </div>

      <div class="form-group form-full">
        <label>Motif de Consultation <span class="required">*</span></label>
        <textarea id="passage-motif" rows="3" required placeholder="Description précise du motif de la visite..."></textarea>
      </div>

      <div class="form-group form-full">
        <label>Observations / Notes complémentaires</label>
        <textarea id="passage-observation" rows="2" placeholder="Remarques éventuelles..."></textarea>
      </div>

      <div class="form-group form-full">
        <label>Nom du médecin</label>
        <input type="text" id="passage-medecin" placeholder="Médecin responsable">
      </div>

      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Enregistrer le Passage</button>
      </div>
    </form>
  `;

  openModal("Enregistrer une Nouvelle Admission / Passage", html);

  const patientSelect = document.getElementById('passage-patient-id');
  const origineInput = document.getElementById('passage-origine');

  // Auto-remplissage de l'origine lors du choix du patient
  patientSelect?.addEventListener('change', () => {
    const selectedOption = patientSelect.options[patientSelect.selectedIndex];
    const orig = selectedOption.getAttribute('data-origine');
    if (orig && origineInput) {
      origineInput.value = orig;
    }
  });

  if (patientSelect && patientSelect.value) {
    patientSelect.dispatchEvent(new Event('change'));
  }

  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-passage')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const patient_id = parseInt(patientSelect.value, 10);
    const origine = origineInput.value;
    const niveau_priorite = document.getElementById('passage-priorite').value;
    const motif_consultation = document.getElementById('passage-motif').value;
    const observation = document.getElementById('passage-observation').value || null;
    const medecin_nom = document.getElementById('passage-medecin').value.trim() || null;
    const technicien_id = 1; // Technicien courant (ID 1 Admin par défaut)

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_passage', {
          patientId: patient_id, origine, motifConsultation: motif_consultation, niveauPriorite: niveau_priorite, observation, technicienId: technicien_id, medecinNom: medecin_nom
        });
      } else {
        currentPassagesList.unshift({
          id: Date.now(), patient_id, patient_nom: 'BENALI', patient_prenom: 'Mohamed', patient_numero_dossier: 'PAT-2026-0001',
          date_arrivee: new Date().toISOString(), origine, motif_consultation, niveau_priorite, technicien_nom: 'Admin'
        });
      }

      closeModal();
      showToast("Passage enregistré avec succès !", "success");
      loadPassages();
      refreshDashboard();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Formulaire Modification Passage
async function openEditPassageModal(id) {
  const passage = currentPassagesList.find(p => p.id === id);
  if (!passage) return;

  const html = `
    <form id="form-edit-passage" class="form-grid">
      <div class="form-group form-full">
        <label>Patient</label>
        <input type="text" value="[${passage.patient_numero_dossier}] ${passage.patient_nom} ${passage.patient_prenom}" disabled class="disabled-input">
      </div>

      <div class="form-group">
        <label>Origine / Provenance <span class="required">*</span></label>
        <input type="text" id="edit-passage-origine" value="${escapeHTML(passage.origine)}" required>
      </div>

      <div class="form-group">
        <label>Niveau de Priorité <span class="required">*</span></label>
        <select id="edit-passage-priorite" required>
          <option value="HAUTE" ${passage.niveau_priorite === 'HAUTE' ? 'selected' : ''}>🔴 HAUTE PRIORITÉ (Urgence)</option>
          <option value="MOYENNE" ${passage.niveau_priorite === 'MOYENNE' ? 'selected' : ''}>🟠 PRIORITÉ MOYENNE</option>
          <option value="NORMALE" ${passage.niveau_priorite === 'NORMALE' ? 'selected' : ''}>🟢 PRIORITÉ NORMALE</option>
        </select>
      </div>

      <div class="form-group form-full">
        <label>Motif de Consultation <span class="required">*</span></label>
        <textarea id="edit-passage-motif" rows="3" required>${escapeHTML(passage.motif_consultation)}</textarea>
      </div>

      <div class="form-group form-full">
        <label>Observations</label>
        <textarea id="edit-passage-observation" rows="2">${passage.observation ? escapeHTML(passage.observation) : ''}</textarea>
      </div>

      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Mettre à jour</button>
      </div>
    </form>
  `;

  openModal(`Modifier le Passage #${passage.id}`, html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-edit-passage')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const origine = document.getElementById('edit-passage-origine').value;
    const niveau_priorite = document.getElementById('edit-passage-priorite').value;
    const motif_consultation = document.getElementById('edit-passage-motif').value;
    const observation = document.getElementById('edit-passage-observation').value || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_passage', {
          id, origine, motifConsultation: motif_consultation, niveauPriorite: niveau_priorite, observation
        });
      } else {
        passage.origine = origine;
        passage.niveau_priorite = niveau_priorite;
        passage.motif_consultation = motif_consultation;
        passage.observation = observation;
      }

      closeModal();
      showToast("Passage mis à jour.", "success");
      loadPassages();
      refreshDashboard();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Suppression Passage
function confirmDeletePassage(id) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Voulez-vous vraiment supprimer ce passage ?</p>
      <div class="form-actions">
        <button class="btn btn-outline" id="cancel-delete">Annuler</button>
        <button class="btn btn-danger" id="confirm-delete">Oui, Supprimer</button>
      </div>
    </div>
  `;

  openModal("Supprimer le passage", html);
  document.getElementById('cancel-delete')?.addEventListener('click', closeModal);
  document.getElementById('confirm-delete')?.addEventListener('click', async () => {
    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('delete_passage', { id });
      } else {
        currentPassagesList = currentPassagesList.filter(p => p.id !== id);
      }
      closeModal();
      showToast("Passage supprimé.", "warning");
      loadPassages();
      refreshDashboard();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// 7. Rafraîchissement dynamique du Dashboard
export async function refreshDashboard() {
  try {
    let stats = {
      today_patients: 0, today_passages: 0, priority_high: 0, priority_medium: 0, priority_normal: 0, pending_orientation: 0
    };

    if (window.__TAURI__ && window.__TAURI__.invoke) {
      stats = await window.__TAURI__.invoke('get_dashboard_stats');
    }

    // Mise à jour des cartes KPI
    document.getElementById('dash-stat-patients-today').textContent = stats.today_patients;
    document.getElementById('dash-stat-passages-today').textContent = stats.today_passages;
    document.getElementById('dash-stat-priority-high').textContent = stats.priority_high;
    document.getElementById('dash-stat-pending-orientation').textContent = stats.pending_orientation;

    // Mise à jour des barres de priorité
    const totalPrio = (stats.priority_high + stats.priority_medium + stats.priority_normal) || 1;
    const pctHigh = Math.round((stats.priority_high / totalPrio) * 100);
    const pctMed = Math.round((stats.priority_medium / totalPrio) * 100);
    const pctNorm = Math.round((stats.priority_normal / totalPrio) * 100);

    document.getElementById('bar-high').style.width = `${pctHigh}%`;
    document.getElementById('count-high').textContent = `${stats.priority_high} (${pctHigh}%)`;

    document.getElementById('bar-medium').style.width = `${pctMed}%`;
    document.getElementById('count-medium').textContent = `${stats.priority_medium} (${pctMed}%)`;

    document.getElementById('bar-normal').style.width = `${pctNorm}%`;
    document.getElementById('count-normal').textContent = `${stats.priority_normal} (${pctNorm}%)`;

    // Mise à jour de la table des derniers passages du Dashboard
    const dashTbody = document.getElementById('dash-passages-tbody');
    if (dashTbody && currentPassagesList.length > 0) {
      dashTbody.innerHTML = currentPassagesList.slice(0, 5).map(p => `
        <tr>
          <td>${formatTime(p.date_arrivee)}</td>
          <td><span class="badge-dossier">${p.patient_numero_dossier || '—'}</span></td>
          <td><strong>${(p.patient_nom || '').toUpperCase()}</strong> ${p.patient_prenom || ''}</td>
          <td>${formatPriorityBadge(p.niveau_priorite)}</td>
          <td>${escapeHTML(p.motif_consultation)}</td>
          <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(p.technicien_nom || 'Admin')}</span></td>
        </tr>
      `).join('');
    }
  } catch (e) {
    console.error('Erreur refresh dashboard:', e);
  }
}

// Helpers
function formatPriorityBadge(prio) {
  if (prio === 'HAUTE') return '<span class="badge-priority high">🔴 Haute</span>';
  if (prio === 'MOYENNE') return '<span class="badge-priority medium">🟠 Moyenne</span>';
  return '<span class="badge-priority normal">🟢 Normale</span>';
}

function formatDateTime(str) {
  if (!str) return '—';
  const d = new Date(str);
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function formatTime(str) {
  if (!str) return '—';
  const d = new Date(str);
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
}

function getMockPassages() {
  return [
    { id: 1, patient_id: 1, patient_nom: 'BENALI', patient_prenom: 'Mohamed', patient_numero_dossier: 'PAT-2026-0001', date_arrivee: new Date().toISOString(), origine: 'Urgences', motif_consultation: 'Douleurs thoraciques aiguës', niveau_priorite: 'HAUTE', technicien_nom: 'Admin' }
  ];
}
