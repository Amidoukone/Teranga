'use strict';

const {
  getUserGeoScope,
  isGlobalAdmin,
  toSafeInt,
  canAccessGeoResource,
} = require('../utils/geoScope');

function requireScopeMatch({ allowQuery = false } = {}) {
  return (req, res, next) => {
    if (!req.user?.role) {
      return res.status(401).json({ error: 'Non authentifié' });
    }

    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Accès réservé à un administrateur' });
    }

    if (isGlobalAdmin(req.user)) return next();

    const scope = getUserGeoScope(req.user);
    const source = allowQuery ? { ...req.query, ...req.body } : req.body || {};

    const countryId = toSafeInt(source.countryId ?? source.country_id);
    const regionId = toSafeInt(source.regionId ?? source.region_id);

    if (scope.regionId && regionId && String(regionId) !== String(scope.regionId)) {
      return res.status(403).json({ error: 'Accès interdit hors de votre région.' });
    }

    if (scope.countryId && countryId && String(countryId) !== String(scope.countryId)) {
      return res.status(403).json({ error: 'Accès interdit hors de votre pays.' });
    }

    return next();
  };
}

/**
 * Garde-fou générique de post-filtrage par ressource (par ex. routes `:id`).
 *
 * `requireScopeMatch` ne vérifie que le body/query (countryId/regionId) : sur
 * une route comme `PUT /franchises/:id`, une requête qui omet ces champs la
 * laisse passer sans vérifier que la ressource `:id` appartient bien au
 * périmètre de l'admin. Jusqu'ici chaque contrôleur compense ça manuellement
 * (ex. `franchise.controller.js`) ; ce middleware centralise le même contrôle
 * (`canAccessGeoResource`) pour que les futures routes n'aient pas à le
 * recopier — et pour éviter le faux sentiment de sécurité d'un
 * `requireScopeMatch` qui semble protéger la route alors qu'il ne couvre pas
 * la ressource ciblée par l'id.
 *
 * @param {(req) => Promise<object|null>} loadResource - charge la ressource
 *   ciblée par la requête (ex. `(req) => Franchise.findByPk(req.params.id)`).
 * @param {object} [options]
 * @param {string} [options.resourceKey] - nom de la clé sous laquelle la
 *   ressource chargée est exposée sur `req` (défaut: `scopedResource`), pour
 *   que le contrôleur évite une deuxième requête SQL identique.
 * @param {string} [options.notFoundMessage]
 *
 * Exemple :
 *   router.put('/:id', auth, requireRoles('admin'),
 *     requireGeoResourceAccess((req) => Franchise.findByPk(req.params.id)),
 *     franchiseCtrl.update);
 */
function requireGeoResourceAccess(loadResource, options = {}) {
  const resourceKey = options.resourceKey || 'scopedResource';
  const notFoundMessage = options.notFoundMessage || 'Ressource introuvable';

  return async (req, res, next) => {
    if (!req.user?.role) {
      return res.status(401).json({ error: 'Non authentifié' });
    }

    try {
      const resource = await loadResource(req);
      if (!resource) {
        return res.status(404).json({ error: notFoundMessage });
      }

      if (!canAccessGeoResource(resource, req.user, options)) {
        return res.status(403).json({ error: 'Accès interdit hors de votre périmètre.' });
      }

      req[resourceKey] = resource;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = {
  requireScopeMatch,
  requireGeoResourceAccess,
};
