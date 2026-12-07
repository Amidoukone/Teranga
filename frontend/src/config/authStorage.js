// Mode de stockage du JWT cote frontend ('cookie' ou 'localstorage').
// Defaut 'localstorage' intentionnel (dev local sans cookie cross-site) — ne pas
// changer sans verifier la config Netlify, qui impose cookie+fallback desactive
// en prod (cf. docs/AUDIT_GLOBAL_SECURITE_ARCHITECTURE_2026-12-06.md, P0-1).
//
// Module partage pour eviter de dupliquer cette lecture d'env var (c'etait le
// cas dans App.js, NavBar.js, GeoContext.jsx, services/auth.js, services/api.js).
// Seul GeoContext/AuthContext a ete migre vers ce module pour l'instant ; les
// quatre autres fichiers gardent leur propre copie (dette notee, cf. audit P2-10).
const AUTH_STORAGE_MODE = (process.env.REACT_APP_AUTH_STORAGE || 'localstorage')
  .toLowerCase()
  .trim();

export function isCookieAuthMode() {
  return AUTH_STORAGE_MODE === 'cookie';
}
