const { Events, EmbedBuilder } = require('discord.js');
const store = require('../config/store');
const { COLORS, formatTemplate } = require('../utils/embeds');

module.exports = {
  name: Events.GuildMemberRemove,
  async execute(member) {
    const { guild, user } = member;
    if (!user) return;

    const config = store.getGuild(guild.id);
    const inviteRecord = !user.bot ? store.recordLeaveInvite(guild.id, user.id) : null;

    // 1. Goodbye message
    if (config.goodbye.enabled && config.goodbye.channelId) {
      const channel = guild.channels.cache.get(config.goodbye.channelId);
      if (channel?.isTextBased()) {
        const description = formatTemplate(config.goodbye.message, {
          user: `<@${user.id}>`,
          username: user.username,
          tag: user.tag,
          server: guild.name,
          memberCount: guild.memberCount,
        });

        const joinedField = member.joinedTimestamp
          ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>`
          : 'Unknown';

        const embed = new EmbedBuilder()
          .setColor(COLORS.DANGER)
          .setAuthor({
            name: `Farewell from ${guild.name}`,
            iconURL: guild.iconURL({ dynamic: true }) || undefined,
          })
          .setTitle(`👋 Goodbye, ${user.username}`)
          .setDescription(description)
          .setThumbnail(user.displayAvatarURL({ size: 256 }))
          .addFields(
            { name: 'Remaining Members', value: `${guild.memberCount}`, inline: true },
            { name: 'Joined Server', value: joinedField, inline: true }
          )
          .setFooter({ text: `User ID: ${user.id}` })
          .setTimestamp();

        await channel.send({ embeds: [embed] }).catch(() => {});
      }
    }

    // 2. Invite leave log
    if (!user.bot && config.invites.enabled && config.invites.channelId && inviteRecord?.inviterId) {
      const inviteChannel = guild.channels.cache.get(config.invites.channelId);
      if (inviteChannel?.isTextBased()) {
        const totals = store.getInviteTotals(guild.id, inviteRecord.inviterId);
        const embed = new EmbedBuilder()
          .setColor(COLORS.WARNING)
          .setTitle('📤 Member Left (Invite Log)')
          .setDescription(
            `**${user.username}** has left the server.\n` +
              `Previously invited by <@${inviteRecord.inviterId}> ` +
              `(remaining total invites: **${totals.total}**).`
          )
          .setTimestamp();

        await inviteChannel.send({ embeds: [embed] }).catch(() => {});
      }
    }
  },
};
