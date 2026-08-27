/* ==========================================================================
   Application Locale de Gestion Patients — Hôpital Central
   100% Hors-Ligne (Fonctionne en mode Tauri Desktop et Navigateur Locale file://)
   ========================================================================== */

let currentUserSession = null;
let currentPatientsList = [];
let currentPassagesList = [];
let currentVitalsList = [];
let currentTreatmentsList = [];
let currentOrientationsList = [];
let currentTechniciansList = [];

// ==========================================================================
// 1. Initialisation au chargement du DOM
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initDateDisplay();
  initSearch();
  initTauriBridge();
  initAuthModule();
  initPatientsModule();
  initPassagesModule();
  initVitalsModule();
  initTreatmentsModule();
  initOrientationsModule();
  initTechniciansModule();
  initStatsModule();
  initSettingsModule();

  console.log("GestionPatients App Ready!");
});

// ==========================================================================
// 2. Navigation SPA & Interactivité de base
// ==========================================================================
function initNavigation() {
  const navItems = document.querySelectorAll('.sidebar-menu .nav-item');
  const viewPanels = document.querySelectorAll('.view-panel');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const viewTarget = item.getAttribute('data-view');
      if (!viewTarget) return;

      navItems.forEach(i => i.classList.remove('active'));
      viewPanels.forEach(p => p.classList.remove('active'));

      item.classList.add('active');
      const targetPanel = document.getElementById(`${viewTarget}-view`);
      if (targetPanel) {
        targetPanel.classList.add('active');
        if (viewTarget === 'stats') {
          loadAdvancedStats();
        }
      }
    });
  });
}

function initDateDisplay() {
  const dateEl = document.getElementById('current-date-display');
  if (dateEl) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const todayStr = new Date().toLocaleDateString('fr-FR', options);
    dateEl.textContent = todayStr.charAt(0).toUpperCase() + todayStr.slice(1);
  }
}

function initSearch() {
  const searchInput = document.getElementById('global-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.trim();
      const patientSearchInput = document.getElementById('patient-search-input');
      const passageSearchInput = document.getElementById('passage-search-input');
      const vitalsSearchInput = document.getElementById('vitals-search-input');
      const treatmentSearchInput = document.getElementById('treatment-search-input');
      const orientationSearchInput = document.getElementById('orientation-search-input');

      if (patientSearchInput) { patientSearchInput.value = query; patientSearchInput.dispatchEvent(new Event('input')); }
      if (passageSearchInput) { passageSearchInput.value = query; passageSearchInput.dispatchEvent(new Event('input')); }
      if (vitalsSearchInput) { vitalsSearchInput.value = query; vitalsSearchInput.dispatchEvent(new Event('input')); }
      if (treatmentSearchInput) { treatmentSearchInput.value = query; treatmentSearchInput.dispatchEvent(new Event('input')); }
      if (orientationSearchInput) { orientationSearchInput.value = query; orientationSearchInput.dispatchEvent(new Event('input')); }
    });
  }
}

async function initTauriBridge() {
  if (window.__TAURI__ && window.__TAURI__.invoke) {
    try {
      const dbInfo = await window.__TAURI__.invoke('get_db_info');
      console.log('SQLite Bridge Ready:', dbInfo);
    } catch (err) {
      console.warn('Tauri IPC non connecté, mode autonome activé:', err);
    }
  }
}

// Toast Notifications System
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Modal Management System
function openModal(title, bodyHTML) {
  const overlay = document.getElementById('modal-overlay');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');

  if (overlay && titleEl && bodyEl) {
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHTML;
    overlay.classList.add('active');
  }
}

function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  if (overlay) {
    overlay.classList.remove('active');
  }
}

document.addEventListener('click', (e) => {
  if (e.target && e.target.id === 'modal-close-btn') {
    closeModal();
  }
});

// ==========================================================================
// 3. Module Authentification & Session
// ==========================================================================
function initAuthModule() {
  const loginForm = document.getElementById('form-login');
  const loginBtn = document.getElementById('btn-login-submit');

  const handleLoginSubmit = async (e) => {
    if (e) e.preventDefault();
    const usernameInput = document.getElementById('login-username');
    const passwordInput = document.getElementById('login-password');

    const username = usernameInput ? usernameInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value.trim() : '';

    await attemptLogin(username, password);
  };

  if (loginForm) loginForm.addEventListener('submit', handleLoginSubmit);
  if (loginBtn) loginBtn.addEventListener('click', handleLoginSubmit);

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', logout);
}

async function attemptLogin(username, password) {
  const errorEl = document.getElementById('login-error-msg');
  if (errorEl) errorEl.textContent = '';

  if (!username || !password) {
    if (errorEl) errorEl.textContent = 'Veuillez saisir le nom d\'utilisateur et le mot de passe.';
    return;
  }

  try {
    let user = null;

    if (window.__TAURI__ && window.__TAURI__.invoke) {
      user = await window.__TAURI__.invoke('login', { nomUtilisateur: username, motDePasse: password });
    } else {
      if (username.toLowerCase() === 'admin' && password === 'admin123') {
        user = { id: 1, nom: 'Administrateur', prenom: 'Système', role: 'admin', nom_utilisateur: 'admin' };
      } else {
        throw new Error("Nom d'utilisateur ou mot de passe incorrect.");
      }
    }

    setCurrentUserSession(user);
    const overlay = document.getElementById('login-overlay');
    if (overlay) overlay.classList.remove('active');
    showToast(`Bienvenue, ${user.prenom} ${user.nom.toUpperCase()} !`, "success");

  } catch (err) {
    console.error("Erreur de connexion:", err);
    const errorMsg = typeof err === 'string' ? err : err.message || "Identifiants incorrects.";
    if (errorEl) errorEl.textContent = errorMsg;
    showToast(`Connexion échouée: ${errorMsg}`, "error");
  }
}

function logout() {
  currentUserSession = null;
  const overlay = document.getElementById('login-overlay');
  if (overlay) overlay.classList.add('active');
  showToast("Vous avez été déconnecté.", "info");
}

function setCurrentUserSession(user) {
  currentUserSession = user;
  
  const nameEl = document.getElementById('current-user-name');
  const roleEl = document.getElementById('current-user-role');
  const avatarEl = document.getElementById('current-user-avatar');

  if (nameEl) nameEl.textContent = `${user.prenom} ${user.nom.toUpperCase()}`;
  if (roleEl) {
    roleEl.textContent = user.role === 'admin' ? 'Administrateur' : 'Technicien';
    roleEl.className = user.role === 'admin' ? 'user-role badge-admin' : 'user-role';
  }
  if (avatarEl) {
    avatarEl.textContent = `${user.nom.charAt(0)}${user.prenom.charAt(0)}`.toUpperCase();
  }

  const adminOnlyItems = document.querySelectorAll('.nav-admin-only');
  adminOnlyItems.forEach(item => {
    item.style.display = user.role === 'admin' ? 'flex' : 'none';
  });
}

// ==========================================================================
// 4. Module Patients
// ==========================================================================
function initPatientsModule() {
  const addBtn = document.getElementById('btn-open-add-patient');
  if (addBtn) addBtn.addEventListener('click', openAddPatientModal);

  const searchInput = document.getElementById('patient-search-input');
  if (searchInput) {
    let timer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => loadPatients(e.target.value), 250);
    });
  }

  loadPatients();
}

