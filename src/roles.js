"use strict";

/**
 * Determines a viewer's role from their Twitch IRC message tags.
 *
 * Roles are resolved in priority order (highest privilege first):
 *   broadcaster > moderator > vip > subscriber > follower > guest
 *
 * Note: Twitch IRC does not expose follower status on chat messages, so a
 * non-special viewer is reported as a "guest". Distinguishing followers from
 * guests requires the Helix API (channel:read:follows scope) and is left as a
 * future enhancement.
 *
 * @param {object} tags tmi.js message tags (userstate).
 * @returns {('broadcaster'|'moderator'|'vip'|'subscriber'|'follower'|'guest')}
 */
function determineRole(tags = {}) {
  const badges = tags.badges || {};

  if (badges.broadcaster === "1" || badges.broadcaster) {
    return "broadcaster";
  }
  if (tags.mod === true || badges.moderator === "1" || badges.moderator) {
    return "moderator";
  }
  if (badges.vip === "1" || badges.vip) {
    return "vip";
  }
  if (
    tags.subscriber === true ||
    badges.subscriber ||
    badges.founder // founders are early subscribers
  ) {
    return "subscriber";
  }

  return "guest";
}

module.exports = { determineRole };
