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
let currentMedecinsList = [];

// Helpers de persistance locale autonome (Mode Navigateur / Fallback)
function getStorage(key, defaultVal) {
  try {
    const val = localStorage.getItem('gp_' + key);
    return val ? JSON.parse(val) : defaultVal;
  } catch (e) {
    return defaultVal;
  }
}

function setStorage(key, val) {
  try {
    localStorage.setItem('gp_' + key, JSON.stringify(val));
  } catch (e) {
    console.error("Storage write error:", e);
  }
}

// ==========================================================================
// 1. Initialisation au chargement du DOM
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initDateDisplay();
  initTheme();
  initSearch();
  initTauriBridge();
  initAuthModule();
  initPatientsModule();
  initPassagesModule();
  initVitalsModule();
  initTreatmentsModule();
  initOrientationsModule();
  initTechniciansModule();
  initMedecinsModule();
  initStatsModule();
  initSettingsModule();

  console.log("MDcare App Ready!");
});

// ==========================================================================
// 2. Navigation SPA & Interactivité de base
// ==========================================================================
function initNavigation() {
  const navItems = document.querySelectorAll('.sidebar-menu .nav-item');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const viewTarget = item.getAttribute('data-view');
      if (viewTarget) navigateToView(viewTarget);
    });
  });

  const dashQuickBtn = document.getElementById('btn-quick-backup-dash');
  if (dashQuickBtn) {
    dashQuickBtn.addEventListener('click', () => {
      navigateToView('settings');
    });
  }
}

function initTheme() {
  const themeSelect = document.getElementById('theme-select');
  const themeOptions = document.querySelectorAll('[data-theme-choice]');
  const savedTheme = getStorage('theme', 'ocean');
  const validThemes = ['ocean', 'forest', 'rose', 'night', 'sand', 'sunset', 'mint', 'slate', 'contrast', 'lavender'];
  const theme = validThemes.includes(savedTheme) ? savedTheme : 'ocean';

  const applyTheme = (selectedTheme) => {
    document.documentElement.dataset.theme = selectedTheme;
    setStorage('theme', selectedTheme);
    if (themeSelect) themeSelect.value = selectedTheme;
    themeOptions.forEach(option => {
      option.classList.toggle('active', option.dataset.themeChoice === selectedTheme);
    });
  };

  applyTheme(theme);
  if (themeSelect) themeSelect.addEventListener('change', (event) => {
    const selectedTheme = validThemes.includes(event.target.value) ? event.target.value : 'ocean';
    applyTheme(selectedTheme);
  });
  themeOptions.forEach(option => option.addEventListener('click', () => {
    const selectedTheme = validThemes.includes(option.dataset.themeChoice) ? option.dataset.themeChoice : 'ocean';
    applyTheme(selectedTheme);
  }));
}

function navigateToView(viewTarget) {
  const navItems = document.querySelectorAll('.sidebar-menu .nav-item');
  const viewPanels = document.querySelectorAll('.view-panel');

  navItems.forEach(i => i.classList.remove('active'));
  viewPanels.forEach(p => p.classList.remove('active'));

  const targetItem = document.querySelector(`.sidebar-menu .nav-item[data-view="${viewTarget}"]`);
  if (targetItem) targetItem.classList.add('active');

  const targetPanel = document.getElementById(`${viewTarget}-view`);
  if (targetPanel) {
    targetPanel.classList.add('active');
    if (viewTarget === 'patients') {
      loadPatients();
    }
    if (viewTarget === 'stats') {
      loadAdvancedStats();
    }
    if (viewTarget === 'settings') {
      loadSettingsView();
    }
  }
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

  const passwordToggle = document.getElementById('toggle-login-password');
  if (passwordToggle) passwordToggle.addEventListener('click', () => {
    const passwordInput = document.getElementById('login-password');
    if (!passwordInput) return;
    const visible = passwordInput.type === 'text';
    passwordInput.type = visible ? 'password' : 'text';
    passwordToggle.textContent = visible ? '◉' : '◌';
    passwordToggle.setAttribute('aria-label', visible ? 'Afficher le mot de passe' : 'Masquer le mot de passe');
  });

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
      user = await window.__TAURI__.invoke('login', {
        nomUtilisateur: username,
        nom_utilisateur: username,
        motDePasse: password,
        mot_de_passe: password
      });
    } else {
      if (username.toLowerCase() === 'admin' && password === 'admin123') {
        user = { id: 1, nom: 'DAOUDI', prenom: 'Mohamed', role: 'admin', nom_utilisateur: 'admin' };
      } else {
        const storedTechs = getStorage('technicians', getMockTechnicians());
        const found = storedTechs.find(t => t.nom_utilisateur === username);
        if (found) {
          user = found;
        } else {
          throw new Error("Nom d'utilisateur ou mot de passe incorrect.");
        }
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
// 4. Module Patients (CRUD Complet)
// ==========================================================================
function initPatientsModule() {
  const addBtn = document.getElementById('btn-open-add-patient');
  if (addBtn) addBtn.addEventListener('click', openAddPatientModal);

  const searchInput = document.getElementById('patient-search-input');
  const genderFilter = document.getElementById('patient-gender-filter');
  const sortFilter = document.getElementById('patient-sort-filter');

  let timer;
  const triggerReload = () => {
    loadPatients(searchInput ? searchInput.value : '');
  };

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(triggerReload, 250);
    });
  }

  if (genderFilter) genderFilter.addEventListener('change', triggerReload);
  if (sortFilter) sortFilter.addEventListener('change', triggerReload);

  loadPatients();
}

function getAvatarInitials(nom, prenom) {
  const n = (nom || '').charAt(0).toUpperCase();
  const p = (prenom || '').charAt(0).toUpperCase();
  return n + p;
}

function getAvatarColor(id) {
  const colors = [
    ['#6366f1', '#4338ca'], ['#0ea5e9', '#0369a1'], ['#10b981', '#047857'],
    ['#f59e0b', '#b45309'], ['#ec4899', '#9d174d'], ['#8b5cf6', '#6d28d9'],
    ['#14b8a6', '#0f766e'], ['#ef4444', '#b91c1c']
  ];
  const pair = colors[(id || 0) % colors.length];
  return `background: linear-gradient(135deg, ${pair[0]}, ${pair[1]});`;
}

async function loadPatients(search = '') {
  const grid = document.getElementById('patients-cards-grid');
  const countBadge = document.getElementById('patient-count-badge');
  const genderFilter = document.getElementById('patient-gender-filter');
  const sortFilter = document.getElementById('patient-sort-filter');
  if (!grid) return;

  grid.innerHTML = `
    <div class="patients-cards-loading">
      <div class="loading-spinner"></div>
      <p>Chargement des patients...</p>
    </div>`;

  try {
    let list = [];
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      list = await window.__TAURI__.invoke('get_patients', { search: search || null });
    } else {
      const stored = getStorage('patients', []);
      list = stored.filter(p =>
        !search ||
        (p.nom && p.nom.toLowerCase().includes(search.toLowerCase())) ||
        (p.prenom && p.prenom.toLowerCase().includes(search.toLowerCase())) ||
        (p.numero_dossier && p.numero_dossier.toLowerCase().includes(search.toLowerCase())) ||
        (p.telephone && p.telephone.toLowerCase().includes(search.toLowerCase()))
      );
    }

    // Filtre par genre
    const selectedGender = genderFilter ? genderFilter.value : 'ALL';
    if (selectedGender && selectedGender !== 'ALL') {
      list = list.filter(p => p.sexe === selectedGender);
    }

    // Tri
    const sortVal = sortFilter ? sortFilter.value : 'recent';
    if (sortVal === 'name_asc') {
      list.sort((a, b) => (a.nom || '').localeCompare(b.nom || ''));
    } else if (sortVal === 'name_desc') {
      list.sort((a, b) => (b.nom || '').localeCompare(a.nom || ''));
    } else if (sortVal === 'age_asc') {
      list.sort((a, b) => (a.age || 0) - (b.age || 0));
    } else if (sortVal === 'age_desc') {
      list.sort((a, b) => (b.age || 0) - (a.age || 0));
    } else {
      list.sort((a, b) => (b.id || 0) - (a.id || 0));
    }

    currentPatientsList = list;
    if (countBadge) countBadge.textContent = `${currentPatientsList.length} Patient(s)`;
    renderPatientsCards(currentPatientsList);
  } catch (err) {
    console.error('Erreur chargement patients:', err);
    grid.innerHTML = `<div class="patients-empty-state"><span class="empty-icon">⚠️</span><p>Erreur: ${err}</p></div>`;
  }
}

