# Audit global — sécurité, maintenabilité, scalabilité (2026-12-06)

Périmètre : `backend` (Node/Express/Sequelize) + `frontend` (React, migration CRA → Vite, branche `feat/vite-deploy-preview`).
Méthode : 4 revues ciblées en parallèle (sécurité backend, sécurité frontend, architecture/scalabilité backend, architecture/scalabilité frontend), lecture de code actuel + `npm audit --production` sur les deux packages. Objectif : vérifier l'état réel du code par rapport aux audits précédents (`AUDIT_PUBLIC_RELEASE.md`, `MATURITY_STATUS_2026-03-07.md`, `LAUNCH_BACKLOG.md`) et identifier ce qui reste à corriger pour une plateforme professionnelle, sécurisée, maintenable et scalable.

Beaucoup de constats du cycle précédent sont désormais résolus (headers de sécurité globaux, CORS allowlist + garde-fou `validateProdConfig`, CSRF double-submit, rate limiting étendu, ErrorBoundary frontend, consentement RGPD réel). Ce document se concentre sur ce qui reste.

---

## P0 — À corriger immédiatement (risque sécurité/fiabilité en prod actuelle)

### P0-1 — Vérifié le 2026-12-06 : pas de vulnérabilité active, reclassé en « Déjà conforme »
Vérification effectuée directement dans le dashboard Netlify : `REACT_APP_AUTH_STORAGE=cookie` et `REACT_APP_COOKIE_BEARER_FALLBACK=false`, en « All scopes » (prod + previews). Le JWT n'est donc **pas** stocké en `localStorage` en prod aujourd'hui.
Le défaut `localstorage` dans le code (`frontend/src/services/auth.js:24`, `api.js:120`, et dupliqué dans `App.js`, `NavBar.js`, `GeoContext.jsx`) est un comportement **intentionnel et testé** pour le dev local sans cookie cross-site (`frontend/.env:4`, et verrouillé par le test `auth.test.js:41` *"login persists token when default storage mode is localstorage"*). Le flipper casserait ce test et le confort du dev local sans gain de sécurité réel, puisque la prod écrase déjà la valeur.
- **Action retenue** : aucun changement de comportement. Un commentaire a été ajouté dans `auth.js` et `api.js` pour éviter qu'un futur correctif « naïf » inverse ce défaut et casse la prod.
- **Dette notée en P2** : la constante `AUTH_STORAGE_MODE` est dupliquée dans 5 fichiers (`auth.js`, `api.js`, `App.js`, `NavBar.js`, `GeoContext.jsx`) — à extraire dans un module partagé unique.

### P0-2 — Corrigé : CI valide désormais l'artefact réellement déployé
`.github/workflows/ci.yml` ne testait que `npm run build` (CRA) et l'e2e sur `react-scripts`, alors que `netlify.toml` publie `build-vite` en **production et en preview** via `npm run build:vite`. Une régression spécifique à Vite pouvait donc passer le CI et casser la prod.
- **Fait** : ajout d'une étape `npm run build:vite` dans le job `frontend`, et d'un nouveau job `frontend-e2e-vite` (`npm run e2e:vite`), en plus des étapes CRA existantes (non-régression : rien supprimé). Build Vite validé localement avant commit.

### P0-3 — Corrigé : dépendance backend critique (`cross-spawn`)
`backend/package-lock.json` : `cross-spawn` 7.0.0–7.1.0 (via `sequelize-cli`), injection de commande sur Windows (GHSA-ghv9-86vm-4v8m), classée **critique** par `npm audit --production`.
- **Fait** : `npm audit fix` appliqué (changement non-breaking, uniquement `package-lock.json`). 0 vulnérabilité critique/haute restante ; `npm run lint` toujours vert. Il reste 9 vulnérabilités modérées nécessitant des mises à jour majeures (`glob`/`minimatch` via `sequelize-cli`, `uuid` via `sequelize`/`imagekit`/`node-cron`) — reportées en P3.