async function loadPatients(search = '') {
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

    if (countBadge) countBadge.textContent = `${currentPatientsList.length} Patient(s)`;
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
        <button class="btn-icon btn-history" title="Consulter l'historique médical" data-id="${p.id}">📜</button>
        <button class="btn-icon btn-new-visit" title="Créer un nouveau passage" data-id="${p.id}">📝</button>
        <button class="btn-icon btn-edit" title="Modifier" data-id="${p.id}">✏️</button>
        <button class="btn-icon btn-delete" title="Supprimer" data-id="${p.id}" data-name="${escapeHTML(p.nom)} ${escapeHTML(p.prenom)}">🗑️</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-history').forEach(btn => {
    btn.addEventListener('click', () => openPatientHistoryModal(parseInt(btn.getAttribute('data-id'), 10)));
  });
  tbody.querySelectorAll('.btn-new-visit').forEach(btn => {
    btn.addEventListener('click', () => openAddPassageModal(parseInt(btn.getAttribute('data-id'), 10)));
  });
  tbody.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => openEditPatientModal(parseInt(btn.getAttribute('data-id'), 10)));
  });
  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeletePatient(parseInt(btn.getAttribute('data-id'), 10), btn.getAttribute('data-name')));
  });
}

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
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  const dobInput = document.getElementById('patient-dob');
  const agePreview = document.getElementById('calculated-age-preview');
  if (dobInput) {
    dobInput.addEventListener('change', () => {
      if (dobInput.value) {
        agePreview.textContent = `Âge calculé: ${calculateAgeFrontend(dobInput.value)} an(s)`;
      }
    });
  }

  document.getElementById('form-patient')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom = document.getElementById('patient-nom').value;
    const prenom = document.getElementById('patient-prenom').value;
    const date_naissance = document.getElementById('patient-dob').value;
    const sexe = document.getElementById('patient-sexe').value;
    const origine = document.getElementById('patient-origine').value;
    const telephone = document.getElementById('patient-telephone').value || null;
    const numero_dossier = document.getElementById('patient-num-dossier').value || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_patient', { nom, prenom, date_naissance, sexe, origine, telephone, numero_dossier });
      } else {
        currentPatientsList.unshift({
          id: Date.now(), numero_dossier: numero_dossier || `PAT-2026-000${currentPatientsList.length + 1}`,
          nom, prenom, date_naissance, age: calculateAgeFrontend(date_naissance), sexe, origine, telephone
        });
      }
      closeModal();
      showToast(`Patient ${nom.toUpperCase()} ${prenom} enregistré !`, "success");
      loadPatients();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

async function openPatientHistoryModal(patientId) {
  try {
    let data = null;
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      data = await window.__TAURI__.invoke('get_patient_full_history', { patientId });
    } else {
      data = getMockHistoryData(patientId);
    }

    const { patient, passages } = data;
    const passagesHTML = passages.length === 0 ? `<p class="text-center py-4 text-muted">Aucun passage enregistré.</p>` : passages.map(item => {
      const p = item.passage;
      const vitals = item.vitals || [];
      const treatments = item.treatments || [];
      const ori = item.orientation;

      const vitalsHTML = vitals.length === 0 ? '<p class="text-muted text-xs">Aucune constante.</p>' : vitals.map(v => `
        <div class="history-sub-card">
          <div class="history-sub-title">🩺 Signes vitaux (${formatDateTime(v.date_mesure)})</div>
          <div class="history-vitals-grid">
            <span>🩸 TA: <strong>${v.ta_systolique || '—'}/${v.ta_diastolique || '—'}</strong></span>
            <span>🌡️ Temp: <strong>${v.temperature ? `${v.temperature}°C` : '—'}</strong></span>
            <span>🫁 SpO₂: <strong>${v.spo2 ? `${v.spo2}%` : '—'}</strong></span>
            <span>❤️ FC: <strong>${v.fc ? `${v.fc} bpm` : '—'}</strong></span>
            <span>❤️🩹 ECG: <strong>${v.ecg}</strong></span>
          </div>
        </div>
      `).join('');

      const treatmentsHTML = treatments.length === 0 ? '' : treatments.map(t => `
        <div class="history-sub-card">
          <div class="history-sub-title">💊 Soin (${formatDateTime(t.date_administration)})</div>
          <p><strong>${escapeHTML(t.nom_traitement)}</strong> — ${escapeHTML(t.dose)} (${escapeHTML(t.voie_administration)})</p>
        </div>
      `).join('');

      const orientationHTML = !ori ? '' : `
        <div class="history-sub-card border-purple-light">
          <div class="history-sub-title">🏥 Orientation (${formatDateTime(ori.date_orientation)})</div>
          <p>Destination: <span class="badge-dest">${escapeHTML(ori.destination_nom || '—')}</span></p>
        </div>
      `;

      return `
        <div class="history-timeline-item">
          <div class="timeline-badge">${p.niveau_priorite === 'HAUTE' ? '🔴' : p.niveau_priorite === 'MOYENNE' ? '🟠' : '🟢'}</div>
          <div class="timeline-content">
            <div class="timeline-header">
              <h3>Passage du ${formatDateTime(p.date_arrivee)}</h3>
              <span class="badge-priority ${p.niveau_priorite.toLowerCase()}">${p.niveau_priorite}</span>
            </div>
            <p class="motif-text"><strong>Motif:</strong> ${escapeHTML(p.motif_consultation)}</p>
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
        <div class="patient-info-banner mb-4">
          <h2>[${escapeHTML(patient.numero_dossier)}] ${escapeHTML(patient.nom.toUpperCase())} ${escapeHTML(patient.prenom)}</h2>
          <div class="patient-tags">
            <span class="badge-age">${patient.age} an(s)</span>
            <span>📍 ${escapeHTML(patient.origine)}</span>
            <span>📞 ${patient.telephone ? escapeHTML(patient.telephone) : 'Non renseigné'}</span>
          </div>
        </div>
        <div class="history-timeline">${passagesHTML}</div>
        <div class="form-actions mt-4">
          <button class="btn btn-outline" id="modal-cancel-btn">Fermer</button>
        </div>
      </div>
    `;

    openModal(`Dossier & Historique — ${patient.nom.toUpperCase()} ${patient.prenom}`, html);
    document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  } catch (err) {
    showToast(`Erreur: ${err}`, "error");
  }
}

async function openEditPatientModal(id) {
  let patient = currentPatientsList.find(p => p.id === id);
  if (!patient) return;

  const html = `
    <form id="form-edit-patient" class="form-grid">
      <div class="form-group">
        <label>N° Dossier</label>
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
        <label>Téléphone</label>
        <input type="tel" id="edit-patient-telephone" value="${patient.telephone ? escapeHTML(patient.telephone) : ''}">
      </div>
      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Mettre à jour</button>
      </div>
    </form>
  `;

  openModal(`Modifier Patient ${patient.numero_dossier}`, html);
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
        await window.__TAURI__.invoke('update_patient', { id, nom, prenom, date_naissance, sexe, origine, telephone });
      } else {
        patient.nom = nom; patient.prenom = prenom; patient.date_naissance = date_naissance;
        patient.sexe = sexe; patient.origine = origine; patient.telephone = telephone;
      }
      closeModal();
      showToast("Fiche patient mise à jour.", "success");
      loadPatients();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

function confirmDeletePatient(id, name) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Voulez-vous supprimer définitivement le patient <strong>${escapeHTML(name)}</strong> ?</p>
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
      showToast("Patient supprimé.", "warning");
      loadPatients();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// ==========================================================================
// 5. Module Passages & Tableau de Bord
// ==========================================================================
function initPassagesModule() {
  const addBtn = document.getElementById('btn-open-add-passage');
  if (addBtn) addBtn.addEventListener('click', () => openAddPassageModal());

  const searchInput = document.getElementById('passage-search-input');
  const priorityFilter = document.getElementById('passage-priority-filter');
  const dateFilter = document.getElementById('passage-date-filter');
  const dashRefreshBtn = document.getElementById('dash-refresh-btn');

  if (searchInput) searchInput.addEventListener('input', () => loadPassages());
  if (priorityFilter) priorityFilter.addEventListener('change', () => loadPassages());
  if (dateFilter) dateFilter.addEventListener('change', () => loadPassages());
  if (dashRefreshBtn) dashRefreshBtn.addEventListener('click', () => refreshDashboard());

  loadPassages();
  refreshDashboard();
}

async function loadPassages() {
  const tbody = document.getElementById('passages-table-body');
  const countBadge = document.getElementById('passage-count-badge');
  if (!tbody) return;

  const search = document.getElementById('passage-search-input')?.value || null;
  const priority = document.getElementById('passage-priority-filter')?.value || null;
  const dateFilter = document.getElementById('passage-date-filter')?.value || null;

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      currentPassagesList = await window.__TAURI__.invoke('get_passages', { search, priority, dateFilter });
    } else {
      currentPassagesList = getMockPassages();
    }

    if (countBadge) countBadge.textContent = `${currentPassagesList.length} Passage(s)`;
    renderPassagesTable(currentPassagesList);
  } catch (err) {
    console.error('Erreur passages:', err);
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-danger">Erreur: ${err}</td></tr>`;
  }
}

