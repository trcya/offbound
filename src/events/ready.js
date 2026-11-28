const { Events, ActivityType } = require('discord.js');
const { cacheGuildInvites } = require('../utils/inviteCache');

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    console.log(`[Bot] Logged in as ${client.user.tag} (${client.guilds.cache.size} servers)`);

    client.user.setActivity(`${client.guilds.cache.size} servers | /help`, {
      type: ActivityType.Watching,
    });

    for (const guild of client.guilds.cache.values()) {
      await cacheGuildInvites(guild);
    }
    console.log('[Bot] Invite cache loaded successfully.');
  },
};
