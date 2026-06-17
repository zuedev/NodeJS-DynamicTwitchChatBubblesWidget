"use strict";

const { randomUUID } = require("crypto");
const tmi = require("tmi.js");

const { determineRole } = require("./roles");
const { createEmoteManager } = require("./emotes");

// Map known Twitch badge keys to a compact emoji indicator. Keeps the widget
// dependency-free (no badge image API calls needed for the MVP).
const BADGE_EMOJI = {
  broadcaster: "🎥",
  moderator: "🛡️",
  vip: "💎",
  subscriber: "⭐",
  founder: "🥇",
  premium: "👑",
  turbo: "⚡",
  "sub-gifter": "🎁",
  bits: "💰",
  partner: "✅",
};

/**
 * Build a serialisable badge list from message tags.
 */
function parseBadges(tags) {
  const badges = tags.badges || {};
  const result = [];
  for (const key of Object.keys(badges)) {
    if (BADGE_EMOJI[key]) {
      result.push({ type: key, label: BADGE_EMOJI[key] });
    }
  }
  return result;
}

/**
 * Split a run of text into text/emote tokens using third-party emote codes.
 */
function pushTextTokens(tokens, text, enableEmotes, emoteManager) {
  if (!text) return;

  if (!enableEmotes || !emoteManager || !emoteManager.hasEmotes()) {
    tokens.push({ type: "text", text });
    return;
  }

  // Preserve the original whitespace by capturing it in the split.
  const parts = text.split(/(\s+)/);
  let buffer = "";

  for (const part of parts) {
    const emote = part.trim() ? emoteManager.getEmote(part) : null;
    if (emote) {
      if (buffer) {
        tokens.push({ type: "text", text: buffer });
        buffer = "";
      }
      tokens.push({
        type: "emote",
        url: emote.url,
        name: part,
        provider: emote.provider,
      });
    } else {
      buffer += part;
    }
  }

  if (buffer) tokens.push({ type: "text", text: buffer });
}

/**
 * Convert a raw chat message into an ordered list of text/emote tokens.
 * First-party Twitch emotes come from the IRC tags (with code-point ranges);
 * gaps between them are scanned for third-party emote codes.
 */
function tokenizeMessage(message, tags, config, emoteManager) {
  const enableEmotes = config.enableEmotes !== false;
  const providers = config.emoteProviders || [];
  // Array.from splits by code points so emoji/surrogate pairs line up with the
  // indices Twitch reports in tags.emotes.
  const chars = Array.from(message);

  const positions = [];
  if (enableEmotes && providers.includes("twitch") && tags.emotes) {
    for (const [emoteId, ranges] of Object.entries(tags.emotes)) {
      for (const range of ranges) {
        const [start, end] = range.split("-").map(Number);
        if (Number.isInteger(start) && Number.isInteger(end)) {
          positions.push({
            start,
            end,
            id: emoteId,
            url: `https://static-cdn.jtvnw.net/emoticons/v2/${emoteId}/default/dark/2.0`,
          });
        }
      }
    }
  }

  positions.sort((a, b) => a.start - b.start);

  const tokens = [];
  let cursor = 0;

  for (const emote of positions) {
    if (emote.start > cursor) {
      const text = chars.slice(cursor, emote.start).join("");
      pushTextTokens(tokens, text, enableEmotes, emoteManager);
    }
    tokens.push({
      type: "emote",
      url: emote.url,
      name: chars.slice(emote.start, emote.end + 1).join(""),
      provider: "twitch",
    });
    cursor = emote.end + 1;
  }

  if (cursor < chars.length) {
    pushTextTokens(
      tokens,
      chars.slice(cursor).join(""),
      enableEmotes,
      emoteManager,
    );
  }

  return tokens;
}

/**
 * Assemble the message payload that gets broadcast to the overlay.
 */
function buildMessage({ tags, message, config, emoteManager }) {
  return {
    id: tags.id || randomUUID(),
    username: tags["display-name"] || tags.username || "Anonymous",
    role: determineRole(tags),
    color: tags.color || null,
    badges: config.showBadges ? parseBadges(tags) : [],
    tokens: tokenizeMessage(message, tags, config, emoteManager),
    timestamp: Date.now(),
  };
}

/**
 * Connect to Twitch IRC and forward chat messages to the overlay.
 */
