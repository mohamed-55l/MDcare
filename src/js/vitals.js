// Module JavaScript Frontend — Signes Vitaux (Constantes & ECG)

import { showToast, openModal, closeModal } from './app.js';

let currentVitalsList = [];

export function initVitalsModule() {
  const addBtn = document.getElementById('btn-open-add-vitals');
  if (addBtn) {
    addBtn.addEventListener('click', () => openAddVitalsModal());
  }

  const searchInput = document.getElementById('vitals-search-input');
  if (searchInput) {
    let timer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => loadVitals(e.target.value), 250);
    });
  }

  loadVitals();
}

export async function loadVitals(search = '') {
  const tbody = document.getElementById('vitals-table-body');
  const countBadge = document.getElementById('vitals-count-badge');
  if (!tbody) return;

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      currentVitalsList = await window.__TAURI__.invoke('get_latest_vitals', { search: search || null });
    } else {
      currentVitalsList = getMockVitals();
    }

    if (countBadge) countBadge.textContent = `${currentVitalsList.length} Mesure(s)`;
    renderVitalsTable(currentVitalsList);
  } catch (err) {
    console.error('Erreur chargement signes vitaux:', err);
    tbody.innerHTML = `<tr><td colspan="10" class="text-center py-4 text-danger">Erreur: ${err}</td></tr>`;
  }
}

function renderVitalsTable(list) {
  const tbody = document.getElementById('vitals-table-body');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" class="text-center py-4 text-muted">Aucun signe vital enregistré.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(v => `
    <tr>
      <td>${formatDateTime(v.date_mesure)}</td>
      <td><span class="badge-dossier">Passage #${v.passage_id}</span></td>
      <td><strong>${formatTA(v.ta_systolique, v.ta_diastolique)}</strong></td>
      <td>${v.temperature ? `${v.temperature} °C` : '—'}</td>
      <td>${v.spo2 ? `<strong>${v.spo2}%</strong>` : '—'}</td>
      <td>${v.fc ? `${v.fc} bpm` : '—'}</td>
      <td>${v.fr ? `${v.fr} c/min` : '—'}</td>
      <td>${formatECGBadge(v.ecg)}</td>
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(v.technicien_nom || 'Admin')}</span></td>
      <td class="text-right">
        <button class="btn-icon btn-delete-vital" title="Supprimer" data-id="${v.id}">🗑️</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-delete-vital').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteVitals(parseInt(btn.getAttribute('data-id'), 10)));
  });
}