function renderPassagesTable(list) {
  const tbody = document.getElementById('passages-table-body');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">Aucun passage trouvé.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(p => `
    <tr>
      <td>${formatDateTime(p.date_arrivee)}</td>
      <td><span class="badge-dossier">${escapeHTML(p.patient_numero_dossier || '—')}</span></td>
      <td><strong>${escapeHTML((p.patient_nom || '').toUpperCase())}</strong> ${escapeHTML(p.patient_prenom || '')}</td>
      <td><span class="badge-priority ${p.niveau_priorite.toLowerCase()}">${p.niveau_priorite}</span></td>
      <td>${escapeHTML(p.motif_consultation)}</td>
      <td>${escapeHTML(p.origine)}</td>
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(p.technicien_nom || 'Admin')}</span></td>
      <td class="text-right">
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

async function openAddPassageModal(preselectedPatientId = null) {
  let patients = [];
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      patients = await window.__TAURI__.invoke('get_patients', { search: null });
    } else {
      patients = getMockPatients();
    }
  } catch (e) {
    console.error(e);
  }

  if (patients.length === 0) {
    showToast("Veuillez d'abord enregistrer un patient !", "warning");
    return;
  }

  const patientOptions = patients.map(p => `
    <option value="${p.id}" ${preselectedPatientId === p.id ? 'selected' : ''}>
      [${p.numero_dossier}] ${p.nom.toUpperCase()} ${p.prenom} (${p.origine})
    </option>
  `).join('');

  const html = `
    <form id="form-passage" class="form-grid">
      <div class="form-group form-full">
        <label>Sélectionner le Patient <span class="required">*</span></label>
        <select id="passage-patient-id" required>${patientOptions}</select>
      </div>

      <div class="form-group">
        <label>Niveau de Priorité Clinique <span class="required">*</span></label>
        <select id="passage-priorite" required>
          <option value="NORMALE" selected>🟢 NORMALE (Consultation classique)</option>
          <option value="MOYENNE">🟠 MOYENNE (Soins urgents différés)</option>
          <option value="HAUTE">🔴 HAUTE (Urgence Vitale Immédiate)</option>
        </select>
      </div>

      <div class="form-group">
        <label>Origine / Provenance <span class="required">*</span></label>
        <input type="text" id="passage-origine" required placeholder="Ex: Domicile / SAMU / Transfert">
      </div>

      <div class="form-group form-full">
        <label>Motif Principale de Consultation <span class="required">*</span></label>
        <input type="text" id="passage-motif" required placeholder="Ex: Fièvre aiguë, Douleur thoracique, Traumatisme">
      </div>

      <div class="form-group form-full">
        <label>Observations Initiales</label>
        <textarea id="passage-observation" rows="3" placeholder="Remarques et état général du patient..."></textarea>
      </div>

      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Créer le Passage</button>
      </div>
    </form>
  `;

  openModal("Nouveau Passage / Consultation", html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-passage')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const patient_id = parseInt(document.getElementById('passage-patient-id').value, 10);
    const niveau_priorite = document.getElementById('passage-priorite').value;
    const origine = document.getElementById('passage-origine').value;
    const motif_consultation = document.getElementById('passage-motif').value;
    const observation = document.getElementById('passage-observation').value || null;
    const technicien_id = 1;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_passage', {
          patientId: patient_id, origine, motifConsultation: motif_consultation, niveauPriorite: niveau_priorite, observation, technicienId: technicien_id
        });
      } else {
        const p = patients.find(x => x.id === patient_id);
        currentPassagesList.unshift({
          id: Date.now(), patient_id, patient_nom: p?.nom, patient_prenom: p?.prenom, patient_numero_dossier: p?.numero_dossier,
          date_arrivee: new Date().toISOString(), origine, motif_consultation, niveau_priorite, technicien_nom: 'Admin'
        });
      }
      closeModal();
      showToast("Passage créé avec succès !", "success");
      loadPassages();
      refreshDashboard();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

