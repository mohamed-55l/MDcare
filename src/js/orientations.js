// Module JavaScript Frontend — Orientations & Destinations Hospitalières

import { showToast, openModal, closeModal } from './app.js';
import { refreshDashboard } from './passages.js';

let currentOrientationsList = [];

export function initOrientationsModule() {
  const addBtn = document.getElementById('btn-open-add-orientation');
  if (addBtn) {
    addBtn.addEventListener('click', () => openAddOrientationModal());
  }

  const manageBtn = document.getElementById('btn-open-manage-destinations');
  if (manageBtn) {
    manageBtn.addEventListener('click', () => openManageDestinationsModal());
  }

  const searchInput = document.getElementById('orientation-search-input');
  if (searchInput) {
    let timer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => loadOrientations(e.target.value), 250);
    });
  }

  loadOrientations();
}

export async function loadOrientations(search = '') {
  const tbody = document.getElementById('orientations-table-body');
  const countBadge = document.getElementById('orientation-count-badge');
  if (!tbody) return;

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      currentOrientationsList = await window.__TAURI__.invoke('get_orientations', { search: search || null });
    } else {
      currentOrientationsList = getMockOrientations();
    }

    if (countBadge) countBadge.textContent = `${currentOrientationsList.length} Orientation(s)`;
    renderOrientationsTable(currentOrientationsList);
  } catch (err) {
    console.error('Erreur chargement orientations:', err);
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-danger">Erreur: ${err}</td></tr>`;
  }
}

function renderOrientationsTable(list) {
  const tbody = document.getElementById('orientations-table-body');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">Aucune orientation enregistrée.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(o => `
    <tr>
      <td>${formatDateTime(o.date_orientation)}</td>
      <td><span class="badge-dossier">Passage #${o.passage_id}</span></td>
      <td><span class="badge-dest">${escapeHTML(o.destination_nom || 'Inconnu')}</span></td>
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(o.technicien_nom || 'Admin')}</span></td>
      <td>${o.observation ? escapeHTML(o.observation) : '<span class="text-muted">—</span>'}</td>
      <td class="text-right">
        <button class="btn-icon btn-edit-orientation" title="Modifier" data-id="${o.id}">✏️</button>
        <button class="btn-icon btn-delete-orientation" title="Supprimer" data-id="${o.id}">🗑️</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-edit-orientation').forEach(btn => {
    btn.addEventListener('click', () => openEditOrientationModal(parseInt(btn.getAttribute('data-id'), 10)));
  });

  tbody.querySelectorAll('.btn-delete-orientation').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteOrientation(parseInt(btn.getAttribute('data-id'), 10)));
  });
}

// Formulaire Orienter un Patient
export async function openAddOrientationModal(preselectedPassageId = null) {
  let passages = [];
  let destinations = [];

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      passages = await window.__TAURI__.invoke('get_passages', { search: null, priority: null, dateFilter: null });
      destinations = await window.__TAURI__.invoke('get_destinations');
    } else {
      passages = [{ id: 1, patient_nom: 'BENALI', patient_prenom: 'Mohamed', patient_numero_dossier: 'PAT-2026-0001' }];
      destinations = [
        { id: 1, nom: 'Urgences' }, { id: 2, nom: 'Cardiologie' }, { id: 3, nom: 'Réanimation' },
        { id: 4, nom: 'Pédiatrie' }, { id: 5, nom: 'Bloc opératoire' }, { id: 6, nom: 'Hospitalisation' },
        { id: 7, nom: 'Retour à domicile' }, { id: 8, nom: 'Transfert' }
      ];
    }
  } catch (e) {
    console.error('Erreur chargement données:', e);
  }

  if (passages.length === 0) {
    showToast("Veuillez créer un passage avant d'orienter le patient !", "warning");
    return;
  }

  const passageOptions = passages.map(p => `
    <option value="${p.id}" ${preselectedPassageId === p.id ? 'selected' : ''}>
      Passage #${p.id} — [${p.patient_numero_dossier}] ${p.patient_nom.toUpperCase()} ${p.patient_prenom}
    </option>
  `).join('');

  const destOptions = destinations.map(d => `
    <option value="${d.id}">${escapeHTML(d.nom)}</option>
  `).join('');

  const html = `
    <form id="form-orientation" class="form-grid">
      <div class="form-group form-full">
        <label>Passage / Patient <span class="required">*</span></label>
        <select id="orientation-passage-id" required>
          ${passageOptions}
        </select>
      </div>

      <div class="form-group form-full">
        <label>Destination Hospitalière <span class="required">*</span></label>
        <select id="orientation-dest-id" required>
          ${destOptions}
        </select>
      </div>

      <div class="form-group form-full">
        <label>Observations d'Orientation / Motif de sortie</label>
        <textarea id="orientation-observation" rows="3" placeholder="Raison médicale du transfert ou de l'orientation..."></textarea>
      </div>

      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Valider l'Orientation</button>
      </div>
    </form>
  `;

  openModal("Orientation d'un Patient", html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-orientation')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const passage_id = parseInt(document.getElementById('orientation-passage-id').value, 10);
    const destination_id = parseInt(document.getElementById('orientation-dest-id').value, 10);
    const observation = document.getElementById('orientation-observation').value || null;
    const technicien_id = 1;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_orientation', {
          passageId: passage_id, destinationId: destination_id, observation, technicienId: technicien_id
        });
      } else {
        currentOrientationsList.unshift({
          id: Date.now(), passage_id, destination_id, destination_nom: 'Urgences', observation, date_orientation: new Date().toISOString()
        });
      }

      closeModal();
      showToast("Orientation effectuée avec succès !", "success");
      loadOrientations();
      refreshDashboard();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Formulaire Gestion des Destinations Configurable
