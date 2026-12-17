'use strict';

const bcrypt = require('bcrypt');
const { RefreshToken } = require('../../models');
const { createActivities } = require('./activity.service');

/**
 * Reset manuel du mot de passe d'un utilisateur par un admin/master, avec
 * revocation optionnelle des sessions et traçabilité (Activity).
 * Retourne { revokedSessions } pour que l'appelant construise sa réponse HTTP.
 */
async function performManualPasswordReset({
  actor,
  targetUser,
  newPassword,
  reason,
  invalidateSessions,
  actorIp,
  actorUserAgent,
}) {
  targetUser.passwordHash = await bcrypt.hash(newPassword, 10);
  await targetUser.save();

  let revokedSessions = 0;
  if (invalidateSessions) {
    const [count] = await RefreshToken.update(
      { revokedAt: new Date(), revokedByIp: actorIp || null },
      { where: { userId: targetUser.id, revokedAt: null } }
    );
    revokedSessions = Number(count || 0);
  }

  const actorName = [actor.firstName, actor.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
  const actorLabel = actorName || actor.email || `admin#${actor.id}`;
  const targetName = [targetUser.firstName, targetUser.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
  const targetLabel = targetName || targetUser.email || `user#${targetUser.id}`;

  await createActivities({
    recipients: [actor.id, targetUser.id],
    actorId: actor.id,
    entityType: 'user_password',
    entityId: targetUser.id,
    action: 'manual_reset',
    title: 'Réinitialisation manuelle du mot de passe',
    message: `Le mot de passe de ${targetLabel} a été réinitialisé manuellement par ${actorLabel}.`,
    progress: 'done',
    metadata: {
      reason: reason || null,
      targetUserId: targetUser.id,
      targetUserEmail: targetUser.email || null,
      actorIp: actorIp || null,
      actorUserAgent: actorUserAgent || null,
      invalidateSessions,
      revokedSessions,
    },
    countryId: targetUser.countryId ?? actor.countryId ?? null,
    regionId: targetUser.regionId ?? actor.regionId ?? null,
  });

  return { revokedSessions };
}

module.exports = {
  performManualPasswordReset,
};
