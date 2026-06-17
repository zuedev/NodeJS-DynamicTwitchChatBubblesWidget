/* global io */
(async function () {
  "use strict";

  const container = document.getElementById("chat-container");

  // Defaults mirror config.json so the overlay still works if the request fails.
  let config = {
    messageDuration: 15000,
    maxMessages: 10,
    fadeOutAnimation: true,
    showBadges: true,
    showAvatars: false,
    bubbleStyles: {},
  };

  try {
    const res = await fetch("/api/config");
    if (res.ok) {
      config = Object.assign(config, await res.json());
    }
  } catch (err) {
    console.warn("[widget] Falling back to default config:", err.message);
  }

  if (config.fadeOutAnimation === false) {
    document.body.classList.add("no-fade");
  }

  /**
   * Apply a role's configured colours as inline styles (overriding the CSS
   * fallbacks). Only the three documented properties are honoured.
   */
  function applyRoleStyle(bubble, role) {
    const style = (config.bubbleStyles || {})[role];
    if (!style) return;
    if (style.background) bubble.style.background = style.background;
    if (style.color) bubble.style.color = style.color;
    if (style.border) bubble.style.border = style.border;
  }

  /**
   * Render an ordered list of text/emote tokens into a parent node. Text is
   * inserted via text nodes (never innerHTML) to prevent any HTML injection
   * from chat messages.
   */
  function renderTokens(parent, tokens) {
    for (const token of tokens || []) {
      if (token.type === "emote" && token.url) {
        const img = document.createElement("img");
        img.className = "emote";
        img.src = token.url;
        img.alt = token.name || "";
        img.title = token.name || "";
        img.loading = "lazy";
        parent.appendChild(img);
      } else if (token.type === "text" && token.text) {
        parent.appendChild(document.createTextNode(token.text));
      }
    }
  }

  function createBubble(msg) {
    const role = msg.role || "guest";
    const bubble = document.createElement("div");
    bubble.className = `bubble ${role}`;

    // Use a custom background image for this role when one was discovered by
    // the server; otherwise fall back to the configured/CSS bubble styling.
    const background = (config.roleBackgrounds || {})[role];
    if (background && background.url) {
      bubble.classList.add("has-bg");
      bubble.style.backgroundImage = `url("${encodeURI(background.url)}")`;
      // Match the artwork's native proportions so it isn't distorted.
      if (background.aspect) {
        bubble.style.aspectRatio = String(background.aspect);
      }
    } else {
      applyRoleStyle(bubble, role);
    }

    const header = document.createElement("div");
    header.className = "bubble-header";

    if (config.showBadges && Array.isArray(msg.badges)) {
      for (const badge of msg.badges) {
        const span = document.createElement("span");
        span.className = "badge";
        span.textContent = badge.label || "";
        span.title = badge.type || "";
        header.appendChild(span);
      }
    }

    const username = document.createElement("span");
    username.className = "username";
    username.textContent = msg.username || "Anonymous";
    if (msg.color) username.style.color = msg.color;
    header.appendChild(username);

    bubble.appendChild(header);

    const body = document.createElement("div");
    body.className = "bubble-body";
    renderTokens(body, msg.tokens);
    bubble.appendChild(body);

    return bubble;
  }

  function removeBubble(bubble) {
    if (!bubble.isConnected) return;

    if (config.fadeOutAnimation === false) {
      bubble.remove();
      return;
    }

    bubble.classList.add("leaving");
    bubble.classList.remove("visible");

    let removed = false;
    const cleanup = () => {
      if (removed) return;
      removed = true;
      bubble.remove();
    };
    bubble.addEventListener("transitionend", cleanup, { once: true });
    // Fallback in case the transition never fires (e.g. element off-screen).
    setTimeout(cleanup, 1000);
  }

  function addBubble(msg) {
    const bubble = createBubble(msg);
    container.appendChild(bubble);

    // Trim the oldest bubbles once we exceed the configured maximum.
    const max = config.maxMessages || 10;
    while (container.children.length > max) {
      container.firstElementChild.remove();
    }

    // Next frame: flip to .visible so the enter transition plays.
    requestAnimationFrame(() => bubble.classList.add("visible"));

    if (config.messageDuration && config.messageDuration > 0) {
      setTimeout(() => removeBubble(bubble), config.messageDuration);
    }
  }

  // ----------------------------------------------------------------------
  // Socket wiring
  // ----------------------------------------------------------------------
  const socket = io();

  socket.on("connect", () => console.log("[widget] Connected to server."));
  socket.on("disconnect", () =>
    console.log("[widget] Disconnected from server."),
  );
  socket.on("chat-message", addBubble);
  socket.on("clear-chat", () => {
    container.replaceChildren();
  });
})();