function renderPatientsCards(patients) {
  const grid = document.getElementById('patients-cards-grid');
  if (!grid) return;

  if (patients.length === 0) {
    grid.innerHTML = `
      <div class="patients-empty-state">
        <span class="empty-icon">👤</span>
        <h3>Aucun patient trouvé</h3>
        <p>Essayez de modifier vos critères de recherche ou ajoutez un nouveau patient.</p>
      </div>`;
    return;
  }

  grid.innerHTML = patients.map(p => `
    <div class="patient-card" data-id="${p.id}">
      <div class="patient-card-header">
        <div class="patient-avatar" style="${getAvatarColor(p.id)}">${getAvatarInitials(p.nom, p.prenom)}</div>
        <div class="patient-card-title">
          <span class="patient-dossier-badge">${escapeHTML(p.numero_dossier)}</span>
          <h3 class="patient-fullname">${escapeHTML(p.nom.toUpperCase())} <span>${escapeHTML(p.prenom)}</span></h3>
        </div>
        <div class="patient-header-badges">
          <span class="patient-age-pill">${p.age ?? '—'} ans</span>
          <div class="patient-sex-badge ${p.sexe === 'M' ? 'male' : p.sexe === 'F' ? 'female' : 'autre'}">
            ${p.sexe === 'M' ? '👨 M' : p.sexe === 'F' ? '👩 F' : '👤'}
          </div>
        </div>
      </div>

      <div class="patient-card-body">
        <div class="patient-info-row">
          <span class="patient-info-icon">⏱️</span>
          <span class="patient-info-label">Entrée</span>
          <span class="patient-info-value">${p.date_entree ? formatDateTime(p.date_entree) : '—'}</span>
        </div>
        <div class="patient-info-row">
          <span class="patient-info-icon">📍</span>
          <span class="patient-info-label">Origine</span>
          <span class="patient-info-value">${escapeHTML(p.origine)}</span>
        </div>
        <div class="patient-info-row">
          <span class="patient-info-icon">🩺</span>
          <span class="patient-info-label">Motif</span>
          <span class="patient-info-value">${escapeHTML(p.motif_entree || '—')}</span>
        </div>
      </div>

      <div class="patient-card-actions">
        <button class="pcard-btn pcard-btn-history" title="Historique médical" data-id="${p.id}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="10"/></svg>
          Historique
        </button>
        <button class="pcard-btn pcard-btn-visit" title="Nouveau passage" data-id="${p.id}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Passage
        </button>
        <button class="pcard-btn pcard-btn-edit" title="Modifier" data-id="${p.id}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button class="pcard-btn pcard-btn-delete" title="Supprimer" data-id="${p.id}" data-name="${escapeHTML(p.nom)} ${escapeHTML(p.prenom)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
        </button>
      </div>
    </div>
  `).join('');

  grid.querySelectorAll('.pcard-btn-history').forEach(btn => {
    btn.addEventListener('click', () => openPatientHistoryModal(parseInt(btn.getAttribute('data-id'), 10)));
  });
  grid.querySelectorAll('.pcard-btn-visit').forEach(btn => {
    btn.addEventListener('click', () => openAddPassageModal(parseInt(btn.getAttribute('data-id'), 10)));
  });
  grid.querySelectorAll('.pcard-btn-edit').forEach(btn => {
    btn.addEventListener('click', () => openEditPatientModal(parseInt(btn.getAttribute('data-id'), 10)));
  });
  grid.querySelectorAll('.pcard-btn-delete').forEach(btn => {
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
        <input type="text" id="patient-nom" required placeholder="Ex: DAOUDI">
      </div>
      <div class="form-group">
        <label>Prénom <span class="required">*</span></label>
        <input type="text" id="patient-prenom" required placeholder="Ex: Mohamed">
      </div>
      <div class="form-group">
        <label>Âge <span class="required">*</span></label>
        <input type="number" id="patient-age" required min="0" max="130" placeholder="Ex: 42">
      </div>
      <div class="form-group">
        <label>Sexe <span class="required">*</span></label>
        <select id="patient-sexe" required>
          <option value="M" selected>Masculin (M)</option>
          <option value="F">Féminin (F)</option>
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
      <div class="form-group form-full">
        <label>CIN <span class="text-muted">(optionnel)</span></label>
        <input type="text" id="patient-cin" maxlength="20" placeholder="Ex: 12345678">
      </div>
      <div class="form-actions form-full">
        <button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button>
        <button type="submit" class="btn btn-primary">Enregistrer le Patient</button>
      </div>
    </form>
  `;

  openModal("Enregistrer un Nouveau Patient", html);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('form-patient')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom = document.getElementById('patient-nom').value.trim();
    const prenom = document.getElementById('patient-prenom').value.trim();
    const age = parseInt(document.getElementById('patient-age').value, 10);
    const sexe = document.getElementById('patient-sexe').value;
    const origine = document.getElementById('patient-origine').value.trim();
    const telephone = document.getElementById('patient-telephone').value.trim() || null;
    const cin = document.getElementById('patient-cin').value.trim() || null;
    const numero_dossier = document.getElementById('patient-num-dossier').value.trim() || null;

    try {
      const normalizedPhone = telephone ? telephone.replace(/[\s\-+]/g, '') : '';
      const normalizedCin = cin ? cin.replace(/[\s\-]/g, '').toLowerCase() : '';
      const duplicate = currentPatientsList.find(patient => {
        const patientCin = (patient.cin || '').replace(/[\s\-]/g, '').toLowerCase();
        if (normalizedCin && patientCin) return normalizedCin === patientCin;
        const sameName = (patient.nom || '').trim().toLowerCase() === nom.toLowerCase()
          && (patient.prenom || '').trim().toLowerCase() === prenom.toLowerCase();
        if (!sameName) return false;
        if (!normalizedPhone) return true;
        return (patient.telephone || '').replace(/[\s\-+]/g, '') === normalizedPhone;
      });
      if (duplicate) {
        const decision = await confirmExistingPatient(duplicate);
        if (decision === 'open') {
          closeModal();
          await goToPatientCard(duplicate.id);
          return;
        }
      }
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_patient', {
          nom,
          prenom,
          dateNaissance: '1900-01-01',
          date_naissance: '1900-01-01',
          age,
          sexe,
          origine,
          telephone,
          cin,
          numeroDossier: numero_dossier,
          numero_dossier: numero_dossier
        });
      } else {
        const stored = getStorage('patients', []);
        const newP = {
          id: Date.now(),
          numero_dossier: numero_dossier || `PAT-2026-${String(stored.length + 1).padStart(4, '0')}`,
          nom,
          prenom,
          date_naissance: '1900-01-01',
          age,
          sexe,
          origine,
          telephone,
          cin,
          date_creation: new Date().toISOString()
        };
        stored.unshift(newP);
        setStorage('patients', stored);
        currentPatientsList = stored;
      }
      closeModal();
      showToast(`Patient ${nom.toUpperCase()} ${prenom} enregistré avec succès !`, "success");
      loadPatients();
    } catch (err) {
      console.error("Erreur création patient:", err);
      const errMsg = typeof err === 'string' ? err : err.message || JSON.stringify(err);
      showToast(`Erreur lors de l'enregistrement: ${errMsg}`, "error");
    }
  });
}

function confirmExistingPatient(patient) {
  return new Promise(resolve => {
    const patientDetails = `<strong>${escapeHTML(patient.nom)} ${escapeHTML(patient.prenom)}</strong> (${escapeHTML(patient.numero_dossier)}) — ${patient.age ?? 'Âge non renseigné'} ans${patient.cin ? ` — CIN : ${escapeHTML(patient.cin)}` : ''}`;
    openModal('Patient déjà enregistré', `<div class="confirm-dialog"><p>Un patient correspondant existe déjà : ${patientDetails}.</p><p class="text-muted">Voulez-vous aller à sa carte pour créer un passage, ou continuer une nouvelle inscription ?</p><div class="form-actions"><button class="btn btn-outline" id="duplicate-continue">Continuer l'inscription</button><button class="btn btn-primary" id="duplicate-open">Aller à sa fiche</button></div></div>`);
    document.getElementById('duplicate-continue')?.addEventListener('click', () => { closeModal(); resolve('continue'); });
    document.getElementById('duplicate-open')?.addEventListener('click', () => { closeModal(); resolve('open'); });
  });
}

