// Module JavaScript Frontend — Techniciens & Rôles Administrateur

import { showToast, openModal, closeModal } from './app.js';

let currentTechniciansList = [];

export function initTechniciansModule() {
  const addBtn = document.getElementById('btn-open-add-technician');
  if (addBtn) {
    addBtn.addEventListener('click', () => openAddTechnicianModal());
  }

  loadTechnicians();
}

export async function loadTechnicians() {
  const tbody = document.getElementById('technicians-table-body');
  if (!tbody) return;

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      currentTechniciansList = await window.__TAURI__.invoke('get_technicians');
    } else {
      currentTechniciansList = getMockTechnicians();
    }

    renderTechniciansTable(currentTechniciansList);
  } catch (err) {
    console.error('Erreur chargement techniciens:', err);
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-danger">Erreur: ${err}</td></tr>`;
  }
}

function renderTechniciansTable(list) {
  const tbody = document.getElementById('technicians-table-body');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">Aucun technicien trouvé.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(t => `
    <tr>
      <td><span class="badge-dossier">${escapeHTML(t.matricule)}</span></td>
      <td><strong>${escapeHTML(t.nom.toUpperCase())}</strong> ${escapeHTML(t.prenom)}</td>
      <td>${escapeHTML(t.service)}</td>
      <td><code>${escapeHTML(t.nom_utilisateur)}</code></td>
      <td>${formatRoleBadge(t.role)}</td>
      <td>${formatDate(t.date_creation)}</td>
      <td class="text-right">
        <button class="btn-icon btn-change-pw" title="Changer mot de passe" data-id="${t.id}" data-user="${escapeHTML(t.nom_utilisateur)}">🔑</button>
        <button class="btn-icon btn-edit-tech" title="Modifier" data-id="${t.id}">✏️</button>
        ${t.id !== 1 ? `<button class="btn-icon btn-delete-tech" title="Supprimer" data-id="${t.id}">🗑️</button>` : ''}
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-change-pw').forEach(btn => {
    btn.addEventListener('click', () => openChangePasswordModal(parseInt(btn.getAttribute('data-id'), 10), btn.getAttribute('data-user')));
  });

  tbody.querySelectorAll('.btn-edit-tech').forEach(btn => {
    btn.addEventListener('click', () => openEditTechnicianModal(parseInt(btn.getAttribute('data-id'), 10)));
  });

  tbody.querySelectorAll('.btn-delete-tech').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteTechnician(parseInt(btn.getAttribute('data-id'), 10)));
  });
}

// Formulaire Ajout Technicien
function openAddTechnicianModal() {
  const html = `
    <form id="form-technician" class="form-grid">
      <div class="form-group">
        <label>Nom <span class="required">*</span></label>
        <input type="text" id="tech-nom" required placeholder="Ex: ALAMI">
      </div>
      <div class="form-group">
        <label>Prénom <span class="required">*</span></label>
        <input type="text" id="tech-prenom" required placeholder="Ex: Karim">
      </div>
      <div class="form-group">
        <label>Matricule Unique <span class="required">*</span></label>
        <input type="text" id="tech-matricule" required placeholder="Ex: TEC-2026-002">
      </div>
      <div class="form-group">
        <label>Service Hospitalier <span class="required">*</span></label>
        <input type="text" id="tech-service" required placeholder="Ex: Accueil / Triage">
      </div>
      <div class="form-group">
        <label>Nom d'utilisateur <span class="required">*</span></label>
        <input type="text" id="tech-username" required placeholder="Ex: kalami">
      </div>
      <div class="form-group">
        <label>Rôle <span class="required">*</span></label>
        <select id="tech-role" required>
          <option value="technicien" selected>Technicien</option>
          <option value="admin">Administrateur</option>
        </select>
      </div>
      <div class="form-group form-full">
        <label>Mot de passe initial <span class="required">*</span></label>
        <input type="password" id="tech-password" required placeholder="••••••••">
      </div>
      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Créer le Compte</button>
      </div>
    </form>
  `;

  openModal("Créer un Nouveau Compte Technicien", html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-technician')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom = document.getElementById('tech-nom').value;
    const prenom = document.getElementById('tech-prenom').value;
    const matricule = document.getElementById('tech-matricule').value;
    const service = document.getElementById('tech-service').value;
    const nom_utilisateur = document.getElementById('tech-username').value;
    const mot_de_passe = document.getElementById('tech-password').value;
    const role = document.getElementById('tech-role').value;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_technician', {
          nom, prenom, matricule, service, nomUtilisateur: nom_utilisateur, motDePasse: mot_de_passe, role
        });
      } else {
        currentTechniciansList.push({
          id: Date.now(), nom, prenom, matricule, service, nom_utilisateur, role, date_creation: new Date().toISOString()
        });
      }

      closeModal();
      showToast(`Compte technicien ${nom_utilisateur} créé avec succès !`, "success");
      loadTechnicians();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Formulaire Changement Mot de Passe
