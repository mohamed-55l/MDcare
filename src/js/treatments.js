// Module JavaScript Frontend — Traitements Administrés

import { showToast, openModal, closeModal } from './app.js';

let currentTreatmentsList = [];

export function initTreatmentsModule() {
  const addBtn = document.getElementById('btn-open-add-treatment');
  if (addBtn) {
    addBtn.addEventListener('click', () => openAddTreatmentModal());
  }

  const searchInput = document.getElementById('treatment-search-input');
  if (searchInput) {
    let timer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => loadTreatments(e.target.value), 250);
    });
  }

  loadTreatments();
}

export async function loadTreatments(search = '') {
  const tbody = document.getElementById('treatments-table-body');
  const countBadge = document.getElementById('treatment-count-badge');
  if (!tbody) return;

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      currentTreatmentsList = await window.__TAURI__.invoke('get_latest_treatments', { search: search || null });
    } else {
      currentTreatmentsList = getMockTreatments();
    }

    if (countBadge) countBadge.textContent = `${currentTreatmentsList.length} Traitement(s)`;
    renderTreatmentsTable(currentTreatmentsList);
  } catch (err) {
    console.error('Erreur chargement traitements:', err);
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-danger">Erreur: ${err}</td></tr>`;
  }
}

function renderTreatmentsTable(list) {
  const tbody = document.getElementById('treatments-table-body');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">Aucun traitement enregistré.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(t => `
    <tr>
      <td>${formatDateTime(t.date_administration)}</td>
      <td><span class="badge-dossier">Passage #${t.passage_id}</span></td>
      <td><strong>💊 ${escapeHTML(t.nom_traitement)}</strong></td>
      <td><span class="badge-dose">${escapeHTML(t.dose)}</span></td>
      <td>${formatVoieBadge(t.voie_administration)}</td>
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(t.technicien_nom || 'Admin')}</span></td>
      <td>${t.observation ? escapeHTML(t.observation) : '<span class="text-muted">—</span>'}</td>
      <td class="text-right">
        <button class="btn-icon btn-edit-treatment" title="Modifier" data-id="${t.id}">✏️</button>
        <button class="btn-icon btn-delete-treatment" title="Supprimer" data-id="${t.id}">🗑️</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-edit-treatment').forEach(btn => {
    btn.addEventListener('click', () => openEditTreatmentModal(parseInt(btn.getAttribute('data-id'), 10)));
  });

  tbody.querySelectorAll('.btn-delete-treatment').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteTreatment(parseInt(btn.getAttribute('data-id'), 10)));
  });
}

// Formulaire Ajout Traitement
export async function openAddTreatmentModal(preselectedPassageId = null) {
  let passages = [];
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      passages = await window.__TAURI__.invoke('get_passages', { search: null, priority: null, dateFilter: null });
    } else {
      passages = [{ id: 1, patient_nom: 'BENALI', patient_prenom: 'Mohamed', patient_numero_dossier: 'PAT-2026-0001' }];
    }
  } catch (e) {
    console.error('Erreur chargement passages:', e);
  }

  if (passages.length === 0) {
    showToast("Veuillez créer un passage/admission avant d'administrer un traitement !", "warning");
    return;
  }

  const passageOptions = passages.map(p => `
    <option value="${p.id}" ${preselectedPassageId === p.id ? 'selected' : ''}>
      Passage #${p.id} — [${p.patient_numero_dossier}] ${p.patient_nom.toUpperCase()} ${p.patient_prenom}
    </option>
  `).join('');

  const html = `
    <form id="form-treatment" class="form-grid">
      <div class="form-group form-full">
        <label>Passage Concerné <span class="required">*</span></label>
        <select id="treatment-passage-id" required>
          ${passageOptions}
        </select>
      </div>

      <div class="form-group">
        <label>Nom du Traitement / Médicament <span class="required">*</span></label>
        <input type="text" id="treatment-name" required placeholder="Ex: Paracétamol / Ceftriaxone">
      </div>

      <div class="form-group">
        <label>Soins à administrer <span class="required">*</span></label>
        <textarea id="treatment-name" required rows="3" placeholder="Un soin par ligne : pansement, injection, perfusion..."></textarea>
      </div>

      <div class="form-group form-full">
        <label>Voie d'Administration</label>
        <select id="treatment-voie" required>
          <option value="Orale">👄 Orale (Per os)</option>
          <option value="IV">💉 IV (Intraveineuse)</option>
          <option value="IM">💉 IM (Intramusculaire)</option>
          <option value="SC">💉 SC (Sous-cutanée)</option>
          <option value="Autre">🩹 Autre</option>
        </select>
      </div>

      <div class="form-group form-full">
        <label>Observations / Instructions particulières</label>
        <textarea id="treatment-observation" rows="2" placeholder="Remarques de soin..."></textarea>
      </div>

      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Enregistrer le Traitement</button>
      </div>
    </form>
  `;

  openModal("Enregistrer un Traitement Administré", html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-treatment')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const passage_id = parseInt(document.getElementById('treatment-passage-id').value, 10);
    const soins = document.getElementById('treatment-name').value.split('\n').map(soin => soin.trim()).filter(Boolean);
    const voie_administration = document.getElementById('treatment-voie').value;
    const observation = document.getElementById('treatment-observation').value || null;
    const technicien_id = 1;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        for (const nom_traitement of soins) {
          await window.__TAURI__.invoke('create_treatment', {
            passageId: passage_id, nomTraitement: nom_traitement, dose: '', voieAdministration: voie_administration, observation, technicienId: technicien_id
          });
        }
      } else {
        currentTreatmentsList.unshift({
          id: Date.now(), passage_id, nom_traitement: soins.join(', '), dose: '', voie_administration, observation, date_administration: new Date().toISOString()
        });
      }

      closeModal();
      showToast("Traitement enregistré !", "success");
      loadTreatments();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Modification Traitement