async function goToPatientCard(patientId) {
  navigateToView('patients');
  await loadPatients();
  requestAnimationFrame(() => {
    const card = document.querySelector(`.patient-card[data-id="${patientId}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('patient-card-highlight');
    setTimeout(() => card.classList.remove('patient-card-highlight'), 2200);
  });
}

async function directExportPatientPDF(patientId) {
  try {
    let data = null;
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      data = await window.__TAURI__.invoke('get_patient_full_history', { patientId });
    } else {
      data = getFallbackHistoryData(patientId);
    }
    printPatientMedicalHistory(data);
  } catch (err) {
    showToast(`Erreur génération PDF: ${err}`, "error");
  }
}

async function openPatientHistoryModal(patientId) {
  try {
    let data = null;
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      data = await window.__TAURI__.invoke('get_patient_full_history', { patientId });
    } else {
      data = getFallbackHistoryData(patientId);
    }

    const { patient, passages } = data;
    const passagesHTML = passages.length === 0 ? `<p class="text-center py-4 text-muted">Aucun passage enregistré pour ce patient.</p>` : passages.map(item => {
      const p = item.passage;
      const vitals = item.vitals || [];
      const treatments = item.treatments || [];
      const ori = item.orientation;

      const vitalsHTML = vitals.length === 0 ? '<p class="text-muted text-xs">Aucune constante mesurée.</p>' : vitals.map(v => `
        <div class="history-sub-card">
          <div class="history-sub-title">🩺 Signes vitaux (${formatDateTime(v.date_mesure)})</div>
          <div class="history-vitals-grid">
            <span>🩸 TA: <strong>${v.ta_systolique || '—'}/${v.ta_diastolique || '—'}</strong> mmHg</span>
            <span>🌡️ Temp: <strong>${v.temperature ? `${v.temperature}°C` : '—'}</strong></span>
            <span>🫁 SpO₂: <strong>${v.spo2 ? `${v.spo2}%` : '—'}</strong></span>
            <span>❤️ FC: <strong>${v.fc ? `${v.fc} bpm` : '—'}</strong></span>
            <span>❤️🩹 ECG: <strong>${formatECGText(v.ecg)}</strong></span>
          </div>
        </div>
      `).join('');

      const treatmentsHTML = treatments.length === 0 ? '' : treatments.map(t => `
        <div class="history-sub-card">
          <div class="history-sub-title">💊 Soin Administré (${formatDateTime(t.date_administration)})</div>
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
            <p class="origin-text"><strong>Technicien:</strong> ${escapeHTML(p.technicien_nom || '—')} | <strong>Médecin:</strong> ${escapeHTML(p.medecin_nom || '—')}</p>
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
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h2>[${escapeHTML(patient.numero_dossier)}] ${escapeHTML(patient.nom.toUpperCase())} ${escapeHTML(patient.prenom)}</h2>
              <div class="patient-tags">
                <span class="badge-age">${patient.age} an(s)</span>
                <span>${formatSexe(patient.sexe)}</span>
                <span>📍 ${escapeHTML(patient.origine)}</span>
                <span>👨‍⚕️ Médecin : ${escapeHTML(passages[0]?.passage?.medecin_nom || '—')}</span>
                <span>🧑‍⚕️ Technicien : ${escapeHTML(passages[0]?.passage?.technicien_nom || '—')}</span>
              </div>
            </div>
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

function printPatientMedicalHistory(data) {
  const { patient, passages } = data;
  const printArea = document.getElementById('print-area');
  if (!printArea) return;

  const nowStr = new Date().toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });

  const passagesReportHTML = passages.length === 0 ? '<p style="padding:10px 0; color:#64748b;">Aucune consultation enregistrée.</p>' : passages.map(item => {
    const p = item.passage;
    const vitals = item.vitals || [];
    const treatments = item.treatments || [];
    const ori = item.orientation;

    const vitalsRows = vitals.map(v => `
      <tr>
        <td>${formatDateTime(v.date_mesure)}</td>
        <td>${v.ta_systolique || '—'}/${v.ta_diastolique || '—'} mmHg</td>
        <td>${v.temperature ? `${v.temperature}°C` : '—'}</td>
        <td>${v.spo2 ? `${v.spo2}%` : '—'}</td>
        <td>${v.fc ? `${v.fc} bpm` : '—'}</td>
        <td>${v.fr ? `${v.fr} c/m` : '—'}</td>
        <td>${escapeHTML(formatECGText(v.ecg))}</td>
      </tr>
    `).join('');

    const vitalsTable = vitals.length === 0 ? '<p style="font-size:9pt; color:#64748b;">Aucune constante mesurée.</p>' : `
      <table class="pdf-table">
        <thead>
          <tr>
            <th>Date & Heure</th>
            <th>TA (Sys/Dia)</th>
            <th>Temp.</th>
            <th>SpO₂</th>
            <th>FC</th>
            <th>FR</th>
            <th>ECG</th>
          </tr>
        </thead>
        <tbody>${vitalsRows}</tbody>
      </table>
    `;

    const treatmentsRows = treatments.map(t => `
      <tr>
        <td>${formatDateTime(t.date_administration)}</td>
        <td><strong>${escapeHTML(t.nom_traitement)}</strong></td>
        <td>${escapeHTML(t.dose)}</td>
        <td>${escapeHTML(t.voie_administration)}</td>
        <td>${escapeHTML(t.observation || '—')}</td>
      </tr>
    `).join('');

    const treatmentsTable = treatments.length === 0 ? '<p style="font-size:9pt; color:#64748b;">Aucun traitement administré.</p>' : `
      <table class="pdf-table">
        <thead>
          <tr>
            <th>Date & Heure</th>
            <th>Médicament / Soin</th>
            <th>Dose</th>
            <th>Voie</th>
            <th>Observations</th>
          </tr>
        </thead>
        <tbody>${treatmentsRows}</tbody>
      </table>
    `;

    const orientationText = ori ? `<strong>${escapeHTML(ori.destination_nom || '—')}</strong> (le ${formatDateTime(ori.date_orientation)}) ${ori.observation ? `— <em>${escapeHTML(ori.observation)}</em>` : ''}` : 'Non renseignée / En cours de prise en charge';

    return `
      <div class="pdf-passage-block">
        <div class="pdf-passage-header">
          <span>Consultation du ${formatDateTime(p.date_arrivee)} (Passage #${p.id})</span>
          <span>Priorité: ${escapeHTML(p.niveau_priorite)}</span>
        </div>
        <p style="margin: 4px 0 10px 0; font-size: 9.5pt;">
          <strong>Motif de consultation :</strong> ${escapeHTML(p.motif_consultation)}<br>
          <strong>Provenance :</strong> ${escapeHTML(p.origine)} | <strong>Responsable :</strong> ${escapeHTML(p.technicien_nom || 'Admin')}
        </p>

        <h4 style="margin: 8px 0 4px 0; font-size: 10pt; color: #0284c7;">Signes Vitaux & Constantes :</h4>
        ${vitalsTable}

        <h4 style="margin: 10px 0 4px 0; font-size: 10pt; color: #0284c7;">Traitements Administrés :</h4>
        ${treatmentsTable}

        <p style="margin-top: 10px; font-size: 9.5pt; background: #f8fafc; padding: 6px 10px; border-left: 3px solid #8b5cf6;">
          <strong>Orientation clinique :</strong> ${orientationText}
        </p>
      </div>
    `;
  }).join('');

  printArea.innerHTML = `
    <div class="pdf-header">
      <div class="pdf-title-block">
        <h1>HÔPITAL CENTRAL — DOSSIER PATIENT</h1>
        <p>Service d'Accueil, des Urgences & Prise en Charge Clinique</p>
      </div>
      <div class="pdf-meta-box">
        <div><strong>Date d'émission :</strong> ${nowStr}</div>
        <div><strong>Document officiel confidentiel</strong></div>
      </div>
    </div>

    <div class="pdf-patient-card">
      <div><strong>N° de Dossier :</strong> ${escapeHTML(patient.numero_dossier)}</div>
      <div><strong>Nom & Prénom :</strong> ${escapeHTML(patient.nom.toUpperCase())} ${escapeHTML(patient.prenom)}</div>
      <div><strong>Date de Naissance :</strong> ${formatDate(patient.date_naissance)} (${patient.age} an(s))</div>
      <div><strong>Sexe :</strong> ${patient.sexe === 'M' ? 'Masculin' : 'Féminin'}</div>
      <div><strong>Origine / Ville :</strong> ${escapeHTML(patient.origine)}</div>
      <div><strong>Téléphone :</strong> ${patient.telephone ? escapeHTML(patient.telephone) : 'Non renseigné'}</div>
    </div>

    <div class="pdf-section">
      <h2>Historique des Prises en Charge & Passages</h2>
      ${passagesReportHTML}
    </div>

    <div class="pdf-signatures">
      <div class="pdf-sign-box">
        Visa du Technicien d'Accueil
      </div>
      <div class="pdf-sign-box">
        Cachet & Signature du Médecin
      </div>
    </div>
  `;

  window.print();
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
        <input type="text" id="edit-patient-nom" value="${escapeHTML(patient.nom)}" required placeholder="Ex: DAOUDI">
      </div>
      <div class="form-group">
        <label>Prénom <span class="required">*</span></label>
        <input type="text" id="edit-patient-prenom" value="${escapeHTML(patient.prenom)}" required placeholder="Ex: Mohamed">
      </div>
      <div class="form-group">
        <label>Âge <span class="required">*</span></label>
        <input type="number" id="edit-patient-age" value="${patient.age ?? ''}" required min="0" max="130">
      </div>
      <div class="form-group">
        <label>Sexe <span class="required">*</span></label>
        <select id="edit-patient-sexe" required>
          <option value="M" ${patient.sexe === 'M' ? 'selected' : ''}>Masculin (M)</option>
          <option value="F" ${patient.sexe === 'F' ? 'selected' : ''}>Féminin (F)</option>
        </select>
      </div>
      <div class="form-group">
        <label>Origine / Ville <span class="required">*</span></label>
        <input type="text" id="edit-patient-origine" value="${escapeHTML(patient.origine)}" required placeholder="Ex: Alger / Oran">
      </div>
      <div class="form-group form-full">
        <label>Téléphone</label>
        <input type="tel" id="edit-patient-telephone" value="${patient.telephone ? escapeHTML(patient.telephone) : ''}">
      </div>
      <div class="form-group form-full">
        <label>CIN <span class="text-muted">(optionnel)</span></label>
        <input type="text" id="edit-patient-cin" value="${patient.cin ? escapeHTML(patient.cin) : ''}" maxlength="20">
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
    const nom = document.getElementById('edit-patient-nom').value.trim();
    const prenom = document.getElementById('edit-patient-prenom').value.trim();
    const age = parseInt(document.getElementById('edit-patient-age').value, 10);
    const sexe = document.getElementById('edit-patient-sexe').value;
    const origine = document.getElementById('edit-patient-origine').value.trim();
    const telephone = document.getElementById('edit-patient-telephone').value.trim() || null;
    const cin = document.getElementById('edit-patient-cin').value.trim() || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_patient', {
          id,
          nom,
          prenom,
          dateNaissance: '1900-01-01',
          date_naissance: '1900-01-01',
          age,
          sexe,
          origine,
          telephone,
          cin
        });
      } else {
        const stored = getStorage('patients', []);
        const idx = stored.findIndex(p => p.id === id);
        if (idx !== -1) {
          stored[idx] = {
            ...stored[idx],
            nom,
            prenom,
            date_naissance: '1900-01-01',
            age,
            sexe,
            origine,
            telephone,
            cin
          };
          setStorage('patients', stored);
          currentPatientsList = stored;
        }
      }
      closeModal();
      showToast("Fiche patient mise à jour.", "success");
      loadPatients();
    } catch (err) {
      console.error("Erreur modification patient:", err);
      const errMsg = typeof err === 'string' ? err : err.message || JSON.stringify(err);
      showToast(`Erreur modification: ${errMsg}`, "error");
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
        let stored = getStorage('patients', []);
        stored = stored.filter(p => p.id !== id);
        setStorage('patients', stored);
        currentPatientsList = stored;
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
      currentPassagesList = await window.__TAURI__.invoke('get_passages', {
        search,
        priority,
        dateFilter,
        date_filter: dateFilter
      });
    } else {
      let stored = getStorage('passages', []);
      if (priority && priority !== 'TOUS') {
        stored = stored.filter(p => p.niveau_priorite === priority);
      }
      if (search) {
        const s = search.toLowerCase();
        stored = stored.filter(p =>
          (p.patient_nom && p.patient_nom.toLowerCase().includes(s)) ||
          (p.patient_prenom && p.patient_prenom.toLowerCase().includes(s)) ||
          (p.patient_numero_dossier && p.patient_numero_dossier.toLowerCase().includes(s)) ||
          (p.motif_consultation && p.motif_consultation.toLowerCase().includes(s))
        );
      }
      currentPassagesList = stored;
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
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">Aucun passage enregistré dans la base de données.</td></tr>`;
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
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(p.technicien_nom || 'DAOUDI Mohamed')}</span></td>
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
  if (window.__TAURI__ && window.__TAURI__.invoke) {
    try {
      currentTechniciansList = await window.__TAURI__.invoke('get_technicians');
      currentMedecinsList = await window.__TAURI__.invoke('get_medecins');
    } catch (err) {
      console.error('Erreur chargement médecins/techniciens:', err);
    }
  }
  let patients = [];
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      patients = await window.__TAURI__.invoke('get_patients', { search: null });
    } else {
      patients = getStorage('patients', []);
    }
  } catch (e) {
    console.error(e);
  }

  if (patients.length === 0) {
    showToast("Veuillez d'abord enregistrer un patient !", "warning");
    openAddPatientModal();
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
        <label>Motif Principal de Consultation <span class="required">*</span></label>
        <input type="text" id="passage-motif" required placeholder="Ex: Douleur thoracique, Fièvre aiguë, Traumatisme">
      </div>

      <div class="form-group form-full">
        <label>Observations Initiales</label>
        <textarea id="passage-observation" rows="3" placeholder="Remarques et état général du patient..."></textarea>
      </div>

      <div class="form-group">
        <label>Médecin</label>
        <select id="passage-medecin">
          <option value="">-- Sélectionner --</option>
          ${currentMedecinsList.map(item => `<option value="${item.id}">${escapeHTML(item.nom)} ${escapeHTML(item.prenom)}${item.specialite ? ` — ${escapeHTML(item.specialite)}` : ''}</option>`).join('')}
        </select>
      </div>

      <div class="form-group">
        <label>Technicien <span class="required">*</span></label>
        <select id="passage-technicien" required>
          ${currentTechniciansList.map(item => `<option value="${item.id}" ${currentUserSession?.id === item.id ? 'selected' : ''}>${escapeHTML(item.nom)} ${escapeHTML(item.prenom)}</option>`).join('')}
        </select>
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
    const origine = document.getElementById('passage-origine').value.trim();
    const motif_consultation = document.getElementById('passage-motif').value.trim();
    const observation = document.getElementById('passage-observation').value.trim() || null;
    const medecin_id = parseInt(document.getElementById('passage-medecin').value, 10) || null;
    const medecin = currentMedecinsList.find(item => item.id === medecin_id);
    const medecin_nom = medecin ? `${medecin.nom} ${medecin.prenom}` : null;
    const technicien_id = parseInt(document.getElementById('passage-technicien').value, 10) || 1;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_passage', {
          patientId: patient_id,
          patient_id: patient_id,
          origine,
          motifConsultation: motif_consultation,
          motif_consultation: motif_consultation,
          niveauPriorite: niveau_priorite,
          niveau_priorite: niveau_priorite,
          observation,
          technicienId: technicien_id,
          technicien_id: technicien_id,
          medecinNom: medecin_nom,
          medecin_nom,
          medecinId: medecin_id,
          medecin_id
        });
      } else {
        const p = patients.find(x => x.id === patient_id);
        const stored = getStorage('passages', []);
        const newPassage = {
          id: Date.now(),
          patient_id,
          patient_nom: p?.nom || '',
          patient_prenom: p?.prenom || '',
          patient_numero_dossier: p?.numero_dossier || '',
          date_arrivee: new Date().toISOString(),
          origine,
          motif_consultation,
          niveau_priorite,
          observation,
          medecin_nom,
          technicien_nom: currentTechniciansList.find(item => item.id === technicien_id)?.nom || 'Admin',
          technicien_nom: (currentUserSession ? `${currentUserSession.nom} ${currentUserSession.prenom}` : 'DAOUDI Mohamed')
        };
        stored.unshift(newPassage);
        setStorage('passages', stored);
        currentPassagesList = stored;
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
    const origine = document.getElementById('edit-passage-origine').value.trim();
    const motif_consultation = document.getElementById('edit-passage-motif').value.trim();
    const observation = document.getElementById('edit-passage-observation').value.trim() || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_passage', {
          id,
          origine,
          motifConsultation: motif_consultation,
          motif_consultation,
          niveauPriorite: niveau_priorite,
          niveau_priorite,
          observation
        });
      } else {
        const stored = getStorage('passages', []);
        const idx = stored.findIndex(p => p.id === id);
        if (idx !== -1) {
          stored[idx] = { ...stored[idx], niveau_priorite, origine, motif_consultation, observation };
          setStorage('passages', stored);
          currentPassagesList = stored;
        }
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
      <p class="mb-4">Voulez-vous supprimer ce passage et tout son suivi associé ?</p>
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
        let stored = getStorage('passages', []);
        stored = stored.filter(p => p.id !== id);
        setStorage('passages', stored);
        currentPassagesList = stored;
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
      const storedPassages = getStorage('passages', []);
      const storedPatients = getStorage('patients', []);
      const high = storedPassages.filter(p => p.niveau_priorite === 'HAUTE').length;
      const medium = storedPassages.filter(p => p.niveau_priorite === 'MOYENNE').length;
      const normal = storedPassages.filter(p => p.niveau_priorite === 'NORMALE').length;
      stats = {
        patients_today: storedPatients.length,
        passages_today: storedPassages.length,
        priority_high: high,
        priority_medium: medium,
        priority_normal: normal,
        pending_orientation: Math.max(0, storedPassages.length - getStorage('orientations', []).length)
      };
    }

    document.getElementById('dash-stat-patients-today').textContent = stats.patients_today ?? stats.today_patients ?? 0;
    document.getElementById('dash-stat-passages-today').textContent = stats.passages_today ?? stats.today_passages ?? 0;
    document.getElementById('dash-stat-priority-high').textContent = stats.priority_high;
    document.getElementById('dash-stat-pending-orientation').textContent = stats.pending_orientation;

    const total = (stats.priority_high + stats.priority_medium + stats.priority_normal) || 1;
    document.getElementById('count-high').textContent = stats.priority_high;
    document.getElementById('count-medium').textContent = stats.priority_medium;
    document.getElementById('count-normal').textContent = stats.priority_normal;

    document.getElementById('bar-high').style.width = stats.priority_high > 0 ? `${(stats.priority_high / total) * 100}%` : '0%';
    document.getElementById('bar-medium').style.width = stats.priority_medium > 0 ? `${(stats.priority_medium / total) * 100}%` : '0%';
    document.getElementById('bar-normal').style.width = stats.priority_normal > 0 ? `${(stats.priority_normal / total) * 100}%` : '0%';

    renderDashboardTable(currentPassagesList.slice(0, 5));
  } catch (err) {
    console.error('Erreur rafraîchissement dashboard:', err);
  }
}