export async function openManageDestinationsModal() {
  let destinations = [];
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      destinations = await window.__TAURI__.invoke('get_destinations');
    } else {
      destinations = [
        { id: 1, nom: 'Urgences', description: 'Service Urgences' },
        { id: 2, nom: 'Cardiologie', description: 'Soins Cardiologiques' }
      ];
    }
  } catch (e) {
    console.error(e);
  }

  const listHTML = destinations.map(d => `
    <li class="dest-item">
      <strong>🏥 ${escapeHTML(d.nom)}</strong> — <span class="text-muted">${d.description ? escapeHTML(d.description) : 'Aucune description'}</span>
    </li>
  `).join('');

  const html = `
    <div class="dest-manage-card">
      <h4>Destinations actuelles</h4>
      <ul class="dest-list mb-4">
        ${listHTML}
      </ul>

      <h4>Ajouter une Nouvelle Destination</h4>
      <form id="form-add-dest" class="form-grid">
        <div class="form-group">
          <label>Nom du Service <span class="required">*</span></label>
          <input type="text" id="new-dest-nom" required placeholder="Ex: Maternité / Oncologie">
        </div>
        <div class="form-group">
          <label>Description</label>
          <input type="text" id="new-dest-desc" placeholder="Ex: Unité de soins spécialisés">
        </div>
        <div class="form-actions form-full">
          <button type="button" class="btn btn-outline" id="modal-cancel-btn">Fermer</button>
          <button type="submit" class="btn btn-primary">Ajouter la Destination</button>
        </div>
      </form>
    </div>
  `;

  openModal("Gestion des Destinations Hospitalières", html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-add-dest')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom = document.getElementById('new-dest-nom').value;
    const description = document.getElementById('new-dest-desc').value || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_destination', { nom, description });
      }
      closeModal();
      showToast("Nouvelle destination ajoutée !", "success");
      openManageDestinationsModal();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Modification Orientation
async function openEditOrientationModal(id) {
  const orientation = currentOrientationsList.find(o => o.id === id);
  if (!orientation) return;

  let destinations = [];
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      destinations = await window.__TAURI__.invoke('get_destinations');
    }
  } catch (e) {
    console.error(e);
  }

  const destOptions = destinations.map(d => `
    <option value="${d.id}" ${d.id === orientation.destination_id ? 'selected' : ''}>${escapeHTML(d.nom)}</option>
  `).join('');

  const html = `
    <form id="form-edit-orientation" class="form-grid">
      <div class="form-group form-full">
        <label>Passage ID</label>
        <input type="text" value="Passage #${orientation.passage_id}" disabled class="disabled-input">
      </div>

      <div class="form-group form-full">
        <label>Nouvelle Destination <span class="required">*</span></label>
        <select id="edit-orientation-dest-id" required>
          ${destOptions}
        </select>
      </div>

      <div class="form-group form-full">
        <label>Observations</label>
        <textarea id="edit-orientation-observation" rows="3">${orientation.observation ? escapeHTML(orientation.observation) : ''}</textarea>
      </div>

      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Mettre à jour</button>
      </div>
    </form>
  `;

  openModal(`Modifier l'Orientation #${orientation.id}`, html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-edit-orientation')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const destination_id = parseInt(document.getElementById('edit-orientation-dest-id').value, 10);
    const observation = document.getElementById('edit-orientation-observation').value || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_orientation', {
          id, destinationId: destination_id, observation
        });
      } else {
        orientation.destination_id = destination_id;
        orientation.observation = observation;
      }

      closeModal();
      showToast("Orientation mise à jour.", "success");
      loadOrientations();
      refreshDashboard();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

function confirmDeleteOrientation(id) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Voulez-vous vraiment annuler/supprimer cette orientation ?</p>
      <div class="form-actions">
        <button class="btn btn-outline" id="cancel-delete">Annuler</button>
        <button class="btn btn-danger" id="confirm-delete">Oui, Supprimer</button>
      </div>
    </div>
  `;

  openModal("Suppression d'orientation", html);
  document.getElementById('cancel-delete')?.addEventListener('click', closeModal);
  document.getElementById('confirm-delete')?.addEventListener('click', async () => {
    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('delete_orientation', { id });
      } else {
        currentOrientationsList = currentOrientationsList.filter(o => o.id !== id);
      }
      closeModal();
      showToast("Orientation supprimée.", "warning");
      loadOrientations();
      refreshDashboard();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Helpers
function formatDateTime(str) {
  if (!str) return '—';
  const d = new Date(str);
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
}

function getMockOrientations() {
  return [
    { id: 1, passage_id: 1, destination_id: 1, destination_nom: 'Urgences', observation: 'Prise en charge immédiate', date_orientation: new Date().toISOString(), technicien_nom: 'Admin' }
  ];
}
