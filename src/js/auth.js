// Module JavaScript Frontend — Authentification & Session Utilisateur

import { showToast } from './app.js';

let currentUserSession = null;

export function initAuthModule() {
  const loginForm = document.getElementById('form-login');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('login-username').value;
      const password = document.getElementById('login-password').value;
      await attemptLogin(username, password);
    });
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      logout();
    });
  }
}

export async function attemptLogin(username, password) {
  try {
    let user = null;
    if (window.__TAURI__ && window.__TAURI__.invoke) {
      user = await window.__TAURI__.invoke('login', {
        nomUtilisateur: username,
        motDePasse: password
      });
    } else {
      if (username === 'admin' && password === 'admin123') {
        user = { id: 1, nom: 'Administrateur', prenom: 'Système', role: 'admin', nom_utilisateur: 'admin' };
      } else {
        throw new Error("Nom d'utilisateur ou mot de passe incorrect.");
      }
    }

    setCurrentUserSession(user);
    document.getElementById('login-overlay')?.classList.remove('active');
    showToast(`Bienvenue, ${user.prenom} ${user.nom.toUpperCase()} !`, "success");
  } catch (err) {
    showToast(`Connexion échouée: ${err}`, "error");
  }
}

export function logout() {
  currentUserSession = null;
  document.getElementById('login-overlay')?.classList.add('active');
  showToast("Vous avez été déconnecté.", "info");
}

export function getCurrentUserSession() {
  return currentUserSession;
}

export function setCurrentUserSession(user) {
  currentUserSession = user;
  
  // Mettre à jour les badges de l'en-tête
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

  // Filtrer la visibilité des menus selon le rôle
  const adminOnlyItems = document.querySelectorAll('.nav-admin-only');
  adminOnlyItems.forEach(item => {
    if (user.role === 'admin') {
      item.style.display = 'flex';
    } else {
      item.style.display = 'none';
    }
  });
}