function renderDashboardTable(list) {
  const tbody = document.getElementById('dash-passages-tbody');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">Aucun passage enregistré aujourd'hui.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(p => `
    <tr>
      <td>${formatTime(p.date_arrivee)}</td>
      <td><span class="badge-dossier">${escapeHTML(p.patient_numero_dossier || '—')}</span></td>
      <td><strong>${escapeHTML((p.patient_nom || '').toUpperCase())}</strong> ${escapeHTML(p.patient_prenom || '')}</td>
      <td><span class="badge-priority ${p.niveau_priorite.toLowerCase()}">${p.niveau_priorite}</span></td>
      <td>${escapeHTML(p.motif_consultation)}</td>
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(p.technicien_nom || 'DAOUDI Mohamed')}</span></td>
    </tr>
  `).join('');
}

// ==========================================================================
// 6. Module Signes Vitaux (CRUD)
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
      currentVitalsList = getStorage('vitals', []);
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
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(v.technicien_nom || 'DAOUDI Mohamed')}</span></td>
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
      passages = await window.__TAURI__.invoke('get_passages', { search: null, priority: null, dateFilter: null, date_filter: null });
    } else {
      passages = getStorage('passages', []);
    }
  } catch (e) {
    console.error(e);
  }

  if (passages.length === 0) {
    showToast("Veuillez d'abord enregistrer un passage !", "warning");
    openAddPassageModal();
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
          <option value="NON_REALISE" selected>⚪ Non réalisé</option>
          <option value="NORMAL">🟢 Normal</option>
          <option value="ANORMAL">🔴 Anormal</option>
        </select>
      </div>

      <div class="form-group form-full">
        <label>Observations / Notes Cliniques</label>
        <textarea id="vital-observation" rows="2" placeholder="Notes complémentaires..."></textarea>
      </div>

      <div class="form-group form-full">
        <label>Examens complémentaires</label>
        <textarea id="vital-examens" rows="2" placeholder="Radio, bilan, scanner..."></textarea>
      </div>

      <div class="form-group form-full">
        <label>GAD</label>
        <input type="text" id="vital-gad" placeholder="Résultat ou observation GAD">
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
    const observation = document.getElementById('vital-observation').value.trim() || null;
    const examens_complementaires = document.getElementById('vital-examens').value.trim() || null;
    const gad = document.getElementById('vital-gad').value.trim() || null;
    const technicien_id = (currentUserSession && currentUserSession.id) ? currentUserSession.id : 1;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_vitals', {
          passageId: passage_id,
          passage_id,
          taSystolique: ta_sys,
          ta_systolique: ta_sys,
          taDiastolique: ta_dia,
          ta_diastolique: ta_dia,
          temperature: temp,
          spo2,
          fc,
          fr,
          ecg,
          observation,
          examensComplementaires: examens_complementaires,
          gad,
          technicienId: technicien_id,
          technicien_id
        });
      } else {
        const stored = getStorage('vitals', []);
        stored.unshift({
          id: Date.now(),
          passage_id,
          ta_systolique: ta_sys,
          ta_diastolique: ta_dia,
          temperature: temp,
          spo2,
          fc,
          fr,
          ecg,
          observation,
          date_mesure: new Date().toISOString(),
          technicien_nom: (currentUserSession ? `${currentUserSession.nom} ${currentUserSession.prenom}` : 'DAOUDI Mohamed')
        });
        setStorage('vitals', stored);
        currentVitalsList = stored;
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
        let stored = getStorage('vitals', []);
        stored = stored.filter(v => v.id !== id);
        setStorage('vitals', stored);
        currentVitalsList = stored;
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
// 7. Module Traitements (CRUD)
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
      currentTreatmentsList = getStorage('treatments', []);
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
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(t.technicien_nom || 'DAOUDI Mohamed')}</span></td>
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
      passages = await window.__TAURI__.invoke('get_passages', { search: null, priority: null, dateFilter: null, date_filter: null });
    } else {
      passages = getStorage('passages', []);
    }
  } catch (e) {
    console.error(e);
  }

  if (passages.length === 0) {
    showToast("Veuillez d'abord enregistrer un passage !", "warning");
    openAddPassageModal();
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

      <div class="form-group form-full">
        <label>Soins à administrer <span class="required">*</span></label>
        <textarea id="treatment-nom" required rows="3" placeholder="Un soin par ligne : pansement, injection, perfusion..."></textarea>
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
    const soins = document.getElementById('treatment-nom').value.split('\n').map(soin => soin.trim()).filter(Boolean);
    const voie_administration = document.getElementById('treatment-voie').value;
    const observation = document.getElementById('treatment-observation').value.trim() || null;
    const technicien_id = (currentUserSession && currentUserSession.id) ? currentUserSession.id : 1;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        for (const nom_traitement of soins) await window.__TAURI__.invoke('create_treatment', {
          passageId: passage_id,
          passage_id,
          nomTraitement: nom_traitement,
          nom_traitement,
          dose: '',
          voieAdministration: voie_administration,
          voie_administration,
          observation,
          technicienId: technicien_id,
          technicien_id
        });
      } else {
        const stored = getStorage('treatments', []);
        stored.unshift({
          id: Date.now(),
          passage_id,
          nom_traitement: soins.join(', '),
          dose: '',
          voie_administration,
          observation,
          date_administration: new Date().toISOString(),
          technicien_nom: (currentUserSession ? `${currentUserSession.nom} ${currentUserSession.prenom}` : 'DAOUDI Mohamed')
        });
        setStorage('treatments', stored);
        currentTreatmentsList = stored;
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
    const nom_traitement = document.getElementById('edit-treatment-nom').value.trim();
    const dose = '';
    const voie_administration = document.getElementById('edit-treatment-voie').value;
    const observation = document.getElementById('edit-treatment-observation').value.trim() || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_treatment', {
          id,
          nomTraitement: nom_traitement,
          nom_traitement,
          dose,
          voieAdministration: voie_administration,
          voie_administration,
          observation
        });
      } else {
        const stored = getStorage('treatments', []);
        const idx = stored.findIndex(t => t.id === id);
        if (idx !== -1) {
          stored[idx] = { ...stored[idx], nom_traitement, dose, voie_administration, observation };
          setStorage('treatments', stored);
          currentTreatmentsList = stored;
        }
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
        let stored = getStorage('treatments', []);
        stored = stored.filter(t => t.id !== id);
        setStorage('treatments', stored);
        currentTreatmentsList = stored;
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
// 8. Module Orientations (CRUD)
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
      currentOrientationsList = getStorage('orientations', []);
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
      <td><span class="badge-dest">${escapeHTML(o.destination_nom || 'Service')}</span></td>
      <td><span class="badge-tech">👨‍⚕️ ${escapeHTML(o.technicien_nom || 'DAOUDI Mohamed')}</span></td>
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
      passages = await window.__TAURI__.invoke('get_passages', { search: null, priority: null, dateFilter: null, date_filter: null });
      destinations = await window.__TAURI__.invoke('get_destinations');
    } else {
      passages = getStorage('passages', []);
      destinations = getMockDestinations();
    }
  } catch (e) {
    console.error(e);
  }

  if (passages.length === 0) {
    showToast("Veuillez d'abord enregistrer un passage !", "warning");
    openAddPassageModal();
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
    const observation = document.getElementById('orientation-observation').value.trim() || null;
    const technicien_id = (currentUserSession && currentUserSession.id) ? currentUserSession.id : 1;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_orientation', {
          passageId: passage_id,
          passage_id,
          destinationId: destination_id,
          destination_id,
          observation,
          technicienId: technicien_id,
          technicien_id
        });
      } else {
        const dest = destinations.find(x => x.id === destination_id);
        const stored = getStorage('orientations', []);
        stored.unshift({
          id: Date.now(),
          passage_id,
          destination_id,
          destination_nom: dest?.nom || 'Urgences',
          observation,
          date_orientation: new Date().toISOString(),
          technicien_nom: (currentUserSession ? `${currentUserSession.nom} ${currentUserSession.prenom}` : 'DAOUDI Mohamed')
        });
        setStorage('orientations', stored);
        currentOrientationsList = stored;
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
    const nom = document.getElementById('new-dest-nom').value.trim();
    const description = document.getElementById('new-dest-desc').value.trim() || null;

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
    const observation = document.getElementById('edit-orientation-observation').value.trim() || null;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_orientation', {
          id,
          destinationId: destination_id,
          destination_id,
          observation
        });
      } else {
        const stored = getStorage('orientations', []);
        const idx = stored.findIndex(o => o.id === id);
        if (idx !== -1) {
          const dest = destinations.find(x => x.id === destination_id);
          stored[idx] = { ...stored[idx], destination_id, destination_nom: dest?.nom || 'Urgences', observation };
          setStorage('orientations', stored);
          currentOrientationsList = stored;
        }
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
        let stored = getStorage('orientations', []);
        stored = stored.filter(o => o.id !== id);
        setStorage('orientations', stored);
        currentOrientationsList = stored;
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

function initMedecinsModule() {
  document.getElementById('btn-open-add-medecin')?.addEventListener('click', () => openMedecinModal());
  loadMedecins();
}

async function loadMedecins() {
  const tbody = document.getElementById('medecins-table-body');
  if (!tbody) return;
  try {
    currentMedecinsList = window.__TAURI__?.invoke ? await window.__TAURI__.invoke('get_medecins') : getStorage('medecins', []);
    tbody.innerHTML = currentMedecinsList.map(item => `<tr><td><strong>${escapeHTML(item.nom.toUpperCase())}</strong> ${escapeHTML(item.prenom)}</td><td>${escapeHTML(item.specialite)}</td><td>${formatDate(item.date_creation)}</td><td class="text-right"><button class="btn-icon btn-edit-medecin" data-id="${item.id}" title="Modifier">✏️</button><button class="btn-icon btn-delete-medecin" data-id="${item.id}" title="Supprimer">🗑️</button></td></tr>`).join('') || '<tr><td colspan="4" class="text-center py-4 text-muted">Aucun médecin.</td></tr>';
    tbody.querySelectorAll('.btn-edit-medecin').forEach(btn => btn.addEventListener('click', () => openMedecinModal(parseInt(btn.dataset.id, 10))));
    tbody.querySelectorAll('.btn-delete-medecin').forEach(btn => btn.addEventListener('click', async () => {
      const id = parseInt(btn.dataset.id, 10);
      if (window.__TAURI__?.invoke) await window.__TAURI__.invoke('delete_medecin', { id });
      else setStorage('medecins', currentMedecinsList.filter(item => item.id !== id));
      loadMedecins();
    }));
  } catch (err) { tbody.innerHTML = `<tr><td colspan="4">Erreur: ${escapeHTML(String(err))}</td></tr>`; }
}

function openMedecinModal(id = null) {
  const existing = id ? currentMedecinsList.find(item => item.id === id) : null;
  openModal(existing ? 'Modifier le médecin' : 'Nouveau médecin', `<form id="form-medecin" class="form-grid"><div class="form-group"><label>Nom</label><input id="medecin-nom" value="${existing ? escapeHTML(existing.nom) : ''}" required></div><div class="form-group"><label>Prénom</label><input id="medecin-prenom" value="${existing ? escapeHTML(existing.prenom) : ''}" required></div><div class="form-group form-full"><label>Spécialité</label><input id="medecin-specialite" value="${existing ? escapeHTML(existing.specialite) : ''}" required placeholder="Urgences, cardiologie..."></div><div class="form-actions form-full"><button type="button" class="btn btn-outline" id="modal-cancel-btn">Annuler</button><button class="btn btn-primary">${existing ? 'Mettre à jour' : 'Ajouter'}</button></div></form>`);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);
  document.getElementById('form-medecin')?.addEventListener('submit', async event => {
    event.preventDefault();
    const data = { nom: document.getElementById('medecin-nom').value.trim(), prenom: document.getElementById('medecin-prenom').value.trim(), specialite: document.getElementById('medecin-specialite').value.trim() };
    if (window.__TAURI__?.invoke) await window.__TAURI__.invoke(existing ? 'update_medecin' : 'create_medecin', existing ? { id, ...data } : data);
    else { const list = getStorage('medecins', []); if (existing) Object.assign(list.find(item => item.id === id), data); else list.push({ ...data, id: Date.now(), date_creation: new Date().toISOString() }); setStorage('medecins', list); }
    closeModal(); loadMedecins(); showToast('Médecin ajouté.', 'success');
  });
}

// ==========================================================================
// 9. Module Techniciens (CRUD)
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
      currentTechniciansList = getStorage('technicians', getMockTechnicians());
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
        <input type="text" id="tech-nom" required placeholder="Ex: DAOUDI">
      </div>
      <div class="form-group">
        <label>Prénom <span class="required">*</span></label>
        <input type="text" id="tech-prenom" required placeholder="Ex: Mohamed">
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
        <input type="text" id="tech-username" required placeholder="Ex: mdaoudi">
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
    const nom = document.getElementById('tech-nom').value.trim();
    const prenom = document.getElementById('tech-prenom').value.trim();
    const matricule = document.getElementById('tech-matricule').value.trim();
    const service = document.getElementById('tech-service').value.trim();
    const nom_utilisateur = document.getElementById('tech-username').value.trim();
    const mot_de_passe = document.getElementById('tech-password').value;
    const role = document.getElementById('tech-role').value;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('create_technician', {
          nom,
          prenom,
          matricule,
          service,
          nomUtilisateur: nom_utilisateur,
          nom_utilisateur,
          motDePasse: mot_de_passe,
          mot_de_passe,
          role
        });
      } else {
        const stored = getStorage('technicians', getMockTechnicians());
        stored.push({
          id: Date.now(),
          nom,
          prenom,
          matricule,
          service,
          nom_utilisateur,
          role,
          date_creation: new Date().toISOString()
        });
        setStorage('technicians', stored);
        currentTechniciansList = stored;
      }
      closeModal();
      showToast(`Compte ${nom_utilisateur} créé avec succès !`, "success");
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
        await window.__TAURI__.invoke('change_password', {
          id,
          nouveauMotDePasse: nouveau_mot_de_passe,
          nouveau_mot_de_passe
        });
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
        <input type="text" id="edit-tech-nom" value="${escapeHTML(tech.nom)}" required placeholder="Ex: DAOUDI">
      </div>
      <div class="form-group">
        <label>Prénom <span class="required">*</span></label>
        <input type="text" id="edit-tech-prenom" value="${escapeHTML(tech.prenom)}" required placeholder="Ex: Mohamed">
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
    const nom = document.getElementById('edit-tech-nom').value.trim();
    const prenom = document.getElementById('edit-tech-prenom').value.trim();
    const matricule = document.getElementById('edit-tech-matricule').value.trim();
    const service = document.getElementById('edit-tech-service').value.trim();
    const role = document.getElementById('edit-tech-role').value;

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        await window.__TAURI__.invoke('update_technician', { id, nom, prenom, matricule, service, role });
      } else {
        const stored = getStorage('technicians', getMockTechnicians());
        const idx = stored.findIndex(t => t.id === id);
        if (idx !== -1) {
          stored[idx] = { ...stored[idx], nom, prenom, matricule, service, role };
          setStorage('technicians', stored);
          currentTechniciansList = stored;
        }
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
        let stored = getStorage('technicians', getMockTechnicians());
        stored = stored.filter(t => t.id !== id);
        setStorage('technicians', stored);
        currentTechniciansList = stored;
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
      stats = getFallbackAdvancedStats();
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
  const total = daysList.reduce((sum, day) => sum + day.count, 0);
  const average = (total / daysList.length).toFixed(1);
  const peak = Math.max(...daysList.map(d => d.count), 0);
  const bars = daysList.map(d => {
    const height = Math.max(6, Math.round((d.count / maxVal) * 100));
    const label = d.date.slice(5).replace('-', '/');
    return `<div class="stats-column" title="${d.date}: ${d.count} passage(s)"><strong>${d.count}</strong><div class="stats-column-bar" style="height:${height}%"></div><span>${label}</span></div>`;
  }).join('');

  container.innerHTML = `<div class="stats-chart-summary"><span>Total <strong>${total}</strong></span><span>Moyenne <strong>${average}</strong></span><span>Pic <strong>${peak}</strong></span></div><div class="professional-column-chart">${bars}</div>`;
}

function renderPriorityDonutChart(high, medium, normal) {
  const container = document.getElementById('chart-priority-donut');
  if (!container) return;

  const total = high + medium + normal;
  if (total === 0) {
    container.innerHTML = `<p class="text-center py-4 text-muted">Aucun passage enregistré pour le moment.</p>`;
    return;
  }

  const highPct = Math.round((high / total) * 100);
  const mediumPct = Math.round((medium / total) * 100);
  const normalPct = 100 - highPct - mediumPct;
  const highEnd = highPct;
  const mediumEnd = highPct + mediumPct;

  container.innerHTML = `
    <div class="donut-layout">
      <div class="donut-chart" style="background: conic-gradient(#ef4444 0 ${highEnd}%, #f59e0b ${highEnd}% ${mediumEnd}%, #22c55e ${mediumEnd}% 100%)">
        <div class="donut-hole"><strong>${total}</strong><span>passages</span></div>
      </div>
      <div class="donut-legend">
        <div class="donut-legend-item"><span class="legend-dot red"></span><div><strong>Haute priorité</strong><small>${high} passage(s) · ${highPct}%</small></div></div>
        <div class="donut-legend-item"><span class="legend-dot amber"></span><div><strong>Priorité moyenne</strong><small>${medium} passage(s) · ${mediumPct}%</small></div></div>
        <div class="donut-legend-item"><span class="legend-dot green"></span><div><strong>Priorité normale</strong><small>${normal} passage(s) · ${normalPct}%</small></div></div>
      </div>
    </div>`;
}

function renderDestinationsChart(destList) {
  const container = document.getElementById('chart-destinations-bars');
  if (!container) return;

  if (destList.length === 0) {
    container.innerHTML = `<p class="text-center py-4 text-muted">Aucune orientation enregistrée.</p>`;
    return;
  }

  const total = destList.reduce((sum, item) => sum + item.count, 0);
  const colors = ['#8b5cf6', '#06b6d4', '#f97316', '#14b8a6', '#ec4899'];
  let start = 0;
  const segments = destList.map((item, index) => {
    const end = start + (item.count / total) * 100;
    const segment = `${colors[index % colors.length]} ${start}% ${end}%`;
    start = end;
    return segment;
  }).join(', ');
  const legend = destList.map((item, index) => `<div class="donut-legend-item"><span class="legend-dot" style="background:${colors[index % colors.length]}"></span><div><strong>${escapeHTML(item.destination)}</strong><small>${item.count} orientation(s) · ${Math.round(item.count / total * 100)}%</small></div></div>`).join('');
  container.innerHTML = `<div class="donut-layout"><div class="donut-chart" style="background: conic-gradient(${segments})"><div class="donut-hole"><strong>${total}</strong><span>orientations</span></div></div><div class="donut-legend">${legend}</div></div>`;
}

function renderOriginsChart(origList) {
  const container = document.getElementById('chart-origins-bars');
  if (!container) return;

  if (origList.length === 0) {
    container.innerHTML = `<p class="text-center py-4 text-muted">Aucune donnée d'origine disponible.</p>`;
    return;
  }

  const maxVal = Math.max(...origList.map(o => o.count), 1);
  const rows = [...origList].sort((a, b) => b.count - a.count).map((o, index) => {
    const pct = Math.round((o.count / maxVal) * 100);
    return `
      <div class="ranked-stat-row">
        <div class="ranked-stat-label"><span class="rank-number">${index + 1}</span><strong>${escapeHTML(o.origine)}</strong><span>${o.count} patient(s)</span>
        </div>
        <div class="ranked-stat-track">
          <div class="ranked-stat-fill" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `<div class="custom-bar-chart">${rows}</div>`;
}

// ==========================================================================
// 11. Fonctions Utilitaires
// ==========================================================================
function calculateAgeFrontend(dobStr) {
  if (!dobStr) return 0;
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
  return d.toLocaleString('fr-FR', { timeZone: 'Africa/Tunis', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatTime(str) {
  if (!str) return '—';
  const d = new Date(str);
  return d.toLocaleTimeString('fr-FR', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit' });
}

function formatSexe(sexe) {
  if (sexe === 'M') return '<span class="badge-sex m">👨 Masculin</span>';
  return '<span class="badge-sex f">👩 Féminin</span>';
}

function formatECGBadge(ecg) {
  const val = (ecg || '').toUpperCase();
  if (val === 'NORMAL') return '<span class="badge-priority normal">🟢 Normal</span>';
  if (val === 'ANORMAL') return '<span class="badge-priority high">🔴 Anormal</span>';
  return '<span class="badge-tech">⚪ Non réalisé</span>';
}

function formatECGText(ecg) {
  const val = (ecg || '').toUpperCase();
  if (val === 'NORMAL') return 'Normal';
  if (val === 'ANORMAL') return 'Anormal';
  return 'Non réalisé';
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
    {
      id: 1,
      nom: 'DAOUDI',
      prenom: 'Mohamed',
      matricule: 'ADM001',
      service: 'Administration Hospitalière',
      nom_utilisateur: 'admin',
      role: 'admin',
      date_creation: '2026-01-01'
    }
  ];
}

function getFallbackHistoryData(id) {
  const storedPatients = getStorage('patients', []);
  const patient = storedPatients.find(p => p.id === id) || {
    id,
    numero_dossier: 'PAT-2026-0001',
    nom: 'DAOUDI',
    prenom: 'Mohamed',
    date_naissance: '1990-01-01',
    age: 36,
    sexe: 'M',
    origine: 'Alger',
    telephone: '0550 12 34 56'
  };

  const storedPassages = getStorage('passages', []).filter(p => p.patient_id === id);
  const storedVitals = getStorage('vitals', []);
  const storedTreatments = getStorage('treatments', []);
  const storedOrientations = getStorage('orientations', []);

  const passages = storedPassages.map(p => ({
    passage: p,
    vitals: storedVitals.filter(v => v.passage_id === p.id),
    treatments: storedTreatments.filter(t => t.passage_id === p.id),
    orientation: storedOrientations.find(o => o.passage_id === p.id) || null
  }));

  return { patient, passages };
}

function getFallbackAdvancedStats() {
  const patients = getStorage('patients', []);
  const passages = getStorage('passages', []);
  const high = passages.filter(p => p.niveau_priorite === 'HAUTE').length;
  const medium = passages.filter(p => p.niveau_priorite === 'MOYENNE').length;
  const normal = passages.filter(p => p.niveau_priorite === 'NORMALE').length;
  const totalP = passages.length;

  return {
    total_patients: patients.length,
    total_passages: totalP,
    passages_this_month: totalP,
    priority_high_percent: totalP > 0 ? Math.round((high / totalP) * 100) : 0,
    priority_high: high,
    priority_medium: medium,
    priority_normal: normal,
    passages_by_day: [],
    destinations: [],
    origins: []
  };
}

// ==========================================================================
// 12. Module Paramètres & Sauvegarde SQLite
// ==========================================================================
function initSettingsModule() {
  const settingsNavBtn = document.querySelector('[data-view="settings"]');
  if (settingsNavBtn) {
    settingsNavBtn.addEventListener('click', () => {
      loadSettingsView();
    });
  }

  document.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'btn-create-backup') {
      runCreateBackup();
    }
    if (e.target && e.target.id === 'btn-export-backup') {
      runExportBackup();
    }
    if (e.target && e.target.id === 'btn-import-restore') {
      runImportAndRestore();
    }
    if (e.target && e.target.id === 'btn-refresh-backups') {
      loadSettingsView();
    }
  });

  const fileInput = document.getElementById('input-restore-file');
  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        const file = e.target.files[0];
        if (file.name.endsWith('.json')) {
          restoreWebJsonBackup(file);
        } else {
          showToast('Pour restaurer un fichier SQLite .db, utilisez le mode Desktop.', 'warning');
        }
        fileInput.value = '';
      }
    });
  }
}

async function loadSettingsView() {
  await loadDatabaseMetadata();
  await loadBackupsList();
}

async function loadDatabaseMetadata() {
  const pathEl = document.getElementById('db-path-display');
  const sizeEl = document.getElementById('db-meta-size');
  const modifiedEl = document.getElementById('db-meta-modified');
  const patientsEl = document.getElementById('db-meta-patients');
  const passagesEl = document.getElementById('db-meta-passages');
  const statusBadge = document.getElementById('db-status-badge');
  const execMode = document.getElementById('sys-exec-mode');

  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      if (execMode) execMode.textContent = 'Tauri Desktop (Natif)';
      const info = await window.__TAURI__.invoke('get_database_info');

      if (pathEl) pathEl.innerHTML = `<code>${escapeHTML(info.path)}</code>`;
      if (sizeEl) sizeEl.textContent = formatFileSize(info.size_bytes);
      if (modifiedEl) modifiedEl.textContent = info.modified || '—';
      if (patientsEl) patientsEl.textContent = `${info.patients_count} patient(s)`;
      if (passagesEl) passagesEl.textContent = `${info.passages_count} passage(s)`;
      if (statusBadge) {
        statusBadge.innerHTML = '<span class="dot"></span> Base Active & Intègre';
        statusBadge.className = 'status-badge success';
      }
    } else {
      if (execMode) execMode.textContent = 'Navigateur Web (LocalStorage)';
      if (pathEl) pathEl.innerHTML = `<code>Stockage Local Navigateur (gp_*)</code>`;
      const patients = getStorage('patients', []);
      const passages = getStorage('passages', []);
      if (sizeEl) sizeEl.textContent = 'Navigateur Local';
      if (modifiedEl) modifiedEl.textContent = new Date().toLocaleDateString('fr-FR');
      if (patientsEl) patientsEl.textContent = `${patients.length} patient(s)`;
      if (passagesEl) passagesEl.textContent = `${passages.length} passage(s)`;
      if (statusBadge) {
        statusBadge.innerHTML = '<span class="dot"></span> Mode Web Actif';
        statusBadge.className = 'status-badge success';
      }
    }
  } catch (err) {
    if (pathEl) pathEl.innerHTML = `<code class="text-danger">Erreur : ${escapeHTML(String(err))}</code>`;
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
      showToast(`✅ Sauvegarde créée avec succès : ${result.filename} (${formatFileSize(result.size_bytes)})`, 'success');
      await loadBackupsList();
      await loadDatabaseMetadata();
    } else {
      exportWebJsonBackup();
    }
  } catch (err) {
    showToast(`❌ Erreur lors de la sauvegarde : ${err}`, 'error');
  } finally {
    if (btn) {
      btn.textContent = '💾 Sauvegarder Maintenant';
      btn.disabled = false;
    }
  }
}

async function runExportBackup(sourcePath = null) {
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      showToast('⏳ Boîte de dialogue : choisissez l\'emplacement du fichier .db...', 'info');
      const result = await window.__TAURI__.invoke('export_db_dialog', {
        sourcePath: sourcePath || null
      });

      if (result.cancelled) {
        showToast('ℹ️ Exportation annulée.', 'info');
        return;
      }

      showToast(`✅ Fichier .db exporté avec succès (${formatFileSize(result.size_bytes)}) : ${result.destination}`, 'success');
      await loadBackupsList();
    } else {
      showToast('⚠️ L\'exportation physique en .db nécessite l\'application locale Desktop.', 'warning');
    }
  } catch (err) {
    showToast(`❌ Erreur lors de l'exportation : ${err}`, 'error');
  }
}