async function openEditTreatmentModal(id) {
  const treatment = currentTreatmentsList.find(t => t.id === id);
  if (!treatment) return;

  const html = `
    <form id="form-edit-treatment" class="form-grid">
      <div class="form-group form-full">
        <label>Passage ID</label>
        <input type="text" value="Passage #${treatment.passage_id}" disabled class="disabled-input">
      </div>

      <div class="form-group">
        <label>Nom du Traitement <span class="required">*</span></label>
        <input type="text" id="edit-treatment-name" value="${escapeHTML(treatment.nom_traitement)}" required>
      </div>

      <div class="form-group">
        <label>Dose <span class="required">*</span></label>
        <input type="text" id="edit-treatment-dose" value="${escapeHTML(treatment.dose)}" required>
      </div>

      <div class="form-group form-full">
        <label>Voie d'Administration <span class="required">*</span></label>
        <select id="edit-treatment-voie" required>
          <option value="Orale" ${treatment.voie_administration === 'Orale' ? 'selected' : ''}>👄 Orale (Per os)</option>
          <option value="IV" ${treatment.voie_administration === 'IV' ? 'selected' : ''}>💉 IV (Intraveineuse)</option>
          <option value="IM" ${treatment.voie_administration === 'IM' ? 'selected' : ''}>💉 IM (Intramusculaire)</option>
          <option value="SC" ${treatment.voie_administration === 'SC' ? 'selected' : ''}>💉 SC (Sous-cutanée)</option>
          <option value="Autre" ${treatment.voie_administration === 'Autre' ? 'selected' : ''}>🩹 Autre</option>
        </select>
      </div>

      <div class="form-group form-full">
        <label>Observations</label>
        <textarea id="edit-treatment-observation" rows="2">${treatment.observation ? escapeHTML(treatment.observation) : ''}</textarea>
      </div>

      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Mettre à jour</button>
      </div>
    </form>
  `;

  openModal(`Modifier le Traitement #${treatment.id}`, html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-edit-treatment')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom_traitement = document.getElementById('edit-treatment-name').value;
    const dose = document.getElementById('edit-treatment-dose').value;
    const voie_administration = document.getElementById('edit-treatment-voie').value;
    const observation = document.getElementById('edit-treatment-observation').value || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_treatment', {
          id, nomTraitement: nom_traitement, dose, voieAdministration: voie_administration, observation
        });
      } else {
        treatment.nom_traitement = nom_traitement;
        treatment.dose = dose;
        treatment.voie_administration = voie_administration;
        treatment.observation = observation;
      }

      closeModal();
      showToast("Traitement mis à jour.", "success");
      loadTreatments();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

function confirmDeleteTreatment(id) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Voulez-vous vraiment supprimer ce traitement ?</p>
      <div class="form-actions">
        <button class="btn btn-outline" id="cancel-delete">Annuler</button>
        <button class="btn btn-danger" id="confirm-delete">Oui, Supprimer</button>
      </div>
    </div>
  `;

  openModal("Suppression de traitement", html);
  document.getElementById('cancel-delete')?.addEventListener('click', closeModal);
  document.getElementById('confirm-delete')?.addEventListener('click', async () => {
    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('delete_treatment', { id });
      } else {
        currentTreatmentsList = currentTreatmentsList.filter(t => t.id !== id);
      }
      closeModal();
      showToast("Traitement supprimé.", "warning");
      loadTreatments();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Helpers
function formatVoieBadge(voie) {
  if (voie === 'Orale') return '<span class="badge-voie orale">👄 Orale</span>';
  if (voie === 'IV') return '<span class="badge-voie iv">💉 IV</span>';
  if (voie === 'IM') return '<span class="badge-voie im">💉 IM</span>';
  if (voie === 'SC') return '<span class="badge-voie sc">💉 SC</span>';
  return '<span class="badge-voie">🩹 Autre</span>';
}

function formatDateTime(str) {
  if (!str) return '—';
  const d = new Date(str);
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
}

function getMockTreatments() {
  return [
    { id: 1, passage_id: 1, nom_traitement: 'Paracétamol', dose: '1g', voie_administration: 'IV', date_administration: new Date().toISOString(), technicien_nom: 'Admin', observation: 'Perfusion lente' }
  ];
}