function connectToTwitch({ config, onMessage, onClear }) {
  const channel = process.env.TWITCH_CHANNEL;
  const username = process.env.TWITCH_USERNAME;
  const token = process.env.TWITCH_OAUTH_TOKEN;

  const emoteManager = createEmoteManager({ config });
  emoteManager
    .load(channel)
    .catch((err) => console.warn(`[emotes] Preload failed: ${err.message}`));

  const options = {
    options: { debug: false },
    connection: { reconnect: true, secure: true },
    channels: [channel],
  };

  // Authenticated identity is optional — anonymous connections can still read
  // chat — but supplying it enables a richer connection.
  if (username && token) {
    options.identity = {
      username,
      password: token.startsWith("oauth:") ? token : `oauth:${token}`,
    };
  }

  const client = new tmi.Client(options);

  client.on("connecting", () => console.log("[twitch] Connecting..."));
  client.on("connected", (addr, port) =>
    console.log(
      `[twitch] Connected (${addr}:${port}) — listening to #${channel}.`,
    ),
  );
  client.on("disconnected", (reason) =>
    console.warn(`[twitch] Disconnected: ${reason}`),
  );

  client.on("message", (_channel, tags, message, self) => {
    if (self) return;
    try {
      onMessage(buildMessage({ tags, message, config, emoteManager }));
    } catch (err) {
      console.error(`[twitch] Failed to process message: ${err.message}`);
    }
  });

  // Clear the overlay when chat is cleared by a moderator.
  client.on("clearchat", () => {
    if (typeof onClear === "function") onClear();
  });

  client.connect().catch((err) => {
    console.error(`[twitch] Connection failed: ${err.message}`);
    console.warn("[twitch] Falling back to DEMO mode.");
    startDemoMode({ config, onMessage });
  });
}

/**
 * Emit a rotating set of sample messages so the overlay can be previewed
 * without any Twitch credentials.
 */
function startDemoMode({ config, onMessage }) {
  const kappa = {
    type: "emote",
    name: "Kappa",
    provider: "twitch",
    url: "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/2.0",
  };

  const samples = [
    {
      username: "StreamerPro",
      role: "broadcaster",
      color: "#ffd700",
      tokens: [{ type: "text", text: "Welcome to the stream everyone! 💜" }],
    },
    {
      username: "ModSquad",
      role: "moderator",
      color: "#00ff7f",
      tokens: [{ type: "text", text: "Remember to keep chat friendly!" }],
    },
    {
      username: "SuperFan42",
      role: "subscriber",
      color: "#ffd166",
      tokens: [{ type: "text", text: "Been subbed for 12 months " }, kappa],
    },
    {
      username: "GenerousGifter",
      role: "vip",
      color: "#ff5c8d",
      tokens: [{ type: "text", text: "Love the new overlay!" }],
    },
    {
      username: "NewViewer",
      role: "guest",
      color: "#7fd1ff",
      tokens: [{ type: "text", text: "First time here, this is awesome!" }],
    },
    {
      username: "LoyalLurker",
      role: "follower",
      color: "#2ecc71",
      tokens: [{ type: "text", text: "Following since day one 🎉" }],
    },
  ];

  console.log("[twitch] DEMO mode active — cycling sample chat messages.");

  let i = 0;
  const emit = () => {
    const sample = samples[i % samples.length];
    i += 1;
    onMessage({
      id: randomUUID(),
      username: sample.username,
      role: sample.role,
      color: sample.color,
      badges: config.showBadges
        ? [{ type: sample.role, label: badgeForRole(sample.role) }]
        : [],
      tokens: sample.tokens,
      timestamp: Date.now(),
    });
  };

  emit();
  setInterval(emit, 2500);
}

function badgeForRole(role) {
  return (
    {
      broadcaster: "🎥",
      moderator: "🛡️",
      vip: "💎",
      subscriber: "⭐",
      follower: "❤️",
      guest: "👋",
    }[role] || "👋"
  );
}

/**
 * Entry point: connect to Twitch when a channel is configured, otherwise run
 * the demo so a fresh checkout shows something immediately.
 */
function startChat({ config, onMessage, onClear }) {
  if (!process.env.TWITCH_CHANNEL) {
    console.warn("[twitch] TWITCH_CHANNEL not set — starting DEMO mode.");
    startDemoMode({ config, onMessage });
    return;
  }
  connectToTwitch({ config, onMessage, onClear });
}

module.exports = { startChat };