async function runImportAndRestore() {
  try {
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      showToast('⏳ Boîte de dialogue : sélectionnez le fichier .db à restaurer...', 'info');
      const result = await window.__TAURI__.invoke('import_and_restore_db_dialog');

      if (result.cancelled) {
        showToast('ℹ️ Restauration annulée.', 'info');
        return;
      }

      showToast(`✅ ${result.message || 'Base SQLite .db restaurée avec succès !'}`, 'success');
      await refreshAllAppData();
    } else {
      showToast('⚠️ Pour restaurer une base .db, veuillez utiliser l\'application MDcare Desktop.', 'warning');
    }
  } catch (err) {
    showToast(`❌ Erreur lors de la restauration : ${err}`, 'error');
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
      backups = [];
    }

    if (backups.length === 0) {
      container.innerHTML = `
        <div class="text-center py-4 text-muted">
          <div style="font-size: 2.5rem; margin-bottom: 0.75rem;">💾</div>
          <p>Aucune sauvegarde locale disponible pour le moment.<br>Cliquez sur <strong>"Sauvegarder Maintenant"</strong> pour créer votre première sauvegarde.</p>
        </div>
      `;
      return;
    }

    const tableHTML = `
      <div class="table-responsive">
        <table class="backups-table">
          <thead>
            <tr>
              <th>Nom de l'archive</th>
              <th>Date de création</th>
              <th>Taille</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${backups.map(b => `
              <tr>
                <td>
                  <span class="backup-filename">📁 ${escapeHTML(b.filename)}</span>
                  ${b.is_safety ? '<span class="safety-badge">Sécurité Auto</span>' : ''}
                </td>
                <td>${escapeHTML(b.modified)}</td>
                <td><span class="backup-size">${formatFileSize(b.size_bytes)}</span></td>
                <td class="text-right">
                  <div class="backup-actions-cell">
                    <button class="btn btn-sm btn-outline btn-restore-backup"
                      data-path="${escapeHTML(b.path)}"
                      data-name="${escapeHTML(b.filename)}"
                      title="Restaurer cette sauvegarde">
                      🔄 Restaurer
                    </button>
                    <button class="btn btn-sm btn-outline btn-export-single-backup"
                      data-path="${escapeHTML(b.path)}"
                      data-name="${escapeHTML(b.filename)}"
                      title="Exporter vers une clé USB ou un autre dossier">
                      📤 Exporter
                    </button>
                    <button class="btn-icon btn-delete-backup"
                      data-path="${escapeHTML(b.path)}"
                      data-name="${escapeHTML(b.filename)}"
                      title="Supprimer">
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    container.innerHTML = tableHTML;

    container.querySelectorAll('.btn-restore-backup').forEach(btn => {
      btn.addEventListener('click', () => {
        confirmRestoreBackup(btn.getAttribute('data-path'), btn.getAttribute('data-name'));
      });
    });

    container.querySelectorAll('.btn-export-single-backup').forEach(btn => {
      btn.addEventListener('click', () => {
        runExportBackup(btn.getAttribute('data-path'));
      });
    });

    container.querySelectorAll('.btn-delete-backup').forEach(btn => {
      btn.addEventListener('click', () => {
        confirmDeleteBackup(btn.getAttribute('data-path'), btn.getAttribute('data-name'));
      });
    });

  } catch (err) {
    container.innerHTML = `<p class="text-center py-4 text-danger">Erreur : ${err}</p>`;
  }
}

