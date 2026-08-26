// App Principal & Routeur Single Page Application (100% Hors Ligne)

import { initPatientsModule } from './patients.js';
import { initPassagesModule } from './passages.js';
import { initVitalsModule } from './vitals.js';
import { initTreatmentsModule } from './treatments.js';
import { initOrientationsModule } from './orientations.js';

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initDateDisplay();
  initSearch();
  initTauriBridge();
  initPatientsModule();
  initPassagesModule();
  initVitalsModule();
  initTreatmentsModule();
  initOrientationsModule();
});

// 1. Navigation entre les vues / sections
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
      }
    });
  });

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      showToast("Déconnexion de la session...", "info");
    });
  }
}

// 2. Affichage de la date courante en français
function initDateDisplay() {
  const dateEl = document.getElementById('current-date-display');
  if (dateEl) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const todayStr = new Date().toLocaleDateString('fr-FR', options);
    dateEl.textContent = todayStr.charAt(0).toUpperCase() + todayStr.slice(1);
  }
}

// 3. Recherche globale rapide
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

      if (patientSearchInput) {
        patientSearchInput.value = query;
        patientSearchInput.dispatchEvent(new Event('input'));
      }
      if (passageSearchInput) {
        passageSearchInput.value = query;
        passageSearchInput.dispatchEvent(new Event('input'));
      }
      if (vitalsSearchInput) {
        vitalsSearchInput.value = query;
        vitalsSearchInput.dispatchEvent(new Event('input'));
      }
      if (treatmentSearchInput) {
        treatmentSearchInput.value = query;
        treatmentSearchInput.dispatchEvent(new Event('input'));
      }
      if (orientationSearchInput) {
        orientationSearchInput.value = query;
        orientationSearchInput.dispatchEvent(new Event('input'));
      }
    });
  }
}

// 4. Pont Tauri IPC & Connexion SQLite
async function initTauriBridge() {
  if (window.__TAURI__ && window.__TAURI__.invoke) {
    try {
      const dbInfo = await window.__TAURI__.invoke('get_db_info');
      console.log('SQLite Ready:', dbInfo);
    } catch (err) {
      console.warn('Tauri IPC / SQLite non disponible:', err);
    }
  }
}

// 5. Système global de notifications Toast
export function showToast(message, type = 'success') {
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

// 6. Gestion des Fenêtres Modales
export function openModal(title, bodyHTML) {
  const overlay = document.getElementById('modal-overlay');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');

  if (overlay && titleEl && bodyEl) {
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHTML;
    overlay.classList.add('active');
  }
}

export function closeModal() {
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