// Formulaire de saisie des constantes
export async function openAddVitalsModal(preselectedPassageId = null) {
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
    showToast("Veuillez créer un passage/admission avant de saisir les signes vitaux !", "warning");
    return;
  }

  const passageOptions = passages.map(p => `
    <option value="${p.id}" ${preselectedPassageId === p.id ? 'selected' : ''}>
      Passage #${p.id} — [${p.patient_numero_dossier}] ${p.patient_nom.toUpperCase()} ${p.patient_prenom}
    </option>
  `).join('');

  const html = `
    <form id="form-vitals" class="form-grid">
      <div class="form-group form-full">
        <label>Passage Concerné <span class="required">*</span></label>
        <select id="vitals-passage-id" required>
          ${passageOptions}
        </select>
      </div>

      <div class="form-group">
        <label>🩸 TA Systolique (mmHg)</label>
        <input type="number" id="vitals-ta-sys" placeholder="Ex: 120" min="50" max="260">
      </div>

      <div class="form-group">
        <label>🩸 TA Diastolique (mmHg)</label>
        <input type="number" id="vitals-ta-dia" placeholder="Ex: 80" min="30" max="150">
      </div>

      <div class="form-group">
        <label>🌡️ Température (°C)</label>
        <input type="number" step="0.1" id="vitals-temp" placeholder="Ex: 37.2" min="30" max="45">
      </div>

      <div class="form-group">
        <label>🫁 SpO₂ (%)</label>
        <input type="number" id="vitals-spo2" placeholder="Ex: 98" min="50" max="100">
      </div>

      <div class="form-group">
        <label>❤️ Fréquence Cardiaque (FC - bpm)</label>
        <input type="number" id="vitals-fc" placeholder="Ex: 75" min="30" max="220">
      </div>

      <div class="form-group">
        <label>💨 Fréquence Respiratoire (FR - c/min)</label>
        <input type="number" id="vitals-fr" placeholder="Ex: 16" min="5" max="60">
      </div>

      <div class="form-group form-full">
        <label>❤️🩹 Électrocardiogramme (ECG) <span class="required">*</span></label>
        <select id="vitals-ecg" required>
          <option value="NON_REALISE" selected>⚪ Non réalisé</option>
          <option value="NORMAL">🟢 Normal</option>
          <option value="ANORMAL">🔴 Anormal</option>
        </select>
      </div>

      <div class="form-group form-full">
        <label>Observations Générales des Constantes</label>
        <textarea id="vitals-observation" rows="2" placeholder="Remarques cliniques..."></textarea>
      </div>

      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Enregistrer les Constantes</button>
      </div>
    </form>
  `;

  openModal("Saisie des Signes Vitaux & Constantes", html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-vitals')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const passage_id = parseInt(document.getElementById('vitals-passage-id').value, 10);
    const ta_systolique = document.getElementById('vitals-ta-sys').value ? parseInt(document.getElementById('vitals-ta-sys').value, 10) : null;
    const ta_diastolique = document.getElementById('vitals-ta-dia').value ? parseInt(document.getElementById('vitals-ta-dia').value, 10) : null;
    const temperature = document.getElementById('vitals-temp').value ? parseFloat(document.getElementById('vitals-temp').value) : null;
    const spo2 = document.getElementById('vitals-spo2').value ? parseInt(document.getElementById('vitals-spo2').value, 10) : null;
    const fc = document.getElementById('vitals-fc').value ? parseInt(document.getElementById('vitals-fc').value, 10) : null;
    const fr = document.getElementById('vitals-fr').value ? parseInt(document.getElementById('vitals-fr').value, 10) : null;
    const ecg = document.getElementById('vitals-ecg').value;
    const observation = document.getElementById('vitals-observation').value || null;
    const technicien_id = 1;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_vitals', {
          passageId: passage_id, taSystolique: ta_systolique, taDiastolique: ta_diastolique,
          temperature, spo2, fc, fr, ecg, observation, technicienId: technicien_id
        });
      } else {
        currentVitalsList.unshift({
          id: Date.now(), passage_id, ta_systolique, ta_diastolique, temperature, spo2, fc, fr, ecg, observation, date_mesure: new Date().toISOString()
        });
      }

      closeModal();
      showToast("Signes vitaux enregistrés !", "success");
      loadVitals();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

function confirmDeleteVitals(id) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Voulez-vous vraiment supprimer cette prise de constantes ?</p>
      <div class="form-actions">
        <button class="btn btn-outline" id="cancel-delete">Annuler</button>
        <button class="btn btn-danger" id="confirm-delete">Oui, Supprimer</button>
      </div>
    </div>
  `;

  openModal("Suppression des constantes", html);
  document.getElementById('cancel-delete')?.addEventListener('click', closeModal);
  document.getElementById('confirm-delete')?.addEventListener('click', async () => {
    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('delete_vitals', { id });
      } else {
        currentVitalsList = currentVitalsList.filter(v => v.id !== id);
      }
      closeModal();
      showToast("Mesure supprimée.", "warning");
      loadVitals();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Helpers
function formatTA(sys, dia) {
  if (sys && dia) return `${sys} / ${dia} mmHg`;
  if (sys) return `${sys} mmHg`;
  return '—';
}

function formatECGBadge(ecg) {
  if (ecg === 'NORMAL') return '<span class="badge-priority normal">🟢 Normal</span>';
  if (ecg === 'ANORMAL') return '<span class="badge-priority high">🔴 Anormal</span>';
  return '<span class="badge-priority">⚪ Non réalisé</span>';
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

function getMockVitals() {
  return [
    { id: 1, passage_id: 1, ta_systolique: 120, ta_diastolique: 80, temperature: 37.2, spo2: 98, fc: 72, fr: 16, ecg: 'NORMAL', date_mesure: new Date().toISOString(), technicien_nom: 'Admin' }
  ];
}