function confirmRestoreBackup(backupPath, backupName) {
  const html = `
    <div class="confirm-dialog">
      <div class="restore-info-banner mb-4">
        <span>⚠️</span>
        <div>
          <p class="mb-2"><strong>Attention :</strong> Vous êtes sur le point de restaurer la base de données depuis :</p>
          <div style="background: #fff; padding: 0.5rem 0.75rem; border-radius: 4px; border: 1px solid #fcd34d; font-family: monospace; font-size: 0.85rem; word-break: break-all;">
            ${escapeHTML(backupName)}
          </div>
          <p class="mt-2" style="font-size: 0.825rem; color: #92400e;">
            🔒 <strong>Sécurité :</strong> Une sauvegarde de sécurité de la base actuelle sera automatiquement créée avant la restauration. Les données de l'application seront immédiatement actualisées.
          </p>
        </div>
      </div>
      <div class="form-actions d-flex justify-end gap-2">
        <button class="btn btn-outline" id="cancel-restore">Annuler</button>
        <button class="btn btn-danger" id="confirm-restore">⚠️ Oui, Restaurer Maintenant</button>
      </div>
    </div>
  `;

  openModal('Confirmation de Restauration', html);
  document.getElementById('cancel-restore')?.addEventListener('click', closeModal);
  document.getElementById('confirm-restore')?.addEventListener('click', async () => {
    const btn = document.getElementById('confirm-restore');
    if (btn) {
      btn.textContent = '⏳ Restauration en cours...';
      btn.disabled = true;
    }

    try {
      if (window.__TAURI__ && window.__TAURI__.invoke) {
        const res = await window.__TAURI__.invoke('restore_backup', { backupPath });
        closeModal();
        showToast(`✅ ${res.message || 'Base restaurée avec succès !'}`, 'success');
        await refreshAllAppData();
      } else {
        closeModal();
        showToast('ℹ️ En mode web, veuillez importer un fichier .json de sauvegarde.', 'warning');
      }
    } catch (err) {
      closeModal();
      showToast(`❌ Erreur lors de la restauration : ${err}`, 'error');
    }
  });
}

