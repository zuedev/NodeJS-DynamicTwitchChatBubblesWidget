"use strict";

/**
 * Third-party emote manager.
 *
 * Loads global + channel emote dictionaries from BTTV, FFZ and 7TV so that
 * plain-text emote codes in chat messages can be replaced with images.
 * Twitch's own (first-party) emotes are handled separately in twitch.js using
 * the position data supplied in the IRC message tags.
 *
 * All network calls fail soft: if a provider is unreachable the widget simply
 * renders the affected codes as text.
 */
function createEmoteManager({ config }) {
  /** @type {Map<string, { url: string, provider: string }>} */
  const emotes = new Map();
  const providers = (config.emoteProviders || []).filter((p) => p !== "twitch");

  function add(name, url, provider) {
    if (name && url && !emotes.has(name)) {
      emotes.set(name, { url, provider });
    }
  }

  async function fetchJson(url, options) {
    const res = await fetch(url, options);
    if (!res.ok) {
      throw new Error(`${url} responded ${res.status}`);
    }
    return res.json();
  }

  /**
   * Resolve a channel login name to its numeric Twitch user id (required by
   * the channel-specific emote endpoints). Needs a Client-ID + OAuth token.
   */
  async function resolveUserId(channel) {
    const clientId = process.env.TWITCH_CLIENT_ID;
    const token = (process.env.TWITCH_OAUTH_TOKEN || "").replace(/^oauth:/, "");
    if (!clientId || !token) return null;

    try {
      const data = await fetchJson(
        `https://api.twitch.tv/helix/users?login=${encodeURIComponent(channel)}`,
        {
          headers: { "Client-ID": clientId, Authorization: `Bearer ${token}` },
        },
      );
      return data.data && data.data[0] ? data.data[0].id : null;
    } catch (err) {
      console.warn(
        `[emotes] Could not resolve user id for ${channel}: ${err.message}`,
      );
      return null;
    }
  }

  async function load7TV(userId) {
    // Global set
    try {
      const global = await fetchJson("https://7tv.io/v3/emote-sets/global");
      for (const e of global.emotes || []) {
        add(e.name, `https://cdn.7tv.app/emote/${e.id}/2x.webp`, "7tv");
      }
    } catch (err) {
      console.warn(`[emotes] 7TV global failed: ${err.message}`);
    }
    // Channel set
    if (!userId) return;
    try {
      const user = await fetchJson(`https://7tv.io/v3/users/twitch/${userId}`);
      const set =
        user.emote_set && user.emote_set.emotes ? user.emote_set.emotes : [];
      for (const e of set) {
        add(e.name, `https://cdn.7tv.app/emote/${e.id}/2x.webp`, "7tv");
      }
    } catch (err) {
      console.warn(`[emotes] 7TV channel failed: ${err.message}`);
    }
  }

  async function loadBTTV(userId) {
    try {
      const global = await fetchJson(
        "https://api.betterttv.net/3/cached/emotes/global",
      );
      for (const e of global) {
        add(e.code, `https://cdn.betterttv.net/emote/${e.id}/2x`, "bttv");
      }
    } catch (err) {
      console.warn(`[emotes] BTTV global failed: ${err.message}`);
    }
    if (!userId) return;
    try {
      const channel = await fetchJson(
        `https://api.betterttv.net/3/cached/users/twitch/${userId}`,
      );
      const list = [
        ...(channel.channelEmotes || []),
        ...(channel.sharedEmotes || []),
      ];
      for (const e of list) {
        add(e.code, `https://cdn.betterttv.net/emote/${e.id}/2x`, "bttv");
      }
    } catch (err) {
      console.warn(`[emotes] BTTV channel failed: ${err.message}`);
    }
  }

  function ingestFfzSets(sets) {
    for (const setId of Object.keys(sets || {})) {
      const emoticons = sets[setId].emoticons || [];
      for (const e of emoticons) {
        const urls = e.urls || {};
        const best = urls["2"] || urls["1"] || urls["4"];
        if (best) {
          add(e.name, best.startsWith("http") ? best : `https:${best}`, "ffz");
        }
      }
    }
  }

  async function loadFFZ(userId) {
    try {
      const global = await fetchJson(
        "https://api.frankerfacez.com/v1/set/global",
      );
      ingestFfzSets(global.sets);
    } catch (err) {
      console.warn(`[emotes] FFZ global failed: ${err.message}`);
    }
    if (!userId) return;
    try {
      const room = await fetchJson(
        `https://api.frankerfacez.com/v1/room/id/${userId}`,
      );
      ingestFfzSets(room.sets);
    } catch (err) {
      console.warn(`[emotes] FFZ channel failed: ${err.message}`);
    }
  }

  return {
    /**
     * Preload emote dictionaries for the given channel. Safe to call once at
     * startup; resolves when all providers have settled.
     */
    async load(channel) {
      if (config.enableEmotes === false || providers.length === 0) return;

      const userId = await resolveUserId(channel);
      const tasks = [];
      if (providers.includes("7tv")) tasks.push(load7TV(userId));
      if (providers.includes("bttv")) tasks.push(loadBTTV(userId));
      if (providers.includes("ffz")) tasks.push(loadFFZ(userId));

      await Promise.allSettled(tasks);
      console.log(
        `[emotes] Loaded ${emotes.size} third-party emote(s) ` +
          `from: ${providers.join(", ") || "none"}.`,
      );
    },

    hasEmotes() {
      return emotes.size > 0;
    },

    /** Look up an emote by its exact code. */
    getEmote(code) {
      return emotes.get(code) || null;
    },
  };
}

module.exports = { createEmoteManager };