### P0-4 — Corrigé (partiellement) : CSP durcie + HSTS ajouté (frontend)
`frontend/public/_headers` (source unique, copiée vers `.vite-public/` et `build-vite/` au build) : `script-src`/`style-src` avec `'unsafe-inline' https:` autorisaient quasiment tout script/style. Aucun `Strict-Transport-Security`.
- **Fait** :
  - `script-src` : retiré `'unsafe-inline'` et le wildcard `https:`, remplacé par une allowlist précise (`'self' https://www.googletagmanager.com https://maps.googleapis.com`, les deux seuls scripts externes réellement chargés — GA4 et Google Maps JS). Le seul `<script>` inline du site (`public/index.html`, JSON-LD) n'est pas affecté : son `type="application/ld+json"` n'est pas un type exécutable, donc hors du champ de `script-src`.
  - `style-src` : wildcard `https:` remplacé par `https://fonts.googleapis.com` (seule feuille de style externe utilisée). `'unsafe-inline'` conservé — nécessaire aux styles inline React (`style={{}}`) répandus dans le code ; passer à des nonces nécessiterait une génération par requête incompatible avec un hébergement statique Netlify. Impact résiduel jugé faible (CSS seule ne permet pas l'exécution de JS).
  - `font-src` : wildcard `https:` remplacé par `https://fonts.gstatic.com` + `data:`.
  - Ajout de `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
  - Build Vite relancé localement : `build-vite/_headers` contient bien la CSP durcie.
- **Non traité (reporté en P1)** : `default-src`, `connect-src`, `img-src`, `media-src` gardent le wildcard `https:`. Les resserrer correctement demande d'inventorier précisément tous les domaines appelés (API backend, GA4, Maps Places API, ImageKit) ; un resserrement hâtif ici risquait de casser l'upload d'images, les cartes ou le tracking sans pouvoir le valider en conditions réelles dans cette session.

---

## P1 — Court terme (2–6 semaines)

1. **Corrigé — Upload "evidence" sans vérification de contenu réel.** `backend/src/middleware/uploadEvidence.middleware.js` ne vérifiait que l'extension/mimetype déclaré (accepte même `application/octet-stream`), pas les magic bytes. **Fait** : vérification de signature binaire (sans nouvelle dépendance) branchée sur tous les points d'entrée (`any`, `array`, `fields`, `anyCompat`, défaut) via `withSignatureCheck`, rejet 400 si le contenu réel ne correspond pas à l'extension déclarée. Testé : `backend/tests/unit/uploadEvidence.signature.test.js` (5/5), suite complète 98 suites/680+ tests toujours verte.
2. **Corrigé — `jwt.verify` sans restriction d'algorithme.** `auth.middleware.js:70`, `auth.controller.js:942` appellent désormais `jwt.verify(token, secret, { algorithms: ['HS256'] })`. Testé : suite complète verte.
3. **Décision (2026-12-06) — reporté en P3.** Jobs cron en mémoire sans verrou distribué (`backend/src/jobs/*.job.js`). Confirmé avec le porteur produit : le backend tourne aujourd'hui sur **une seule instance**, aucun scaling horizontal prévu à court terme → pas de risque réel actuellement. À traiter (verrou MySQL/Redis) seulement si un scaling multi-instance est planifié.
4. **Décision (2026-12-06) — reporté en P3.** Métriques et cache 100% en mémoire process (`metrics.middleware.js`, `authCache.service.js`). Même raison que le point 3 : instance unique aujourd'hui, pas d'urgence à externaliser vers Redis.
5. **Corrigé — Incohérence de version Node CI vs prod.** CI pinnait Node 20, Netlify/Render prod utilisent Node 22. **Fait** : CI alignée sur Node 22 (5 occurrences dans `ci.yml`), champ `engines.node >= 22` ajouté dans `backend/package.json` et `frontend/package.json`. Validé localement (Node 22.18.0) : lint backend/frontend verts, build Vite OK, 98 suites/680+ tests backend verts.
6. **Décision (2026-12-06) — reporté, chantier dédié.** Dépendance `i18next` vulnérable (modérée, GHSA-6jcc-5g8w-32mx), upgrade vers 27.2.11 (saut de 4 versions majeures, 23→27). Risque réel jugé faible ici (nécessite des données de traduction contrôlées par un attaquant). Décision : ne pas faire en correctif rapide, planifier un chantier dédié avec tests de non-régression i18n (FR/EN, interpolation, formats).
7. **Corrigé — Config Playwright d'intégration dupliquée CRA/Vite.** Décision (2026-12-06) : la bascule vers Vite est actée, nettoyage fait maintenant. `frontend/playwright.integration.config.js` lançait en dur `node node_modules/react-scripts/scripts/start.js` pour le serveur frontend de test, avec `frontend/playwright.integration.vite.config.js` qui ne faisait qu'en surcharger la commande (`npm run start:vite`) — même schéma que `playwright.config.js`/`playwright.vite.config.js`, mais ici c'était la seule voie d'intégration disponible, donc rien ne justifiait de garder les deux. **Fait** : `playwright.integration.config.js` démarre désormais directement Vite (`npm run start:vite`, avec détour `cmd /c npm.cmd` sous Windows) ; `playwright.integration.vite.config.js` et le script `e2e:integration:vite` (devenus redondants) supprimés. Les scripts `e2e:integration`, `e2e:integration:auth`, `e2e:integration:headed` sont inchangés en surface (même nom de fichier de config) mais tournent maintenant sur Vite. Config validée (`require()` + lint), pas d'exécution end-to-end locale possible (MySQL non disponible dans cet environnement) — à valider en CI/local avec DB avant prochain merge.
8. **CSP encore large sur `connect-src`/`img-src`/`media-src`/`default-src`** (`frontend/public/_headers`, suite au durcissement partiel du P0-4) : wildcard `https:` conservé par manque d'inventaire précis des domaines appelés (API backend, GA4, Maps, ImageKit). → lister tous les domaines réellement contactés puis remplacer le wildcard par une allowlist, avec test manuel des parcours cartes/upload/analytics avant mise en prod.

---

## P2 — Moyen terme (6–12 semaines)

1. **En attente de décision (pilote fait, généralisation non lancée).** Contrôleurs fourre-tout backend : `mission.controller.js` (1803 lignes), `service.controller.js` (1218), `auth.controller.js` (1064), `property.controller.js` (1011), `user.controller.js` (990) — extraire la logique métier vers `src/services` (pattern déjà amorcé ailleurs). Impact large (réorganisation structurelle de plusieurs fichiers), pas traité dans cette passe — voir décision du 2026-12-06 au point 2.
2. **Pilote fait (2026-12-06) sur `auth.controller.js`, généralisation en attente de décision.** Format d'erreur non homogène : un error handler central existe (`app.js`), mais ~69 blocs `catch` dans les contrôleurs renvoient des formats ad hoc au lieu de `next(err)`. **Fait** : les 7 blocs 500 ad hoc de `auth.controller.js` (register/login/me/updateMe/refresh/logout) délèguent maintenant à `next(err)` → réponse uniforme du handler central (`{ error: 'Erreur interne du serveur', requestId }`), log centralisé (plus de double-log). Les erreurs 4xx métier (ex. "Email déjà utilisé", "Utilisateur introuvable") sont volontairement laissées telles quelles : seules les erreurs 500 "imprévues" sont concernées par cette uniformisation. Suite complète (98 suites/680+ tests) verte ; aucun test n'asserte sur le texte des anciens messages 500. **Non généralisé** aux ~62 autres blocs catch (décision à prendre : généraliser à tous les contrôleurs ou laisser ce pilote comme référence).
3. **Corrigé.** Pagination manquante sur `user.controller.js:472` (`listByRole`). **Fait** : pagination opt-in via `getPagination` (comme `transaction.controller.js`) — si ni `page` ni `limit` n'est fourni, comportement historique inchangé (liste complète, pour ne pas casser les pages admin non paginées) ; si fourni, retourne `{ users, pagination: { page, limit, offset, total } }`. Deux call sites frontend qui envoyaient déjà `limit:200` (`PropertyEditor.jsx`, `ProjectEditor.jsx`) sans effet auparavant en bénéficient maintenant réellement. Testé (suite complète verte).
4. **Outillé (additif, zéro risque).** Autorisation par scope géographique fragile : `requirePermission` basé rôle uniquement, filtrage pays/région délégué contrôleur par contrôleur. **Fait** : nouveau middleware générique `requireGeoResourceAccess(loadResource, options)` dans `scope.middleware.js`, réutilisant `canAccessGeoResource` existant — vérifie qu'une ressource `:id` chargée appartient au périmètre de l'admin, attache la ressource à `req` pour éviter une double requête SQL. Testé (6/6 tests unitaires). **Non adopté** sur les contrôleurs existants (ils sont déjà corrects manuellement) — disponible pour les prochaines routes.
5. **Corrigé.** Bundle Vite non optimisé : chunk d'entrée ~960 Ko non-gzippé (293 Ko gzip). **Fait** : `build.rollupOptions.output.manualChunks` dans `vite.config.mjs`, séparant `vendor-react`, `vendor-router`, `vendor-i18n`, `vendor-ui` (framer-motion/lucide-react) et `vendor` (reste) du code applicatif. Résultat mesuré : chunk d'entrée 960,57 Ko → 489,23 Ko (293,30 Ko → 137,81 Ko gzip), l'avertissement Rollup "chunk > 500 Ko" a disparu. Build + lint + tests unitaires frontend vérifiés.
6. **Non traité.** `GeoContext.jsx` (218 lignes) mélange géo + auth + scope admin dans une seule valeur mémoïsée → re-renders inutiles pour tout consommateur de `useGeo()`. Impact large (contexte consommé largement dans l'app) — décision en attente, cf. point 1.
7. **Non traité.** Fichiers frontend volumineux : `NavBar.js` (1283 l.), `App.js` (1319 l.), `AdminPropertiesPage.js` (1236), `AdminOnboardingPage.jsx` (1145), `AdminUsersPage.js` (1143), `services/auth.js` (894), `services/api.js` (632). Décision en attente, cf. point 1.
8. **Corrigé.** Dépendance frontend morte `recharts` (0 import trouvé dans `src/`) → retirée (`npm uninstall`). Lint/build vérifiés, aucun changement de taille de bundle (jamais réellement importée).
9. **Corrigé.** Upload sans limite globale de concurrence (200 Mo/requête possibles, en mémoire). **Fait** : plafond agrégé par requête `EVIDENCE_MAX_TOTAL_MB` (défaut 60 Mo, rejet 413) + garde-fou de concurrence process-wide `EVIDENCE_MAX_CONCURRENT_UPLOADS` (défaut 15 requêtes en cours, rejet 503) dans `uploadEvidence.middleware.js`. Le plafond agrégé est testé (rejet 413 vérifié) ; le garde-fou de concurrence n'a pas de test automatisé dédié (difficile à simuler de façon déterministe en test unitaire) — raisonnement manuel uniquement.
10. **Non traité.** `AUTH_STORAGE_MODE` dupliquée dans 5 fichiers (`services/auth.js`, `services/api.js`, `App.js`, `components/NavBar.js`, `contexts/GeoContext.jsx`). Dépend de la décision du point 6 (regroupement probable au même moment que la scission de `GeoContext`).

---

## P3 — Long terme (maturité enterprise / scalabilité)

1. **En attente de décision.** Terminer la migration `REACT_APP_*` → `VITE_*`/`import.meta.env` (actuellement 100% `REACT_APP_*`, double couche de compatibilité à maintenir). Non traité : nécessite de coordonner un changement des variables d'environnement Netlify (prod + previews), une action que je ne peux pas effectuer moi-même — besoin d'une décision/action du porteur produit avant de modifier le code.
2. **Corrigé (constat obsolète) — i18n réellement exploité.** Vérifié le 2026-12-06 : `frontend/src/components/LanguageSwitcher.js` existe, est monté dans `NavBar.js:857`, appelle `setLanguage()` et persiste le choix via `updateMyLanguage()` ; visible et fonctionnel sur le deploy preview (sélecteur « English » en haut à droite). Le constat initial (aucun sélecteur visible) était donc erroné. Reste vrai : `fr.js`/`en.js` restent des fichiers plats (~5380 lignes chacun) alors que 9 autres domaines (`dossier.*.js`, `experience.*.js`, `financialWorkspace.*.js`, etc.) ont déjà été extraits selon le même découpage — faire de même pour `fr.js`/`en.js` reste un nice-to-have de maintenabilité, pas un gap fonctionnel.
3. **Partiellement corrigé.** Trous de couverture de tests backend. Vérifié précisément (script de correspondance nom de contrôleur ↔ nom de fichier de test) : 14 des 38 contrôleurs n'ont aucun test dédié (`activity`, `dispute`, `missionCompletion`, `missionPhoneOrder`, `missionPricingRule`, `missionRequest`, `mobilityDispatch`, `operations`, `operationUpdates`, `propertyListing`, `savedLocation`, `tradeCategory`, `user`, `workspaceQueue`) — un peu moins que les ~20 estimés, mais confirmé réel pour `user` et `service` (le premier filtrage par simple sous-chaîne donnait un faux positif sur ces deux, des fichiers comme `distanceMatrix.service.test.js` contenant « service » sans tester `service.controller.js`). **Fait** (décision du 2026-12-06 : prioriser les 2 plus critiques plutôt que les 14) : nouveaux tests dédiés pour les fonctions les plus sensibles de `user.controller.js` (`manualPasswordReset` — le circuit officiel de reset de mot de passe documenté dans le README, et `deleteUser`) et `service.controller.js` (`assignAgent` — scope géo service+agent, catégories taxi/livraison, transitions de statut, et `deleteService`) : 30 tests au total (14 + 16), couvrant les gardes-fous de rôle/scope/statut et les chemins d'erreur, pas seulement le chemin heureux. **Restant, non traité** : les 12 autres contrôleurs sans test (`activity`, `dispute`, `missionCompletion`, etc.) et `service.controller.js`/`user.controller.js` n'ont pas une couverture exhaustive de toutes leurs fonctions exportées (seulement les plus critiques).
4. **Partiellement corrigé.** Vulnérabilités modérées `glob`/`minimatch`/`uuid`. Investigation (2026-12-06) : `npm audit fix --force` proposait de son propre aveu des **downgrades** (`sequelize@3.30.0` depuis `6.37.8`, `sequelize-cli@6.6.2` depuis `6.6.5`) — résolveur npm à ne clairement pas suivre tel quel sur une app en prod. **Fait** : `uuid` (seule vulnérabilité touchant réellement le runtime — utilisée par `imagekit`, `node-cron` et `sequelize`, donc exécutée en prod) corrigée proprement via `overrides: { "uuid": "^11.1.1" }` dans `backend/package.json`, sans toucher aux versions de `sequelize`/`imagekit`/`node-cron` elles-mêmes. Résolution confirmée (`npm ls uuid` → `11.1.1` partout), `npm audit --production` ne mentionne plus `uuid`. Suite complète (98 suites/680+ tests) verte. **Restant, non traité** : `glob`/`minimatch`/`editorconfig`/`js-beautify`, tous via `sequelize-cli` (dépendance `dependencies` car les migrations tournent aussi en prod, mais ces sous-dépendances ne sont exercées que par la génération manuelle de fichiers de migration, jamais par le serveur en fonctionnement) — risque réel très faible, laissé en l'état plutôt que de forcer un downgrade.
5. **Corrigé.** Centraliser la table route → rôles côté frontend (35 occurrences de `<RequireRole>` codées en dur dans `App.js`, recomptées précisément par script — l'estimation initiale de ~25 était approximative). **Fait** : nouveau fichier `frontend/src/routeRoles.js` exportant `ROUTE_ROLES` (route → rôles autorisés) ; les 35 tableaux `allow={[...]}` dans `App.js` remplacés par des lookups `allow={ROUTE_ROLES['/chemin']}` via une transformation programmatique (pas de retype manuel, pour éviter toute erreur de transcription sur un contrôle d'accès). Le backend reste l'autorité réelle ; ceci réduit seulement le risque d'oubli côté défense en profondeur UI. Testé : lint vert, tests unitaires frontend verts, build Vite réussi (490,71 Ko, variation négligeable).
6. Verrou distribué pour les jobs cron (`backend/src/jobs/*.job.js`) + externalisation du cache/métriques vers Redis (`authCache.service.js`, `metrics.middleware.js`) — à faire **avant** tout passage à plusieurs instances backend, pas avant (décision confirmée le 2026-12-06 : une seule instance aujourd'hui).
7. Upgrade majeur `i18next` (23→27, GHSA-6jcc-5g8w-32mx) — chantier dédié avec tests de non-régression i18n (décision confirmée le 2026-12-06 : pas en correctif rapide).

---

## Déjà conforme (vérifié dans le code actuel, aucune action requise)

**Backend**
- JWT access + refresh + rotation + blacklist (jti) fonctionnels.
- CSRF double-submit cohérent (cookie non-httpOnly dédié + header requis).
- Cookies `httpOnly`/`secure`/`sameSite` correctement dérivés de l'environnement.
- Rate limiting couvrant login/refresh/reset/change-password/guest/écriture.
- Headers de sécurité (CSP, HSTS, X-Frame-Options, Referrer-Policy, COOP/CORP) posés globalement, pas seulement sur `/uploads`.
- CORS en allowlist stricte + garde-fou `validateProdConfig` (refuse `*`, impose `JWT_SECRET`/`METRICS_TOKEN`/`DATABASE_URL` forts), invoqué au démarrage.
- Aucun `.env` réel commité (seulement des `.env.*.example`).
- Requêtes SQL brutes systématiquement paramétrées (`replacements`/`QueryTypes`) — aucune concaténation de valeurs utilisateur.
- Scope géographique correctement appliqué en profondeur sur transactions, franchises, reset de mot de passe.
- Reset de mot de passe volontairement manuel (pas de flux SMTP exploitable) ; bootstrap admin bloqué en prod par défaut.
- Authentification stateless (bon pour le scaling horizontal), error handler central avec `requestId`.
- 91 migrations, **toutes réversibles** (`down()` présent partout), bonne couverture d'index (`countryId`/`regionId`/`status`/`userId`).
- Séparation routes/contrôleurs propre, pas de pattern N+1 flagrant.

**Frontend**
- Stockage du JWT : `REACT_APP_AUTH_STORAGE=cookie` + `REACT_APP_COOKIE_BEARER_FALLBACK=false` confirmés sur Netlify (prod + previews, « All scopes ») — pas de JWT en `localStorage` en prod (vérifié le 2026-12-06, cf. P0-1).
- ErrorBoundary global propre (fallback UI + stack visible seulement en dev).
- Aucun `dangerouslySetInnerHTML`, `eval(`, `new Function(` dans `src/`.
- Consentement RGPD réel : aucun script analytics chargé avant consentement explicite.
- `npm audit --production` : 0 vulnérabilité High/Critical sur 119 dépendances de prod.
- Pas de source maps en prod (confirmé dans `build-vite/`).
- Allowlist stricte des variables exposées au bundle (`clientEnvKeys` explicite dans `vite.config.mjs`).
- Toutes les routes (60) déjà en `React.lazy`/`Suspense` — code-splitting par route en place.
- `services/api.js` centralise correctement retry réseau, refresh 401, resync CSRF 403.
- Structure `pages/components/features/services/hooks/utils/contexts` cohérente sur 324 fichiers, 84 fichiers de tests unitaires + 3 suites Playwright.
- Migration Vite documentée avec traçabilité réelle (419→444 tests, scénarios Playwright 119/119 et 36/36).

---

## Références croisées
- `docs/AUDIT_PUBLIC_RELEASE.md`, `docs/MATURITY_STATUS_2026-03-07.md`, `docs/LAUNCH_BACKLOG.md`, `docs/GO_LIVE_CHECKLIST.md`, `docs/AUDIT_COHERENCE_FIABILITE_2026-11-03.md`, `docs/PLAN_MIGRATION_FRONTEND_VITE.md`.
