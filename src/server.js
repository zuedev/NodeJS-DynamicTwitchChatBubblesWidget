"use strict";

require("dotenv").config();

const path = require("path");
const fs = require("fs");
const http = require("http");
const express = require("express");
const { Server } = require("socket.io");

const { startChat } = require("./twitch");

const PORT = Number(process.env.PORT) || 3000;
const ROOT = path.join(__dirname, "..");

// Recognised viewer roles (used to validate background image filenames).
const ROLES = [
  "guest",
  "follower",
  "subscriber",
  "vip",
  "moderator",
  "broadcaster",
];

const BACKGROUNDS_DIR = path.join(
  ROOT,
  "public",
  "images",
  "bubbleBackgrounds",
);
const BACKGROUNDS_URL = "/images/bubbleBackgrounds";

/**
 * Read an image's intrinsic aspect ratio (width / height) from its header.
 * Supports PNG and GIF (the formats most likely used for overlay art); other
 * formats return null and the overlay falls back to a default ratio.
 *
 * @param {string} filePath absolute path to the image.
 * @returns {number|null} width / height, or null if it can't be determined.
 */
function readImageAspect(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(32);
    fs.readSync(fd, buf, 0, 32, 0);

    // PNG: 8-byte signature, then IHDR with width@16 height@20 (big-endian).
    const PNG_SIG = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    if (buf.subarray(0, 8).equals(PNG_SIG)) {
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      if (w && h) return w / h;
    }

    // GIF: "GIF" magic, then width@6 height@8 (little-endian).
    if (buf.subarray(0, 3).toString("ascii") === "GIF") {
      const w = buf.readUInt16LE(6);
      const h = buf.readUInt16LE(8);
      if (w && h) return w / h;
    }
  } catch {
    /* unreadable header -> fall back to default ratio */
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
  return null;
}

/**
 * Discover custom per-role bubble background images.
 *
 * Any file named "<role>Message.<ext>" (e.g. followerMessage.png) inside
 * public/images/bubbleBackgrounds is mapped to its role. Roles without a
 * matching image simply fall back to the CSS styling. Re-read on every
 * request so dropping in a new image only requires refreshing the overlay.
 *
 * @returns {Record<string, { url: string, aspect: number|null }>} role -> art.
 */
function discoverRoleBackgrounds() {
  const map = {};
  let files;
  try {
    files = fs.readdirSync(BACKGROUNDS_DIR);
  } catch {
    return map; // directory missing -> no custom backgrounds
  }

  for (const file of files) {
    const match = /^(.+)Message\.(png|jpe?g|gif|webp|svg)$/i.exec(file);
    if (!match) continue;
    const role = match[1].toLowerCase();
    if (ROLES.includes(role)) {
      map[role] = {
        url: `${BACKGROUNDS_URL}/${encodeURIComponent(file)}`,
        aspect: readImageAspect(path.join(BACKGROUNDS_DIR, file)),
      };
    }
  }
  return map;
}

/**
 * Load the widget configuration from config.json, falling back to sane
 * defaults if the file is missing or malformed.
 */
function loadConfig() {
  const defaults = {
    messageDuration: 15000,
    maxMessages: 10,
    fadeOutAnimation: true,
    showBadges: true,
    showAvatars: false,
    enableEmotes: true,
    emoteProviders: ["twitch", "bttv", "ffz", "7tv"],
    bubbleStyles: {},
  };

  try {
    const raw = fs.readFileSync(path.join(ROOT, "config.json"), "utf-8");
    return { ...defaults, ...JSON.parse(raw) };
  } catch (err) {
    console.warn(
      `[server] Could not read config.json (${err.message}); using defaults.`,
    );
    return defaults;
  }
}

const config = loadConfig();

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// Serve the overlay (index.html, css, js) as static assets.
app.use(express.static(path.join(ROOT, "public")));

// Expose the runtime configuration to the browser overlay.
app.get("/api/config", (_req, res) => {
  // roleBackgrounds is resolved per request so freshly added artwork applies
  // after an overlay refresh (no server restart needed).
  res.json({ ...config, roleBackgrounds: discoverRoleBackgrounds() });
});

// Simple health endpoint, handy for OBS / uptime checks.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

io.on("connection", (socket) => {
  console.log(`[server] Overlay connected (${socket.id}).`);
  socket.on("disconnect", () => {
    console.log(`[server] Overlay disconnected (${socket.id}).`);
  });
});

// Wire the Twitch chat (or demo) source to the connected overlays.
startChat({
  config,
  onMessage: (message) => io.emit("chat-message", message),
  onClear: () => io.emit("clear-chat"),
});

server.listen(PORT, () => {
  const backgrounds = Object.keys(discoverRoleBackgrounds());
  console.log("");
  console.log("  💬  Dynamic Twitch Chat Bubbles Widget");
  console.log(`  ➜  Overlay URL: http://localhost:${PORT}`);
  console.log("  ➜  Add this URL as a Browser Source in OBS / Streamlabs.");
  if (backgrounds.length) {
    console.log(`  ➜  Custom bubble backgrounds: ${backgrounds.join(", ")}`);
  }
  console.log("");
});
