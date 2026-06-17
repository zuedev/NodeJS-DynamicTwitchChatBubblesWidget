# NodeJS-DynamicTwitchChatBubblesWidget

> A dynamic, customizable Twitch chat widget for stream overlays.

A dynamic, customizable Twitch chat widget for stream overlays. Displays your Twitch channel's chat as stylish chat bubbles—similar to StreamLabs' chat widget—but with distinct bubble styles based on viewer roles: **guests**, **followers**, **subscribers**, **moderators**, **VIPs**, and **broadcasters**.

## ✨ Features

- 🎨 **Role-Based Bubble Styling** — Unique bubble designs for guests, followers, subscribers, moderators, VIPs, and broadcasters.
- 💬 **Real-Time Chat** — Connects directly to Twitch IRC for instant message display.
- 🎭 **Customizable Themes** — Easily modify colors, fonts, animations, and bubble shapes via CSS.
- ⚡ **Lightweight Overlay** — Designed as a browser source for OBS, Streamlabs, or any streaming software.
- 🔧 **Configurable** — Adjust message duration, fade animations, badges, emotes, and more.
- 😀 **Emote Support** — Renders Twitch, BTTV, FFZ, and 7TV emotes.

## 📸 Preview

> _Add a screenshot or GIF of your widget here_

```
┌─────────────────────────────────────┐
│  💜 Broadcaster: Welcome everyone!   │
│        ┌──────────────────────────┐  │
│        │ ⭐ Subscriber: Hey there!│  │
│        └──────────────────────────┘  │
│  🛡️ Moderator: Rules in chat.        │
│        ┌──────────────────────────┐  │
│        │ Guest: First time here!  │  │
│        └──────────────────────────┘  │
└─────────────────────────────────────┘
```

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v25.0.0 or higher
- npm or yarn
- A Twitch account
- A Twitch OAuth token ([generate one here](https://twitchtokengenerator.com/))

### Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/yourusername/NodeJS-DynamicTwitchChatBubblesWidget.git
   cd NodeJS-DynamicTwitchChatBubblesWidget
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure your environment:**

   Create a `.env` file in the root directory:

   ```env
   TWITCH_CHANNEL=your_channel_name
   TWITCH_USERNAME=your_bot_username
   TWITCH_OAUTH_TOKEN=oauth:your_token_here
   TWITCH_CLIENT_ID=your_client_id
   PORT=3000
   ```

4. **Start the server:**
   ```bash
   npm start
   ```

## 🎥 Usage

1. Once the server is running, open your browser to:

   ```
   http://localhost:3000
   ```

2. **Add as a Browser Source** in OBS / Streamlabs / XSplit:
   - **URL:** `http://localhost:3000`
   - **Width:** `400` (recommended)
   - **Height:** `800` (recommended)
   - ✅ Check "Refresh browser when scene becomes active"

3. Your chat bubbles will now appear live as messages come in! 🎉

## ⚙️ Configuration

Edit `config.json` to customize the widget's behavior:

```json
{
  "messageDuration": 15000,
  "maxMessages": 10,
  "fadeOutAnimation": true,
  "showBadges": true,
  "showAvatars": false,
  "enableEmotes": true,
  "emoteProviders": ["twitch", "bttv", "ffz", "7tv"],
  "bubbleStyles": {
    "guest": { "background": "#3a3a3a", "color": "#ffffff", "border": "none" },
    "follower": {
      "background": "#1f8b4c",
      "color": "#ffffff",
      "border": "1px solid #2ecc71"
    },
    "subscriber": {
      "background": "#5c25c5",
      "color": "#ffffff",
      "border": "1px solid #9146FF"
    },
    "vip": {
      "background": "#e91e63",
      "color": "#ffffff",
      "border": "1px solid #ff5c8d"
    },
    "moderator": {
      "background": "#0e7a36",
      "color": "#ffffff",
      "border": "2px solid #00ff7f"
    },
    "broadcaster": {
      "background": "#9146FF",
      "color": "#ffffff",
      "border": "2px solid #ffd700"
    }
  }
}
```

### Configuration Options

| Option             | Type      | Default | Description                                 |
| ------------------ | --------- | ------- | ------------------------------------------- |
| `messageDuration`  | `number`  | `15000` | How long (ms) a bubble stays before fading. |
| `maxMessages`      | `number`  | `10`    | Maximum number of bubbles shown at once.    |
| `fadeOutAnimation` | `boolean` | `true`  | Enable fade-out transition when removing.   |
| `showBadges`       | `boolean` | `true`  | Display Twitch role badges in bubbles.      |
| `showAvatars`      | `boolean` | `false` | Display user profile avatars.               |
| `enableEmotes`     | `boolean` | `true`  | Render emotes within messages.              |
| `emoteProviders`   | `array`   | `[...]` | Which emote providers to support.           |

## 🎨 Customizing Styles

For deeper visual customization, edit the stylesheet located at:

```
/public/css/bubbles.css
```

Each role has its own CSS class for full control over animations, gradients, shadows, and shapes:

```css
.bubble.subscriber {
  background: linear-gradient(135deg, #5c25c5, #9146ff);
  border-radius: 18px;
  box-shadow: 0 4px 12px rgba(145, 70, 255, 0.4);
}
```

## 📁 Project Structure

```
NodeJS-DynamicTwitchChatBubblesWidget/
├── public/
│   ├── css/
│   │   └── bubbles.css       # Bubble styles per role
│   ├── js/
│   │   └── widget.js         # Client-side rendering & socket logic
│   └── index.html            # Widget overlay page
├── src/
│   ├── twitch.js             # Twitch IRC connection & message parsing
│   ├── roles.js              # Determines viewer role/tier
│   └── server.js             # Express + WebSocket server
├── config.json               # Widget configuration
├── .env                      # Environment variables (not committed)
├── package.json
└── README.md
```

## 🛠️ Tech Stack

- **Node.js** + **Express** — Web server
- **tmi.js** — Twitch chat client
- **Socket.IO** — Real-time communication between server and overlay
- **Vanilla JS / CSS** — Lightweight front-end rendering

## 🤝 Contributing

Contributions are welcome! Feel free to:

1. Fork the project
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 🐛 Troubleshooting

| Issue                         | Solution                                                         |
| ----------------------------- | ---------------------------------------------------------------- |
| Chat not appearing            | Verify your `TWITCH_OAUTH_TOKEN` and `TWITCH_CHANNEL` in `.env`. |
| "Login authentication failed" | Regenerate your OAuth token; ensure it includes `oauth:` prefix. |
| Emotes not loading            | Check `emoteProviders` config and your internet connection.      |
| Overlay is blank in OBS       | Ensure the server is running and the URL/port are correct.       |

## 🙏 Acknowledgments

- [tmi.js](https://github.com/tmijs/tmi.js) — Twitch Messaging Interface
- [Twitch API](https://dev.twitch.tv/docs/) — Badges, emotes & user data
- Inspired by [StreamLabs](https://streamlabs.com/) chat widgets

---

> Made with 💜 for the Twitch streaming community.