function openEditPassageModal(id) {
  const passage = currentPassagesList.find(p => p.id === id);
  if (!passage) return;

  const html = `
    <form id="form-edit-passage" class="form-grid">
      <div class="form-group form-full">
        <label>Patient</label>
        <input type="text" value="[${passage.patient_numero_dossier}] ${passage.patient_nom} ${passage.patient_prenom}" disabled class="disabled-input">
      </div>

      <div class="form-group">
        <label>Niveau de Priorité <span class="required">*</span></label>
        <select id="edit-passage-priorite" required>
          <option value="NORMALE" ${passage.niveau_priorite === 'NORMALE' ? 'selected' : ''}>🟢 NORMALE</option>
          <option value="MOYENNE" ${passage.niveau_priorite === 'MOYENNE' ? 'selected' : ''}>🟠 MOYENNE</option>
          <option value="HAUTE" ${passage.niveau_priorite === 'HAUTE' ? 'selected' : ''}>🔴 HAUTE</option>
        </select>
      </div>

      <div class="form-group">
        <label>Origine <span class="required">*</span></label>
        <input type="text" id="edit-passage-origine" value="${escapeHTML(passage.origine)}" required>
      </div>

      <div class="form-group form-full">
        <label>Motif de Consultation <span class="required">*</span></label>
        <input type="text" id="edit-passage-motif" value="${escapeHTML(passage.motif_consultation)}" required>
      </div>

      <div class="form-group form-full">
        <label>Observations</label>
        <textarea id="edit-passage-observation" rows="3">${passage.observation ? escapeHTML(passage.observation) : ''}</textarea>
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
    const niveau_priorite = document.getElementById('edit-passage-priorite').value;
    const origine = document.getElementById('edit-passage-origine').value;
    const motif_consultation = document.getElementById('edit-passage-motif').value;
    const observation = document.getElementById('edit-passage-observation').value || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_passage', { id, origine, motifConsultation: motif_consultation, niveauPriorite: niveau_priorite, observation });
      } else {
        passage.niveau_priorite = niveau_priorite;
        passage.origine = origine;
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

function confirmDeletePassage(id) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Voulez-vous supprimer ce passage et tout son suivi associant (constantes, soins) ?</p>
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

async function refreshDashboard() {
  try {
    let stats = null;
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      stats = await window.__TAURI__.invoke('get_dashboard_stats');
    } else {
      stats = { patients_today: 2, passages_today: 3, priority_high: 1, priority_medium: 1, priority_normal: 1, pending_orientation: 2 };
    }

    document.getElementById('dash-stat-patients-today').textContent = stats.patients_today;
    document.getElementById('dash-stat-passages-today').textContent = stats.passages_today;
    document.getElementById('dash-stat-priority-high').textContent = stats.priority_high;
    document.getElementById('dash-stat-pending-orientation').textContent = stats.pending_orientation;

    const total = (stats.priority_high + stats.priority_medium + stats.priority_normal) || 1;
    document.getElementById('count-high').textContent = stats.priority_high;
    document.getElementById('count-medium').textContent = stats.priority_medium;
    document.getElementById('count-normal').textContent = stats.priority_normal;

    document.getElementById('bar-high').style.width = `${(stats.priority_high / total) * 100}%`;
    document.getElementById('bar-medium').style.width = `${(stats.priority_medium / total) * 100}%`;
    document.getElementById('bar-normal').style.width = `${(stats.priority_normal / total) * 100}%`;

    renderDashboardTable(currentPassagesList.slice(0, 5));
  } catch (err) {
    console.error('Erreur rafraîchissement dashboard:', err);
  }
}

function renderDashboardTable(list) {
  const tbody = document.getElementById('dash-passages-tbody');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">Aucun passage aujourd'hui.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(p => `
    <tr>
      <td>${formatTime(p.date_arrivee)}</td>
      <td><span class="badge-dossier">${escapeHTML(p.patient_numero_dossier || '—')}</span></td>
      <td><strong>${escapeHTML((p.patient_nom || '').toUpperCase())}</strong> ${escapeHTML(p.patient_prenom || '')}</td>
      <td><span class="badge-priority ${p.niveau_priorite.toLowerCase()}">${p.niveau_priorite}</span></td>
      <td>${escapeHTML(p.motif_consultation)}</td>
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(p.technicien_nom || 'Admin')}</span></td>
    </tr>
  `).join('');
}

// ==========================================================================
// 6. Module Signes Vitaux
// ==========================================================================
function initVitalsModule() {
  const addBtn = document.getElementById('btn-open-add-vitals');
  if (addBtn) addBtn.addEventListener('click', () => openAddVitalsModal());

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

async function loadVitals(search = '') {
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
    console.error('Erreur constantes:', err);
    tbody.innerHTML = `<tr><td colspan="10" class="text-center py-4 text-danger">Erreur: ${err}</td></tr>`;
  }
}

function renderVitalsTable(list) {
  const tbody = document.getElementById('vitals-table-body');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" class="text-center py-4 text-muted">Aucune constante enregistrée.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(v => `
    <tr>
      <td>${formatDateTime(v.date_mesure)}</td>
      <td><span class="badge-dossier">Passage #${v.passage_id}</span></td>
      <td><strong>${v.ta_systolique || '—'}/${v.ta_diastolique || '—'}</strong> mmHg</td>
      <td>${v.temperature ? `<strong>${v.temperature} °C</strong>` : '—'}</td>
      <td>${v.spo2 ? `<strong>${v.spo2} %</strong>` : '—'}</td>
      <td>${v.fc ? `${v.fc} bpm` : '—'}</td>
      <td>${v.fr ? `${v.fr} c/m` : '—'}</td>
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

async function openAddVitalsModal(preselectedPassageId = null) {
  let passages = [];
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      passages = await window.__TAURI__.invoke('get_passages', { search: null, priority: null, dateFilter: null });
    } else {
      passages = getMockPassages();
    }
  } catch (e) {
    console.error(e);
  }

  if (passages.length === 0) {
    showToast("Veuillez d'abord enregistrer un passage !", "warning");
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
        <label>Passage / Patient <span class="required">*</span></label>
        <select id="vital-passage-id" required>${passageOptions}</select>
      </div>

      <div class="form-group">
        <label>TA Systolique (mmHg)</label>
        <input type="number" id="vital-ta-sys" placeholder="Ex: 120" min="40" max="300">
      </div>

      <div class="form-group">
        <label>TA Diastolique (mmHg)</label>
        <input type="number" id="vital-ta-dia" placeholder="Ex: 80" min="20" max="200">
      </div>

      <div class="form-group">
        <label>Température (°C)</label>
        <input type="number" step="0.1" id="vital-temp" placeholder="Ex: 37.2" min="25" max="45">
      </div>

      <div class="form-group">
        <label>Saturation SpO₂ (%)</label>
        <input type="number" id="vital-spo2" placeholder="Ex: 98" min="50" max="100">
      </div>

      <div class="form-group">
        <label>Fréquence Cardiaque (bpm)</label>
        <input type="number" id="vital-fc" placeholder="Ex: 75" min="30" max="250">
      </div>

      <div class="form-group">
        <label>Fréquence Respiratoire (c/min)</label>
        <input type="number" id="vital-fr" placeholder="Ex: 16" min="5" max="60">
      </div>

      <div class="form-group form-full">
        <label>Électrocardiogramme (ECG)</label>
        <select id="vital-ecg">
          <option value="Non réalisé">Non réalisé</option>
          <option value="Normal">Normal</option>
          <option value="Anormal">Anormal</option>
        </select>
      </div>

      <div class="form-group form-full">
        <label>Observations / Notes Cliniques</label>
        <textarea id="vital-observation" rows="2" placeholder="Notes complémentaires..."></textarea>
      </div>

      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Enregistrer les Constantes</button>
      </div>
    </form>
  `;

  openModal("Saisie des Signes Vitaux", html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-vitals')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const passage_id = parseInt(document.getElementById('vital-passage-id').value, 10);
    const ta_sys = parseInt(document.getElementById('vital-ta-sys').value, 10) || null;
    const ta_dia = parseInt(document.getElementById('vital-ta-dia').value, 10) || null;
    const temp = parseFloat(document.getElementById('vital-temp').value) || null;
    const spo2 = parseInt(document.getElementById('vital-spo2').value, 10) || null;
    const fc = parseInt(document.getElementById('vital-fc').value, 10) || null;
    const fr = parseInt(document.getElementById('vital-fr').value, 10) || null;
    const ecg = document.getElementById('vital-ecg').value;
    const observation = document.getElementById('vital-observation').value || null;
    const technicien_id = 1;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_vitals', {
          passageId: passage_id, taSystolique: ta_sys, taDiastolique: ta_dia, temperature: temp,
          spo2, fc, fr, ecg, observation, technicienId: technicien_id
        });
      } else {
        currentVitalsList.unshift({
          id: Date.now(), passage_id, ta_systolique: ta_sys, ta_diastolique: ta_dia, temperature: temp,
          spo2, fc, fr, ecg, observation, date_mesure: new Date().toISOString(), technicien_nom: 'Admin'
        });
      }
      closeModal();
      showToast("Constantes vitales enregistrées !", "success");
      loadVitals();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

function confirmDeleteVitals(id) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Supprimer cette mesure de constantes ?</p>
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
      showToast("Constantes supprimées.", "warning");
      loadVitals();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// ==========================================================================
// 7. Module Traitements
// ==========================================================================
function initTreatmentsModule() {
  const addBtn = document.getElementById('btn-open-add-treatment');
  if (addBtn) addBtn.addEventListener('click', () => openAddTreatmentModal());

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

async function loadTreatments(search = '') {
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
    console.error('Erreur traitements:', err);
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-danger">Erreur: ${err}</td></tr>`;
  }
}

