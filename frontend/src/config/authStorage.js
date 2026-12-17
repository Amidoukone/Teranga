// Mode de stockage du JWT cote frontend ('cookie' ou 'localstorage').
// Defaut 'localstorage' intentionnel (dev local sans cookie cross-site) — ne pas
// changer sans verifier la config Netlify, qui impose cookie+fallback desactive
// en prod (cf. docs/AUDIT_GLOBAL_SECURITE_ARCHITECTURE_2026-12-06.md, P0-1).
//
// Module partage, seule source de verite : App.js, NavBar.js, AuthContext.jsx,
// services/auth.js et services/api.js importent tous isCookieAuthMode() d'ici
// (dette notee en P2-10 de docs/AUDIT_GLOBAL_SECURITE_ARCHITECTURE_2026-12-06.md, desormais soldee).
const AUTH_STORAGE_MODE = (process.env.REACT_APP_AUTH_STORAGE || 'localstorage')
  .toLowerCase()
  .trim();

export function isCookieAuthMode() {
  return AUTH_STORAGE_MODE === 'cookie';
}
