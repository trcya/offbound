const { Events } = require('discord.js');
const { deleteInvite } = require('../utils/inviteCache');

module.exports = {
  name: Events.InviteDelete,
  async execute(invite) {
    if (!invite.guild) return;
    deleteInvite(invite.guild.id, invite.code);
  },
};