function confirmDeleteBackup(backupPath, backupName) {
  const html = `
    <div class="confirm-dialog">
      <p class="mb-4">Supprimer définitivement la sauvegarde :<br><strong>${escapeHTML(backupName)}</strong> ?</p>
      <div class="form-actions d-flex justify-end gap-2">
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
      showToast(`Sauvegarde ${backupName} supprimée avec succès.`, 'warning');
      await loadBackupsList();
    } catch (err) {
      showToast(`❌ Erreur : ${err}`, 'error');
    }
  });
}

async function refreshAllAppData() {
  try {
    await Promise.allSettled([
      typeof loadPatients === 'function' ? loadPatients() : Promise.resolve(),
      typeof loadPassages === 'function' ? loadPassages() : Promise.resolve(),
      typeof refreshDashboard === 'function' ? refreshDashboard() : Promise.resolve(),
      typeof loadVitals === 'function' ? loadVitals() : Promise.resolve(),
      typeof loadTreatments === 'function' ? loadTreatments() : Promise.resolve(),
      typeof loadOrientations === 'function' ? loadOrientations() : Promise.resolve(),
      typeof loadTechnicians === 'function' ? loadTechnicians() : Promise.resolve(),
      typeof loadAdvancedStats === 'function' ? loadAdvancedStats() : Promise.resolve(),
      loadSettingsView()
    ]);
  } catch (e) {
    console.error("Erreur lors de l'actualisation globale des données :", e);
  }
}

function exportWebJsonBackup() {
  try {
    const backupData = {
      version: '1.0',
      type: 'gestion_patients_backup',
      exported_at: new Date().toISOString(),
      patients: getStorage('patients', []),
      passages: getStorage('passages', []),
      vitals: getStorage('vitals', []),
      treatments: getStorage('treatments', []),
      orientations: getStorage('orientations', []),
      technicians: getStorage('technicians', []),
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopital_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('✅ Archive JSON téléchargée avec succès !', 'success');
  } catch (err) {
    showToast(`❌ Erreur lors de l'exportation JSON : ${err}`, 'error');
  }
}

function restoreWebJsonBackup(file) {
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data || (!data.patients && !data.passages)) {
        throw new Error('Fichier de sauvegarde non reconnu ou invalide.');
      }
      if (data.patients) setStorage('patients', data.patients);
      if (data.passages) setStorage('passages', data.passages);
      if (data.vitals) setStorage('vitals', data.vitals);
      if (data.treatments) setStorage('treatments', data.treatments);
      if (data.orientations) setStorage('orientations', data.orientations);
      if (data.technicians) setStorage('technicians', data.technicians);

      showToast('✅ Données restaurées depuis le fichier JSON avec succès !', 'success');
      await refreshAllAppData();
    } catch (err) {
      showToast(`❌ Erreur lors de la lecture du fichier : ${err.message}`, 'error');
    }
  };
  reader.readAsText(file);
}

function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const units = ['B', 'Ko', 'Mo', 'Go'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}
