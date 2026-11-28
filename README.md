# Discord Multipurpose Bot (Node.js / discord.js v14)

A full-featured English Discord bot featuring **Welcome**, **Goodbye**, **Nitro Boost Tracker**, **Invite Tracker**, **5-Digit Random Captcha Verification (PNG + Modal)**, **Dual Ticket System (Content Creator & Support/Help) with HTML Transcripts**, **Suggestions & Feedback**, and **Moderation**.

## Features
1. **Welcome & Goodbye** — Automatic embeds with user avatar, member count, account age, inviter info, and customizable templates (`{user}`, `{username}`, `{server}`, `{memberCount}`, `{inviter}`, `{invites}`).
2. **Nitro Boost System** — Automatic announcements when members boost or stop boosting (`guildMemberUpdate`), plus `/nitro` to inspect server boost tier, count, and active boosters.
3. **Invite Tracker** — Tracks who invited each new member (including Vanity URLs and new accounts < 3 days flagged as fake), with `/invites`, `/invite-leaderboard`, and `/manage-invites`.
4. **5-Digit Random Captcha Verification** — Generates a real-time PNG captcha with 5 random digits (zero native dependencies), 2-minute timeout, 3 max attempts, **New Code** button, and modal submission.
5. **Dual Ticket System** (`/ticket-panel`):
   - **Content Creator** (`creator-XXXX-username`): Collects platform/channel link & partnership details via modal.
   - **Support & Help** (`support-XXXX-username`): Collects subject & issue description via modal.
   - Supports separate category IDs (`TICKET_CREATOR_CATEGORY_ID` and `TICKET_SUPPORT_CATEGORY_ID`) or a shared `TICKET_CATEGORY_ID`.
   - Automatically generates an **HTML transcript** when closed, sent to `TICKET_LOG_CHANNEL_ID` and DM'd to the ticket owner.
6. **Suggestions & Feedback**:
   - `/suggest` or **Submit Suggestion** button on `/feedback-panel` — posts interactive suggestion embeds with 👍 Upvote, 👎 Downvote, and staff ✅ Approve / ❌ Deny buttons.
   - `/feedback` or **Submit Feedback** button on `/feedback-panel` — posts 1–5 star feedback embeds to your feedback channel.
7. **Standard Server Utilities & Moderation**:
   - **Moderation & Mod-Log**: `/kick`, `/ban`, `/unban`, `/timeout`, `/clear`, `/warn add|list|clear`.
   - **Info & Utility**: `/help`, `/ping`, `/serverinfo`, `/userinfo`, `/avatar`, `/say`.

## Setup & Installation

1. **Create a Bot in the [Discord Developer Portal](https://discord.com/developers/applications)**:
   - Under **Bot → Privileged Gateway Intents**, enable:
     - `SERVER MEMBERS INTENT` (required for Welcome, Goodbye, Verify, Nitro)
     - `MESSAGE CONTENT INTENT`
   - Invite the bot via **OAuth2 → URL Generator** with scopes `bot` and `applications.commands` and permissions (`Administrator`, or Manage Roles, Manage Channels, Kick/Ban/Moderate Members, Manage Messages, Manage Guild, Send Messages, Embed Links, Attach Files).

2. **Configure `.env`**:
   Copy `.env.example` to `.env` and fill in your tokens, channel IDs, category IDs, and role IDs:
   ```powershell
   Copy-Item .env.example .env
   ```
   All channel/role/category IDs filled in `.env` are automatically loaded as defaults for your server (and can also be adjusted per-server with `/setup`).

3. **Deploy Slash Commands**:
   ```powershell
   npm run deploy
   ```

4. **Start the Bot**:
   ```powershell
   npm start
   ```

## Posting Interactive Panels
- Run `/verify-panel` in your verification channel.
- Run `/ticket-panel` in your ticket channel (provides **Content Creator** and **Support & Help** buttons).
- Run `/feedback-panel` in your suggestions/feedback channel (provides **Submit Suggestion** and **Submit Feedback** buttons).
- Run `/setup status` anytime to verify all active IDs and modules.