function renderTreatmentsTable(list) {
  const tbody = document.getElementById('treatments-table-body');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">Aucun traitement administré.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(t => `
    <tr>
      <td>${formatDateTime(t.date_administration)}</td>
      <td><span class="badge-dossier">Passage #${t.passage_id}</span></td>
      <td><strong>${escapeHTML(t.nom_traitement)}</strong></td>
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

async function openAddTreatmentModal(preselectedPassageId = null) {
  let passages = [];
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      passages = await window.__TAURI__.invoke('get_passages', { search: null, priority: null, dateFilter: null });
    } else {
      passages = getMockPassages();
    }
  } catch (e) {
    console.error(e);
  }

  if (passages.length === 0) {
    showToast("Veuillez d'abord enregistrer un passage !", "warning");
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
        <label>Passage / Patient <span class="required">*</span></label>
        <select id="treatment-passage-id" required>${passageOptions}</select>
      </div>

      <div class="form-group">
        <label>Nom du Médicament / Soin <span class="required">*</span></label>
        <input type="text" id="treatment-nom" required placeholder="Ex: Paracétamol / Sérum Salé">
      </div>

      <div class="form-group">
        <label>Dosage <span class="required">*</span></label>
        <input type="text" id="treatment-dose" required placeholder="Ex: 1g / 500mg / 100ml">
      </div>

      <div class="form-group form-full">
        <label>Voie d'administration <span class="required">*</span></label>
        <select id="treatment-voie" required>
          <option value="Orale" selected>👄 Orale (Per os)</option>
          <option value="IV">💉 Intraveineuse (IV)</option>
          <option value="IM">💉 Intramusculaire (IM)</option>
          <option value="SC">💉 Sous-cutanée (SC)</option>
          <option value="Autre">🩹 Autre</option>
        </select>
      </div>

      <div class="form-group form-full">
        <label>Observations / Instructions</label>
        <textarea id="treatment-observation" rows="2" placeholder="Informations complémentaires..."></textarea>
      </div>

      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Enregistrer le Traitement</button>
      </div>
    </form>
  `;

  openModal("Saisie d'un Traitement Administré", html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-treatment')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const passage_id = parseInt(document.getElementById('treatment-passage-id').value, 10);
    const nom_traitement = document.getElementById('treatment-nom').value;
    const dose = document.getElementById('treatment-dose').value;
    const voie_administration = document.getElementById('treatment-voie').value;
    const observation = document.getElementById('treatment-observation').value || null;
    const technicien_id = 1;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_treatment', {
          passageId: passage_id, nomTraitement: nom_traitement, dose, voieAdministration: voie_administration, observation, technicienId: technicien_id
        });
      } else {
        currentTreatmentsList.unshift({
          id: Date.now(), passage_id, nom_traitement, dose, voie_administration, observation, date_administration: new Date().toISOString(), technicien_nom: 'Admin'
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

function openEditTreatmentModal(id) {
  const treatment = currentTreatmentsList.find(t => t.id === id);
  if (!treatment) return;

  const html = `
    <form id="form-edit-treatment" class="form-grid">
      <div class="form-group form-full">
        <label>Passage ID</label>
        <input type="text" value="Passage #${treatment.passage_id}" disabled class="disabled-input">
      </div>

      <div class="form-group">
        <label>Nom du Médicament <span class="required">*</span></label>
        <input type="text" id="edit-treatment-nom" value="${escapeHTML(treatment.nom_traitement)}" required>
      </div>

      <div class="form-group">
        <label>Dosage <span class="required">*</span></label>
        <input type="text" id="edit-treatment-dose" value="${escapeHTML(treatment.dose)}" required>
      </div>

      <div class="form-group form-full">
        <label>Voie d'administration <span class="required">*</span></label>
        <select id="edit-treatment-voie" required>
          <option value="Orale" ${treatment.voie_administration === 'Orale' ? 'selected' : ''}>👄 Orale</option>
          <option value="IV" ${treatment.voie_administration === 'IV' ? 'selected' : ''}>💉 Intraveineuse (IV)</option>
          <option value="IM" ${treatment.voie_administration === 'IM' ? 'selected' : ''}>💉 Intramusculaire (IM)</option>
          <option value="SC" ${treatment.voie_administration === 'SC' ? 'selected' : ''}>💉 Sous-cutanée (SC)</option>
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
    const nom_traitement = document.getElementById('edit-treatment-nom').value;
    const dose = document.getElementById('edit-treatment-dose').value;
    const voie_administration = document.getElementById('edit-treatment-voie').value;
    const observation = document.getElementById('edit-treatment-observation').value || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_treatment', { id, nomTraitement: nom_traitement, dose, voieAdministration: voie_administration, observation });
      } else {
        treatment.nom_traitement = nom_traitement; treatment.dose = dose; treatment.voie_administration = voie_administration; treatment.observation = observation;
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
      <p class="mb-4">Supprimer cette administration de médicament ?</p>
      <div class="form-actions">
        <button class="btn btn-outline" id="cancel-delete">Annuler</button>
        <button class="btn btn-danger" id="confirm-delete">Oui, Supprimer</button>
      </div>
    </div>
  `;

  openModal("Suppression de soin", html);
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

// ==========================================================================
// 8. Module Orientations
// ==========================================================================
function initOrientationsModule() {
  const addBtn = document.getElementById('btn-open-add-orientation');
  if (addBtn) addBtn.addEventListener('click', () => openAddOrientationModal());

  const manageBtn = document.getElementById('btn-open-manage-destinations');
  if (manageBtn) manageBtn.addEventListener('click', () => openManageDestinationsModal());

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

async function loadOrientations(search = '') {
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
    console.error('Erreur orientations:', err);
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

async function openAddOrientationModal(preselectedPassageId = null) {
  let passages = [];
  let destinations = [];

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      passages = await window.__TAURI__.invoke('get_passages', { search: null, priority: null, dateFilter: null });
      destinations = await window.__TAURI__.invoke('get_destinations');
    } else {
      passages = getMockPassages();
      destinations = getMockDestinations();
    }
  } catch (e) {
    console.error(e);
  }

  if (passages.length === 0) {
    showToast("Veuillez d'abord créer un passage !", "warning");
    return;
  }

  const passageOptions = passages.map(p => `
    <option value="${p.id}" ${preselectedPassageId === p.id ? 'selected' : ''}>
      Passage #${p.id} — [${p.patient_numero_dossier}] ${p.patient_nom.toUpperCase()} ${p.patient_prenom}
    </option>
  `).join('');

  const destOptions = destinations.map(d => `<option value="${d.id}">${escapeHTML(d.nom)}</option>`).join('');

  const html = `
    <form id="form-orientation" class="form-grid">
      <div class="form-group form-full">
        <label>Passage / Patient <span class="required">*</span></label>
        <select id="orientation-passage-id" required>${passageOptions}</select>
      </div>

      <div class="form-group form-full">
        <label>Destination Hospitalière <span class="required">*</span></label>
        <select id="orientation-dest-id" required>${destOptions}</select>
      </div>

      <div class="form-group form-full">
        <label>Observations / Raison du transfert</label>
        <textarea id="orientation-observation" rows="3" placeholder="Notes médicales sur la destination..."></textarea>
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
        await window.__TAURI__.invoke('create_orientation', { passageId: passage_id, destinationId: destination_id, observation, technicienId: technicien_id });
      } else {
        const dest = destinations.find(x => x.id === destination_id);
        currentOrientationsList.unshift({
          id: Date.now(), passage_id, destination_id, destination_nom: dest?.nom || 'Urgences', observation, date_orientation: new Date().toISOString(), technicien_nom: 'Admin'
        });
      }
      closeModal();
      showToast("Orientation effectuée !", "success");
      loadOrientations();
      refreshDashboard();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

