const { Events } = require('discord.js');
const { setInvite } = require('../utils/inviteCache');

module.exports = {
  name: Events.InviteCreate,
  async execute(invite) {
    if (!invite.guild) return;
    setInvite(invite.guild.id, invite.code, invite.uses ?? 0, invite.inviter?.id ?? null);
  },
};
