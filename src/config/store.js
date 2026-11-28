const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'database.json');
const TEMP_PATH = path.join(DATA_DIR, 'database.tmp.json');

function envId(name) {
  const val = process.env[name];
  if (!val) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function createDefaultGuildData() {
  const welcomeChannel = envId('WELCOME_CHANNEL_ID');
  const goodbyeChannel = envId('GOODBYE_CHANNEL_ID');
  const nitroChannel = envId('NITRO_CHANNEL_ID');
  const inviteChannel = envId('INVITE_CHANNEL_ID');
  const verifyRole = envId('VERIFY_ROLE_ID');
  const unverifiedRole = envId('UNVERIFIED_ROLE_ID');
  const verifyLog = envId('VERIFY_LOG_CHANNEL_ID');
  const modlogChannel = envId('MODLOG_CHANNEL_ID');

  const ticketCategory = envId('TICKET_CATEGORY_ID');
  const ticketCreatorCategory = envId('TICKET_CREATOR_CATEGORY_ID');
  const ticketSupportCategory = envId('TICKET_SUPPORT_CATEGORY_ID');
  const ticketStaffRole = envId('TICKET_STAFF_ROLE_ID');
  const ticketLogChannel = envId('TICKET_LOG_CHANNEL_ID');

  const suggestionsChannel = envId('SUGGESTIONS_CHANNEL_ID');
  const feedbackChannel = envId('FEEDBACK_CHANNEL_ID') || suggestionsChannel;

  return {
    welcome: {
      enabled: Boolean(welcomeChannel),
      channelId: welcomeChannel,
      message: 'Welcome {user} to **{server}**! You are member **#{memberCount}**.',
    },
    goodbye: {
      enabled: Boolean(goodbyeChannel),
      channelId: goodbyeChannel,
      message: 'Goodbye **{username}**! Thank you for being part of **{server}**.',
    },
    nitro: {
      enabled: Boolean(nitroChannel),
      channelId: nitroChannel,
    },
    invites: {
      enabled: Boolean(inviteChannel),
      channelId: inviteChannel,
    },
    verify: {
      enabled: Boolean(verifyRole),
      roleId: verifyRole,
      unverifiedRoleId: unverifiedRole,
      logChannelId: verifyLog,
    },
    modlog: {
      enabled: Boolean(modlogChannel),
      channelId: modlogChannel,
    },
    ticket: {
      enabled: Boolean(
        ticketCategory ||
          ticketCreatorCategory ||
          ticketSupportCategory ||
          ticketStaffRole ||
          ticketLogChannel
      ),
      categoryId: ticketCategory,
      creatorCategoryId: ticketCreatorCategory,
      supportCategoryId: ticketSupportCategory,
      staffRoleId: ticketStaffRole,
      logChannelId: ticketLogChannel,
      counter: 0,
    },
    suggestions: {
      enabled: Boolean(suggestionsChannel),
      channelId: suggestionsChannel,
    },
    feedback: {
      enabled: Boolean(feedbackChannel),
      channelId: feedbackChannel,
    },
    inviteStats: {},
    invitedBy: {},
    warnings: {},
    suggestionItems: {},
  };
}

class Store {
  constructor() {
    this.data = { guilds: {} };
    this.writeQueue = Promise.resolve();
    this._load();
  }

  _ensureDataDir() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  _load() {
    this._ensureDataDir();
    if (!fs.existsSync(DB_PATH)) {
      this._saveSync();
      return;
    }
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.guilds) {
        this.data = parsed;
      }
    } catch (error) {
      console.error('[Store] Failed to load database.json, starting with empty state:', error);
    }
  }

  _saveSync() {
    this._ensureDataDir();
    fs.writeFileSync(DB_PATH, JSON.stringify(this.data, null, 2), 'utf8');
  }

  save() {
    const payload = JSON.stringify(this.data, null, 2);
    this.writeQueue = this.writeQueue
      .then(async () => {
        this._ensureDataDir();
        await fs.promises.writeFile(TEMP_PATH, payload, 'utf8');
        await fs.promises.rename(TEMP_PATH, DB_PATH);
      })
      .catch((error) => {
        console.error('[Store] Failed to save database:', error);
      });
    return this.writeQueue;
  }

  _applyEnvFallbacks(guild, defaults) {
    const sectionsWithChannel = [
      'welcome',
      'goodbye',
      'nitro',
      'invites',
      'modlog',
      'suggestions',
      'feedback',
    ];

    for (const sec of sectionsWithChannel) {
      if (!guild[sec].channelId && defaults[sec].channelId) {
        guild[sec].channelId = defaults[sec].channelId;
        guild[sec].enabled = true;
      }
    }

    if (!guild.verify.roleId && defaults.verify.roleId) {
      guild.verify.roleId = defaults.verify.roleId;
      guild.verify.enabled = true;
    }
    if (!guild.verify.unverifiedRoleId && defaults.verify.unverifiedRoleId) {
      guild.verify.unverifiedRoleId = defaults.verify.unverifiedRoleId;
    }
    if (!guild.verify.logChannelId && defaults.verify.logChannelId) {
      guild.verify.logChannelId = defaults.verify.logChannelId;
    }

    if (!guild.ticket.categoryId && defaults.ticket.categoryId) {
      guild.ticket.categoryId = defaults.ticket.categoryId;
    }
    if (!guild.ticket.creatorCategoryId && defaults.ticket.creatorCategoryId) {
      guild.ticket.creatorCategoryId = defaults.ticket.creatorCategoryId;
    }
    if (!guild.ticket.supportCategoryId && defaults.ticket.supportCategoryId) {
      guild.ticket.supportCategoryId = defaults.ticket.supportCategoryId;
    }
    if (!guild.ticket.staffRoleId && defaults.ticket.staffRoleId) {
      guild.ticket.staffRoleId = defaults.ticket.staffRoleId;
    }
    if (!guild.ticket.logChannelId && defaults.ticket.logChannelId) {
      guild.ticket.logChannelId = defaults.ticket.logChannelId;
    }
    if (!guild.ticket.enabled && defaults.ticket.enabled) {
      guild.ticket.enabled = true;
    }
  }

  getGuild(guildId) {
    const defaults = createDefaultGuildData();
    if (!this.data.guilds[guildId]) {
      this.data.guilds[guildId] = defaults;
      this.save();
    } else {
      const guild = this.data.guilds[guildId];
      for (const key of Object.keys(defaults)) {
        if (guild[key] === undefined) {
          guild[key] = defaults[key];
        } else if (
          typeof defaults[key] === 'object' &&
          defaults[key] !== null &&
          !Array.isArray(defaults[key])
        ) {
          guild[key] = { ...defaults[key], ...guild[key] };
        }
      }
      this._applyEnvFallbacks(guild, defaults);
    }
    return this.data.guilds[guildId];
  }

  updateSection(guildId, section, patch) {
    const guild = this.getGuild(guildId);
    guild[section] = { ...guild[section], ...patch };
    this.save();
    return guild[section];
  }

  _ensureInviteStat(guild, userId) {
    if (!guild.inviteStats[userId]) {
      guild.inviteStats[userId] = { regular: 0, left: 0, fake: 0, bonus: 0 };
    }
    return guild.inviteStats[userId];
  }

  recordJoinInvite(guildId, memberId, { inviterId, code, type, isFake = false }) {
    const guild = this.getGuild(guildId);
    guild.invitedBy[memberId] = { inviterId: inviterId || null, code: code || null, type };

    if (inviterId && inviterId !== memberId) {
      const stat = this._ensureInviteStat(guild, inviterId);
      if (isFake) {
        stat.fake += 1;
      } else {
        stat.regular += 1;
      }
    }
    this.save();
  }

  recordLeaveInvite(guildId, memberId) {
    const guild = this.getGuild(guildId);
    const record = guild.invitedBy[memberId];
    if (record && record.inviterId && record.inviterId !== memberId) {
      const stat = this._ensureInviteStat(guild, record.inviterId);
      stat.left += 1;
      this.save();
    }
    return record || null;
  }

  addBonusInvites(guildId, userId, amount) {
    const guild = this.getGuild(guildId);
    const stat = this._ensureInviteStat(guild, userId);
    stat.bonus += amount;
    this.save();
    return this.getInviteTotals(guildId, userId);
  }

  resetUserInvites(guildId, userId) {
    const guild = this.getGuild(guildId);
    guild.inviteStats[userId] = { regular: 0, left: 0, fake: 0, bonus: 0 };
    this.save();
  }

  resetAllInvites(guildId) {
    const guild = this.getGuild(guildId);
    guild.inviteStats = {};
    guild.invitedBy = {};
    this.save();
  }

  getInviteTotals(guildId, userId) {
    const guild = this.getGuild(guildId);
    const stat = guild.inviteStats[userId] || { regular: 0, left: 0, fake: 0, bonus: 0 };
    const total = Math.max(0, stat.regular - stat.left - stat.fake + stat.bonus);
    return { ...stat, total };
  }

  getInviteLeaderboard(guildId, limit = 10) {
    const guild = this.getGuild(guildId);
    return Object.entries(guild.inviteStats)
      .map(([userId]) => ({
        userId,
        ...this.getInviteTotals(guildId, userId),
      }))
      .filter((entry) => entry.total > 0 || entry.regular > 0 || entry.bonus !== 0)
      .sort((a, b) => b.total - a.total || b.regular - a.regular)
      .slice(0, limit);
  }

  addWarning(guildId, userId, moderatorId, reason) {
    const guild = this.getGuild(guildId);
    if (!guild.warnings[userId]) {
      guild.warnings[userId] = [];
    }
    const warning = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      moderatorId,
      reason,
      timestamp: Date.now(),
    };
    guild.warnings[userId].push(warning);
    this.save();
    return warning;
  }

  getWarnings(guildId, userId) {
    const guild = this.getGuild(guildId);
    return guild.warnings[userId] || [];
  }

  clearWarnings(guildId, userId) {
    const guild = this.getGuild(guildId);
    const count = (guild.warnings[userId] || []).length;
    delete guild.warnings[userId];
    this.save();
    return count;
  }

  nextTicketNumber(guildId) {
    const guild = this.getGuild(guildId);
    guild.ticket.counter += 1;
    this.save();
    return guild.ticket.counter;
  }

  createSuggestion(guildId, messageId, authorId, title, content) {
    const guild = this.getGuild(guildId);
    guild.suggestionItems[messageId] = {
      messageId,
      authorId,
      title,
      content,
      upvotes: [],
      downvotes: [],
      status: 'pending',
      reviewedBy: null,
      createdAt: Date.now(),
    };
    this.save();
    return guild.suggestionItems[messageId];
  }

  getSuggestion(guildId, messageId) {
    const guild = this.getGuild(guildId);
    return guild.suggestionItems[messageId] || null;
  }

  voteSuggestion(guildId, messageId, userId, direction) {
    const item = this.getSuggestion(guildId, messageId);
    if (!item) return null;

    item.upvotes = item.upvotes.filter((id) => id !== userId);
    item.downvotes = item.downvotes.filter((id) => id !== userId);

    if (direction === 'up') {
      item.upvotes.push(userId);
    } else if (direction === 'down') {
      item.downvotes.push(userId);
    }

    this.save();
    return item;
  }

  setSuggestionStatus(guildId, messageId, status, reviewerId) {
    const item = this.getSuggestion(guildId, messageId);
    if (!item) return null;
    item.status = status;
    item.reviewedBy = reviewerId;
    this.save();
    return item;
  }
}

module.exports = new Store();