async function openManageDestinationsModal() {
  let destinations = [];
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      destinations = await window.__TAURI__.invoke('get_destinations');
    } else {
      destinations = getMockDestinations();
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
      <ul class="dest-list mb-4">${listHTML}</ul>

      <h4>Ajouter une Nouvelle Destination</h4>
      <form id="form-add-dest" class="form-grid">
        <div class="form-group">
          <label>Nom du Service <span class="required">*</span></label>
          <input type="text" id="new-dest-nom" required placeholder="Ex: Maternité / Oncologie">
        </div>
        <div class="form-group">
          <label>Description</label>
          <input type="text" id="new-dest-desc" placeholder="Ex: Unité spécialisée">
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

function openEditOrientationModal(id) {
  const orientation = currentOrientationsList.find(o => o.id === id);
  if (!orientation) return;

  const destinations = getMockDestinations();
  const destOptions = destinations.map(d => `<option value="${d.id}" ${d.id === orientation.destination_id ? 'selected' : ''}>${escapeHTML(d.nom)}</option>`).join('');

  const html = `
    <form id="form-edit-orientation" class="form-grid">
      <div class="form-group form-full">
        <label>Passage ID</label>
        <input type="text" value="Passage #${orientation.passage_id}" disabled class="disabled-input">
      </div>

      <div class="form-group form-full">
        <label>Destination <span class="required">*</span></label>
        <select id="edit-orientation-dest-id" required>${destOptions}</select>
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
        await window.__TAURI__.invoke('update_orientation', { id, destinationId: destination_id, observation });
      } else {
        orientation.destination_id = destination_id; orientation.observation = observation;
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
      <p class="mb-4">Supprimer cette orientation ?</p>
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

// ==========================================================================
// 9. Module Techniciens
// ==========================================================================
function initTechniciansModule() {
  const addBtn = document.getElementById('btn-open-add-technician');
  if (addBtn) addBtn.addEventListener('click', () => openAddTechnicianModal());

  loadTechnicians();
}

async function loadTechnicians() {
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
    console.error('Erreur techniciens:', err);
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

  openModal("Créer un Compte Technicien", html);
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
        await window.__TAURI__.invoke('create_technician', { nom, prenom, matricule, service, nomUtilisateur: nom_utilisateur, motDePasse: mot_de_passe, role });
      } else {
        currentTechniciansList.push({ id: Date.now(), nom, prenom, matricule, service, nom_utilisateur, role, date_creation: new Date().toISOString() });
      }
      closeModal();
      showToast(`Compte ${nom_utilisateur} créé !`, "success");
      loadTechnicians();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

function openChangePasswordModal(id, username) {
  const html = `
    <form id="form-change-pw">
      <div class="form-group mb-4">
        <label>Nouveau Mot de passe pour <strong>${escapeHTML(username)}</strong> <span class="required">*</span></label>
        <input type="password" id="new-pw-input" required placeholder="••••••••">
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Réinitialiser</button>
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
      showToast("Mot de passe réinitialisé !", "success");
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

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
        tech.nom = nom; tech.prenom = prenom; tech.matricule = matricule; tech.service = service; tech.role = role;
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
      <p class="mb-4">Supprimer ce compte technicien ?</p>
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
      showToast("Compte supprimé.", "warning");
      loadTechnicians();
    } catch (err) {
      showToast(`Erreur: ${err}`, "error");
    }
  });
}

// ==========================================================================
// 10. Module Statistiques & Graphiques (100% Offline Vanilla SVG)
// ==========================================================================
function initStatsModule() {
  const refreshBtn = document.getElementById('btn-refresh-stats');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => loadAdvancedStats());
  }
}

async function loadAdvancedStats() {
  try {
    let stats = null;
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      stats = await window.__TAURI__.invoke('get_advanced_stats');
    } else {
      stats = getMockAdvancedStats();
    }

    document.getElementById('stat-total-patients').textContent = stats.total_patients;
    document.getElementById('stat-total-passages').textContent = stats.total_passages;
    document.getElementById('stat-passages-month').textContent = stats.passages_this_month;
    document.getElementById('stat-priority-high-percent').textContent = `${stats.priority_high_percent}%`;

    renderDailyPassagesChart(stats.passages_by_day || []);
    renderPriorityDonutChart(stats.priority_high, stats.priority_medium, stats.priority_normal);
    renderDestinationsChart(stats.destinations || []);
    renderOriginsChart(stats.origins || []);
  } catch (err) {
    console.error('Erreur statistiques:', err);
  }
}

