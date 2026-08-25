# Telegram AI Moderation & Automation Bot (Node.js)

A production-ready Telegram group moderation, automation, and AI security bot built in **JavaScript and Node.js** using `Telegraf`, `better-sqlite3`, `node-schedule`, `@google/genai` (Google Gemini AI), and `Express`.

---

## 🚀 Features Overview

1. **Group Moderation Core**:
   - **`/mute <duration>`**: Reply-based temporary mute (e.g. `/mute 10m`, `/mute 1h`, `/mute 2d`). Automatically restores messaging permissions upon expiration. Mute timers are saved to SQLite and rehydrated on startup to survive bot restarts. Rejects invalid durations (e.g. `/mute 10x`).
   - **`/unmute @username`**: Restores user permissions.
   - **`/kick @username`**: Removes user from group with owner & administrator protection.
   - **`/warn @username [reason]`**: Issues warnings with configurable auto-mute/kick thresholds.
   - **`/warnings @username` & `/resetwarns @username`**: Manage user warning history.
   - **`/ignore @username` & `/unignore @username`**: Per-user message filtering rule. Automatically and silently deletes every eligible message sent by ignored users without public replies, warnings, or AI execution.

2. **Controlled Message Repetition**:
   - **`/repeat <count> <message>`**: Sends message N times up to the configured safe limit (`repeat_max_count`) with rate-limiting.

3. **Protection & Security**:
   - **Anti-Link (`/antilink on|off`)**: Deletes prohibited links from non-admin members.
   - **Anti-Spam / Flood (`/antispam on|off`)**: Detects high-frequency messaging (>5 msgs in 5s) and warns user.
   - **AI Security Guard (`/aimod on|off`)**: Integrates Google Gemini AI (`@google/genai` SDK) to classify messages into `SPAM`, `ADVERTISEMENT`, `ABUSE`, `SUSPICIOUS`, or `NORMAL` with confidence scoring.

4. **Automation Engine (`/addrule`, `/delrule`, `/ruleslist`)**:
   - Create custom trigger-action pairs per group:
     - Triggers: `keyword`, `exact`, `regex`
     - Actions: `reply`, `delete`, `warn`, `notify_admin`

5. **Interactive UI & Statistics**:
   - **`/menu` / `/start`**: Interactive inline keyboard dashboard (Moderation, Automation, AI Guard, Statistics, Rules, Settings, Audit Logs).
   - **`/stats`**: Shows group statistics (total members, ignored users, messages today, deleted messages, spam detections, mutes, kicks, warnings).
   - **`/logs`**: Admin audit trail of moderation actions.

6. **Web Admin Panel API**:
   - Express REST API endpoints (`/api/group/:chatId/overview`, `/api/group/:chatId/logs`, `/api/group/:chatId/rules`) for web management dashboards.

---

## 🛠 Setup & Installation

### 1. Prerequisites
- Node.js v22.0.0 or higher
- Telegram Bot Token from [@BotFather](https://t.me/BotFather)
- Google Gemini API Key from Google AI Studio (optional, for AI Moderation)

### 2. Environment Configuration
Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Edit `.env` to set your credentials:

```env
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
GEMINI_API_KEY=your_gemini_api_key_here
DATABASE_PATH=bot_database.db
PORT=3000
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Running the Bot
```bash
npm start
```

### 5. Running Unit Tests
```bash
npm test
```

---

## 📁 Architecture & File Structure

```
Controller Bot/
├── package.json
├── src/
│   ├── index.js                  # Entry point & Telegraf router
│   ├── config.js                 # Environment configuration
│   ├── database/
│   │   ├── db.js                 # SQLite database initialization (better-sqlite3)
│   │   └── repositories/        # User, Group, Moderation, Automation, Log, Stats repos
│   ├── services/                 # Permission, Moderation, Automation, AI, Scheduler, Logging, Stats services
│   ├── handlers/                 # Command & Event handlers (Admin, Moderation, Automation, Menu, Stats)
│   ├── utils/                    # Duration parser, formatters, constants
│   └── web/
│       └── server.js             # Express Web Admin Panel REST API
└── tests/                        # Unit tests using node:test
```
