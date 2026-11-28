const { Events, EmbedBuilder } = require('discord.js');
const store = require('../config/store');
const { resolveInviter } = require('../utils/inviteCache');
const { COLORS, formatTemplate } = require('../utils/embeds');

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    const { guild, user } = member;
    const config = store.getGuild(guild.id);

    // 1. Track invite
    const inviteInfo = await resolveInviter(guild);
    const isFake = Date.now() - user.createdTimestamp < THREE_DAYS_MS;

    if (!user.bot) {
      store.recordJoinInvite(guild.id, user.id, {
        inviterId: inviteInfo.inviterId,
        code: inviteInfo.code,
        type: inviteInfo.type,
        isFake,
      });
    }

    const inviterTotals = inviteInfo.inviterId
      ? store.getInviteTotals(guild.id, inviteInfo.inviterId)
      : null;

    const inviterText =
      inviteInfo.type === 'normal' && inviteInfo.inviterId
        ? `<@${inviteInfo.inviterId}>`
        : inviteInfo.type === 'vanity'
          ? 'Server Vanity URL'
          : 'Unknown';

    // 2. Assign unverified role if verification is enabled
    if (!user.bot && config.verify.enabled && config.verify.unverifiedRoleId) {
      const unverifiedRole = guild.roles.cache.get(config.verify.unverifiedRoleId);
      if (unverifiedRole) {
        await member.roles.add(unverifiedRole, 'Awaiting captcha verification').catch(() => {});
      }
    }

    // 3. Welcome message
    if (config.welcome.enabled && config.welcome.channelId) {
      const channel = guild.channels.cache.get(config.welcome.channelId);
      if (channel?.isTextBased()) {
        const description = formatTemplate(config.welcome.message, {
          user: `<@${user.id}>`,
          username: user.username,
          tag: user.tag,
          server: guild.name,
          memberCount: guild.memberCount,
          inviter: inviterText,
          invites: inviterTotals ? inviterTotals.total : 0,
        });

        const embed = new EmbedBuilder()
          .setColor(COLORS.SUCCESS)
          .setAuthor({
            name: `Welcome to ${guild.name}!`,
            iconURL: guild.iconURL({ dynamic: true }) || undefined,
          })
          .setTitle(`👋 Hello, ${user.username}!`)
          .setDescription(description)
          .setThumbnail(user.displayAvatarURL({ size: 256 }))
          .addFields(
            { name: 'Member #', value: `#${guild.memberCount}`, inline: true },
            {
              name: 'Account Created',
              value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
              inline: true,
            },
            { name: 'Invited By', value: inviterText, inline: true }
          )
          .setFooter({ text: `User ID: ${user.id}` })
          .setTimestamp();

        await channel.send({ content: `<@${user.id}>`, embeds: [embed] }).catch(() => {});
      }
    }

    // 5. Invite tracker log channel
    if (!user.bot && config.invites.enabled && config.invites.channelId) {
      const inviteChannel = guild.channels.cache.get(config.invites.channelId);
      if (inviteChannel?.isTextBased()) {
        let desc;
        if (inviteInfo.type === 'normal' && inviteInfo.inviterId) {
          desc =
            `<@${user.id}> joined using an invite from <@${inviteInfo.inviterId}> ` +
            `(code \`${inviteInfo.code}\`).\n` +
            `<@${inviteInfo.inviterId}> now has **${inviterTotals.total}** total invites` +
            (isFake ? ' *(flagged as fake: account < 3 days old)*.' : '.');
        } else if (inviteInfo.type === 'vanity') {
          desc = `<@${user.id}> joined via the **Server Vanity URL** (\`${inviteInfo.code}\`).`;
        } else {
          desc = `<@${user.id}> joined, but the invite link could not be determined.`;
        }

        const inviteEmbed = new EmbedBuilder()
          .setColor(COLORS.INFO)
          .setTitle('📨 Invite Tracker')
          .setDescription(desc)
          .setThumbnail(user.displayAvatarURL({ size: 128 }))
          .setTimestamp();

        await inviteChannel.send({ embeds: [inviteEmbed] }).catch(() => {});
      }
    }
  },
};
