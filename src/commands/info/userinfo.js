const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const store = require('../../config/store');
const { COLORS } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('View detailed information about yourself or another member')
    .addUserOption((o) => o.setName('user').setDescription('Member to inspect').setRequired(false)),

  async execute(interaction) {
    const user = interaction.options.getUser('user') || interaction.user;
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    const inviteStats = store.getInviteTotals(interaction.guild.id, user.id);

    const roles = member
      ? member.roles.cache
          .filter((r) => r.id !== interaction.guild.id)
          .sort((a, b) => b.position - a.position)
          .map((r) => `<@&${r.id}>`)
          .slice(0, 10)
          .join(' ') || 'None'
      : 'None';

    const embed = new EmbedBuilder()
      .setColor(COLORS.INFO)
      .setTitle(`👤 User Information — ${user.username}`)
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: '🆔 User ID', value: `\`${user.id}\``, inline: true },
        { name: '🤖 Bot', value: user.bot ? 'Yes' : 'No', inline: true },
        { name: '📨 Total Invites', value: `${inviteStats.total}`, inline: true },
        {
          name: '📅 Account Created',
          value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
          inline: true,
        },
        {
          name: '📥 Joined Server',
          value: member?.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'N/A',
          inline: true,
        },
        {
          name: '🚀 Booster Status',
          value: member?.premiumSinceTimestamp
            ? `Boosting since <t:${Math.floor(member.premiumSinceTimestamp / 1000)}:R>`
            : 'Not boosting',
          inline: true,
        },
        { name: '🎭 Roles', value: roles }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  },
};
