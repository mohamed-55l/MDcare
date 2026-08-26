// Module JavaScript Frontend — Authentification & Session Utilisateur

import { showToast } from './app.js';

let currentUserSession = null;

export function initAuthModule() {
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

  if (loginForm) {
    loginForm.addEventListener('submit', handleLoginSubmit);
  }
  if (loginBtn) {
    loginBtn.addEventListener('click', handleLoginSubmit);
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      logout();
    });
  }
}

export async function attemptLogin(username, password) {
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
        motDePasse: password
      });
    } else {
      // Fallback mode hors Tauri (navigateur direct ou de test)
      if (username.toLowerCase() === 'admin' && password === 'admin123') {
        user = { id: 1, nom: 'Administrateur', prenom: 'Système', role: 'admin', nom_utilisateur: 'admin' };
      } else {
        throw new Error("Nom d'utilisateur ou mot de passe incorrect.");
      }
    }

    setCurrentUserSession(user);
    const overlay = document.getElementById('login-overlay');
    if (overlay) {
      overlay.classList.remove('active');
    }
    showToast(`Bienvenue, ${user.prenom} ${user.nom.toUpperCase()} !`, "success");

  } catch (err) {
    console.error("Erreur de connexion:", err);
    const errorMsg = typeof err === 'string' ? err : err.message || "Identifiants incorrects.";
    if (errorEl) errorEl.textContent = errorMsg;
    showToast(`Connexion échouée: ${errorMsg}`, "error");
  }
}

export function logout() {
  currentUserSession = null;
  const overlay = document.getElementById('login-overlay');
  if (overlay) {
    overlay.classList.add('active');
  }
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