function openChangePasswordModal(id, username) {
  const html = `
    <form id="form-change-pw">
      <div class="form-group mb-4">
        <label>Nouveau Mot de passe pour <strong>${escapeHTML(username)}</strong> <span class="required">*</span></label>
        <input type="password" id="new-pw-input" required placeholder="Ex: ••••••••">
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Réinitialiser le Mot de passe</button>
      </div>
    </form>
  `;

  openModal(`Changer le mot de passe (${username})`, html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-change-pw')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nouveau_mot_de_passe = document.getElementById('new-pw-input').value;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('change_password', { id, nouveauMotDePasse: nouveau_mot_de_passe });
      }
      closeModal();
      showToast("Mot de passe réinitialisé avec succès !", "success");
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Modification Technicien
function openEditTechnicianModal(id) {
  const tech = currentTechniciansList.find(t => t.id === id);
  if (!tech) return;

  const html = `
    <form id="form-edit-tech" class="form-grid">
      <div class="form-group">
        <label>Nom <span class="required">*</span></label>
        <input type="text" id="edit-tech-nom" value="${escapeHTML(tech.nom)}" required>
      </div>
      <div class="form-group">
        <label>Prénom <span class="required">*</span></label>
        <input type="text" id="edit-tech-prenom" value="${escapeHTML(tech.prenom)}" required>
      </div>
      <div class="form-group">
        <label>Matricule <span class="required">*</span></label>
        <input type="text" id="edit-tech-matricule" value="${escapeHTML(tech.matricule)}" required>
      </div>
      <div class="form-group">
        <label>Service Hospitalier <span class="required">*</span></label>
        <input type="text" id="edit-tech-service" value="${escapeHTML(tech.service)}" required>
      </div>
      <div class="form-group form-full">
        <label>Rôle <span class="required">*</span></label>
        <select id="edit-tech-role" required ${tech.id === 1 ? 'disabled class="disabled-input"' : ''}>
          <option value="technicien" ${tech.role === 'technicien' ? 'selected' : ''}>Technicien</option>
          <option value="admin" ${tech.role === 'admin' ? 'selected' : ''}>Administrateur</option>
        </select>
      </div>
      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Mettre à jour</button>
      </div>
    </form>
  `;

  openModal(`Modifier le compte ${tech.nom_utilisateur}`, html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-edit-tech')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom = document.getElementById('edit-tech-nom').value;
    const prenom = document.getElementById('edit-tech-prenom').value;
    const matricule = document.getElementById('edit-tech-matricule').value;
    const service = document.getElementById('edit-tech-service').value;
    const role = document.getElementById('edit-tech-role').value;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_technician', { id, nom, prenom, matricule, service, role });
      } else {
        tech.nom = nom;
        tech.prenom = prenom;
        tech.matricule = matricule;
        tech.service = service;
        tech.role = role;
      }
      closeModal();
      showToast("Compte mis à jour.", "success");
      loadTechnicians();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

function confirmDeleteTechnician(id) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Êtes-vous sûr de vouloir supprimer ce compte technicien ?</p>
      <div class="form-actions">
        <button class="btn btn-outline" id="cancel-delete">Annuler</button>
        <button class="btn btn-danger" id="confirm-delete">Oui, Supprimer</button>
      </div>
    </div>
  `;

  openModal("Suppression de compte", html);
  document.getElementById('cancel-delete')?.addEventListener('click', closeModal);
  document.getElementById('confirm-delete')?.addEventListener('click', async () => {
    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('delete_technician', { id });
      } else {
        currentTechniciansList = currentTechniciansList.filter(t => t.id !== id);
      }
      closeModal();
      showToast("Compte technicien supprimé.", "warning");
      loadTechnicians();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// Helpers
function formatRoleBadge(role) {
  if (role === 'admin') return '<span class="badge-role admin">👑 Administrateur</span>';
  return '<span class="badge-role tech">👨‍⚕️ Technicien</span>';
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('fr-FR');
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
}

function getMockTechnicians() {
  return [
    { id: 1, nom: 'Administrateur', prenom: 'Système', matricule: 'ADM001', service: 'Informatique', nom_utilisateur: 'admin', role: 'admin', date_creation: new Date().toISOString() }
  ];
}
