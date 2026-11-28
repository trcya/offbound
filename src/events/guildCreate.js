const { Events, ActivityType } = require('discord.js');
const { cacheGuildInvites } = require('../utils/inviteCache');

module.exports = {
  name: Events.GuildCreate,
  async execute(guild, client) {
    await cacheGuildInvites(guild);
    client.user.setActivity(`${client.guilds.cache.size} server | /help`, {
      type: ActivityType.Watching,
    });
  },
};