function renderDailyPassagesChart(daysList) {
  const container = document.getElementById('chart-daily-passages');
  if (!container) return;

  if (daysList.length === 0) {
    container.innerHTML = `<p class="text-center py-4 text-muted">Aucune donnée de fréquentation disponible.</p>`;
    return;
  }

  const maxVal = Math.max(...daysList.map(d => d.count), 1);
  const rows = daysList.map(d => {
    const pct = Math.round((d.count / maxVal) * 100);
    return `
      <div class="bar-chart-row">
        <div class="bar-chart-label-row">
          <span>📅 ${d.date}</span>
          <span>${d.count} passage(s)</span>
        </div>
        <div class="bar-chart-track">
          <div class="bar-chart-fill" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `<div class="custom-bar-chart">${rows}</div>`;
}

function renderPriorityDonutChart(high, medium, normal) {
  const container = document.getElementById('chart-priority-donut');
  if (!container) return;

  const total = high + medium + normal || 1;
  const pHigh = Math.round((high / total) * 100);
  const pMed = Math.round((medium / total) * 100);
  const pNorm = Math.round((normal / total) * 100);

  container.innerHTML = `
    <div class="priority-summary">
      <div class="priority-item high">
        <div class="priority-label">🔴 Haute Priorité (${pHigh}%)</div>
        <div class="priority-bar"><div class="fill" style="width: ${pHigh}%"></div></div>
        <div class="priority-count">${high} passage(s)</div>
      </div>
      <div class="priority-item medium">
        <div class="priority-label">🟠 Priorité Moyenne (${pMed}%)</div>
        <div class="priority-bar"><div class="fill" style="width: ${pMed}%"></div></div>
        <div class="priority-count">${medium} passage(s)</div>
      </div>
      <div class="priority-item normal">
        <div class="priority-label">🟢 Priorité Normale (${pNorm}%)</div>
        <div class="priority-bar"><div class="fill" style="width: ${pNorm}%"></div></div>
        <div class="priority-count">${normal} passage(s)</div>
      </div>
    </div>
  `;
}

function renderDestinationsChart(destList) {
  const container = document.getElementById('chart-destinations-bars');
  if (!container) return;

  if (destList.length === 0) {
    container.innerHTML = `<p class="text-center py-4 text-muted">Aucune orientation enregistrée.</p>`;
    return;
  }

  const maxVal = Math.max(...destList.map(d => d.count), 1);
  const rows = destList.map(d => {
    const pct = Math.round((d.count / maxVal) * 100);
    return `
      <div class="bar-chart-row">
        <div class="bar-chart-label-row">
          <span>🏥 ${escapeHTML(d.destination)}</span>
          <span>${d.count}</span>
        </div>
        <div class="bar-chart-track">
          <div class="bar-chart-fill purple" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `<div class="custom-bar-chart">${rows}</div>`;
}

function renderOriginsChart(origList) {
  const container = document.getElementById('chart-origins-bars');
  if (!container) return;

  if (origList.length === 0) {
    container.innerHTML = `<p class="text-center py-4 text-muted">Aucune donnée d'origine disponible.</p>`;
    return;
  }

  const maxVal = Math.max(...origList.map(o => o.count), 1);
  const rows = origList.map(o => {
    const pct = Math.round((o.count / maxVal) * 100);
    return `
      <div class="bar-chart-row">
        <div class="bar-chart-label-row">
          <span>📍 ${escapeHTML(o.origine)}</span>
          <span>${o.count} patient(s)</span>
        </div>
        <div class="bar-chart-track">
          <div class="bar-chart-fill teal" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `<div class="custom-bar-chart">${rows}</div>`;
}

// ==========================================================================
// 11. Fonctions Utilitaires & Mock Fallback
// ==========================================================================
function calculateAgeFrontend(dobStr) {
  const dob = new Date(dobStr);
  const diff = Date.now() - dob.getTime();
  const ageDate = new Date(diff);
  return Math.abs(ageDate.getUTCFullYear() - 1970);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
}

function formatDateTime(str) {
  if (!str) return '—';
  const d = new Date(str);
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatTime(str) {
  if (!str) return '—';
  const d = new Date(str);
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatSexe(sexe) {
  if (sexe === 'M') return '<span class="badge-sex m">👨 M</span>';
  if (sexe === 'F') return '<span class="badge-sex f">👩 F</span>';
  return '<span class="badge-sex">👤 Autre</span>';
}

function formatECGBadge(ecg) {
  if (ecg === 'Normal') return '<span class="badge-priority normal">Normal</span>';
  if (ecg === 'Anormal') return '<span class="badge-priority high">Anormal</span>';
  return '<span class="badge-tech">Non réalisé</span>';
}

function formatVoieBadge(voie) {
  const v = (voie || '').toLowerCase();
  if (v === 'orale') return '<span class="badge-voie orale">👄 Orale</span>';
  if (v === 'iv') return '<span class="badge-voie iv">💉 IV</span>';
  if (v === 'im') return '<span class="badge-voie im">💉 IM</span>';
  if (v === 'sc') return '<span class="badge-voie sc">💉 SC</span>';
  return `<span class="badge-voie">${escapeHTML(voie)}</span>`;
}

function formatRoleBadge(role) {
  if (role === 'admin') return '<span class="badge-role admin">👑 Administrateur</span>';
  return '<span class="badge-role tech">👨‍⚕️ Technicien</span>';
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
}

function getMockPatients() {
  return [
    { id: 1, numero_dossier: 'PAT-2026-0001', nom: 'BENALI', prenom: 'Mohamed', date_naissance: '1985-04-12', age: 41, sexe: 'M', origine: 'Alger', telephone: '0550 12 34 56' },
    { id: 2, numero_dossier: 'PAT-2026-0002', nom: 'KHALDI', prenom: 'Amina', date_naissance: '1992-11-25', age: 33, sexe: 'F', origine: 'Oran', telephone: '0661 98 76 54' },
  ];
}

function getMockPassages() {
  return [
    { id: 1, patient_id: 1, patient_nom: 'BENALI', patient_prenom: 'Mohamed', patient_numero_dossier: 'PAT-2026-0001', date_arrivee: new Date().toISOString(), origine: 'Urgences', motif_consultation: 'Douleurs thoraciques', niveau_priorite: 'HAUTE', technicien_nom: 'Admin' },
    { id: 2, patient_id: 2, patient_nom: 'KHALDI', patient_prenom: 'Amina', patient_numero_dossier: 'PAT-2026-0002', date_arrivee: new Date().toISOString(), origine: 'Domicile', motif_consultation: 'Fièvre élevée 39°C', niveau_priorite: 'MOYENNE', technicien_nom: 'Admin' }
  ];
}

function getMockVitals() {
  return [
    { id: 1, passage_id: 1, ta_systolique: 120, ta_diastolique: 80, temperature: 37.2, spo2: 98, fc: 72, fr: 16, ecg: 'Normal', date_mesure: new Date().toISOString(), technicien_nom: 'Admin' }
  ];
}

function getMockTreatments() {
  return [
    { id: 1, passage_id: 1, nom_traitement: 'Paracétamol', dose: '1g', voie_administration: 'IV', date_administration: new Date().toISOString(), technicien_nom: 'Admin' }
  ];
}

function getMockOrientations() {
  return [
    { id: 1, passage_id: 1, destination_id: 1, destination_nom: 'Urgences', date_orientation: new Date().toISOString(), technicien_nom: 'Admin' }
  ];
}

function getMockDestinations() {
  return [
    { id: 1, nom: 'Urgences', description: 'Service des urgences' },
    { id: 2, nom: 'Cardiologie', description: 'Unité cardiaque' },
    { id: 3, nom: 'Réanimation', description: 'Soins intensifs' },
    { id: 4, nom: 'Pédiatrie', description: 'Enfants' },
    { id: 5, nom: 'Bloc opératoire', description: 'Chirurgie' },
    { id: 6, nom: 'Hospitalisation', description: 'Salles de soins' },
    { id: 7, nom: 'Retour à domicile', description: 'Sortie' },
    { id: 8, nom: 'Transfert', description: 'Autre hôpital' }
  ];
}

function getMockTechnicians() {
  return [
    { id: 1, nom: 'Administrateur', prenom: 'Système', matricule: 'ADM001', service: 'Informatique', nom_utilisateur: 'admin', role: 'admin', date_creation: new Date().toISOString() }
  ];
}

function getMockHistoryData(id) {
  return {
    patient: getMockPatients().find(p => p.id === id) || getMockPatients()[0],
    passages: [
      {
        passage: getMockPassages()[0],
        vitals: getMockVitals(),
        treatments: getMockTreatments(),
        orientation: getMockOrientations()[0]
      }
    ]
  };
}

function getMockAdvancedStats() {
  return {
    total_patients: 12,
    total_passages: 18,
    passages_this_month: 15,
    priority_high_percent: 22.0,
    priority_high: 4,
    priority_medium: 6,
    priority_normal: 8,
    passages_by_day: [
      { date: '2026-08-20', count: 2 },
      { date: '2026-08-21', count: 4 },
      { date: '2026-08-22', count: 1 },
      { date: '2026-08-23', count: 3 },
      { date: '2026-08-24', count: 5 },
      { date: '2026-08-25', count: 2 },
      { date: '2026-08-26', count: 6 }
    ],
    destinations: [
      { destination: 'Urgences', count: 8 },
      { destination: 'Cardiologie', count: 4 },
      { destination: 'Hospitalisation', count: 3 },
      { destination: 'Retour à domicile', count: 3 }
    ],
    origins: [
      { origine: 'Alger', count: 7 },
      { origine: 'Oran', count: 3 },
      { origine: 'Constantine', count: 2 }
    ]
  };
}

// ==========================================================================
// 12. Module Paramètres & Sauvegarde SQLite
// ==========================================================================
function initSettingsModule() {
  // Chargement automatique quand la vue est activée via la navigation
  const settingsNavBtn = document.querySelector('[data-view="settings"]');
  if (settingsNavBtn) {
    settingsNavBtn.addEventListener('click', () => {
      loadSettingsView();
    });
  }

  // Bouton Sauvegarder Maintenant
  document.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'btn-create-backup') {
      runCreateBackup();
    }
    if (e.target && e.target.id === 'btn-refresh-backups') {
      loadBackupsList();
    }
  });
}

async function loadSettingsView() {
  await loadDatabasePath();
  await loadBackupsList();
}

async function loadDatabasePath() {
  const el = document.getElementById('db-path-display');
  if (!el) return;

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      const path = await window.__TAURI__.invoke('get_database_path');
      el.innerHTML = `<code>${escapeHTML(path)}</code>`;
    } else {
      el.innerHTML = `<code>Mode navigateur — hopital.db géré par Tauri Desktop uniquement</code>`;
    }
  } catch (err) {
    el.innerHTML = `<code class="text-muted">Impossible de récupérer le chemin: ${err}</code>`;
  }
}

async function runCreateBackup() {
  const btn = document.getElementById('btn-create-backup');
  if (btn) {
    btn.textContent = '⏳ Sauvegarde en cours...';
    btn.disabled = true;
  }

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      const result = await window.__TAURI__.invoke('create_backup');
      showToast(`✅ Sauvegarde créée: ${result.filename} (${formatFileSize(result.size_bytes)})`, 'success');
      await loadBackupsList();
    } else {
      showToast('ℹ️ Sauvegarde disponible uniquement dans l\'application Tauri Desktop.', 'warning');
    }
  } catch (err) {
    showToast(`❌ Erreur lors de la sauvegarde: ${err}`, 'error');
  } finally {
    if (btn) {
      btn.textContent = '💾 Sauvegarder Maintenant';
      btn.disabled = false;
    }
  }
}

async function loadBackupsList() {
  const container = document.getElementById('backups-list-container');
  if (!container) return;

  try {
    let backups = [];
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      backups = await window.__TAURI__.invoke('list_backups');
    } else {
      // Mode navigateur: liste simulée
      backups = [
        { filename: 'hopital_backup_20260826_180000.db', path: '/mock/path', size_bytes: 204800, modified: '26/08/2026 à 18:00' },
        { filename: 'hopital_backup_20260825_120000.db', path: '/mock/path2', size_bytes: 196608, modified: '25/08/2026 à 12:00' },
      ];
    }

    if (backups.length === 0) {
      container.innerHTML = `
        <div class="text-center py-4 text-muted">
          <div style="font-size: 2.5rem; margin-bottom: 0.75rem;">💾</div>
          <p>Aucune sauvegarde disponible.<br>Cliquez sur <strong>"Sauvegarder Maintenant"</strong> pour créer votre première sauvegarde.</p>
        </div>
      `;
      return;
    }

    const tableHTML = `
      <div class="table-responsive">
        <table class="backups-table">
          <thead>
            <tr>
              <th>Nom du fichier</th>
              <th>Date</th>
              <th>Taille</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${backups.map(b => `
              <tr>
                <td><span class="backup-filename">📁 ${escapeHTML(b.filename)}</span></td>
                <td>${escapeHTML(b.modified)}</td>
                <td><span class="backup-size">${formatFileSize(b.size_bytes)}</span></td>
                <td class="text-right">
                  <button class="btn btn-sm btn-outline btn-restore-backup" 
                    data-path="${escapeHTML(b.path)}" 
                    data-name="${escapeHTML(b.filename)}"
                    title="Restaurer cette sauvegarde">
                    🔄 Restaurer
                  </button>
                  <button class="btn-icon btn-delete-backup" 
                    data-path="${escapeHTML(b.path)}"
                    data-name="${escapeHTML(b.filename)}"
                    title="Supprimer">
                    🗑️
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    container.innerHTML = tableHTML;

    // Event listeners restauration
    container.querySelectorAll('.btn-restore-backup').forEach(btn => {
      btn.addEventListener('click', () => {
        confirmRestoreBackup(btn.getAttribute('data-path'), btn.getAttribute('data-name'));
      });
    });

    // Event listeners suppression
    container.querySelectorAll('.btn-delete-backup').forEach(btn => {
      btn.addEventListener('click', () => {
        confirmDeleteBackup(btn.getAttribute('data-path'), btn.getAttribute('data-name'));
      });
    });

  } catch (err) {
    container.innerHTML = `<p class="text-center py-4 text-danger">Erreur: ${err}</p>`;
  }
}

function confirmRestoreBackup(backupPath, backupName) {
  const html = `
    <div class="confirm-dialog">
      <div class="restore-info-banner mb-4">
        <span>⚠️</span>
        <p>
          Vous allez restaurer la base de données depuis:<br>
          <strong>${escapeHTML(backupName)}</strong><br><br>
          Une <strong>sauvegarde de sécurité automatique</strong> sera créée avant la restauration.
          L'application devra être <strong>relancée</strong> après la restauration pour que les changements soient pris en compte.
        </p>
      </div>
      <div class="form-actions">
        <button class="btn btn-outline" id="cancel-restore">Annuler</button>
        <button class="btn btn-danger" id="confirm-restore">⚠️ Oui, Restaurer</button>
      </div>
    </div>
  `;

  openModal('Confirmation de Restauration', html);
  document.getElementById('cancel-restore')?.addEventListener('click', closeModal);
  document.getElementById('confirm-restore')?.addEventListener('click', async () => {
    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('restore_backup', { backupPath });
        closeModal();
        showToast('✅ Base restaurée ! Veuillez relancer l\'application.', 'success');
      } else {
        closeModal();
        showToast('ℹ️ Restauration disponible uniquement dans Tauri Desktop.', 'warning');
      }
    } catch (err) {
      showToast(`❌ Erreur lors de la restauration: ${err}`, 'error');
    }
  });
}

function confirmDeleteBackup(backupPath, backupName) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Supprimer définitivement la sauvegarde:<br><strong>${escapeHTML(backupName)}</strong> ?</p>
      <div class="form-actions">
        <button class="btn btn-outline" id="cancel-delete-backup">Annuler</button>
        <button class="btn btn-danger" id="confirm-delete-backup">🗑️ Supprimer</button>
      </div>
    </div>
  `;

  openModal('Supprimer une Sauvegarde', html);
  document.getElementById('cancel-delete-backup')?.addEventListener('click', closeModal);
  document.getElementById('confirm-delete-backup')?.addEventListener('click', async () => {
    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('delete_backup', { backupPath });
      }
      closeModal();
      showToast(`Sauvegarde ${backupName} supprimée.`, 'warning');
      await loadBackupsList();
    } catch (err) {
      showToast(`❌ Erreur: ${err}`, 'error');
    }
  });
}

function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}
