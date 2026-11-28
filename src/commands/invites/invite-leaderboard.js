const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const store = require('../../config/store');
const { COLORS } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('invite-leaderboard')
    .setDescription('View the Top 10 inviters in this server'),

  async execute(interaction) {
    const entries = store.getInviteLeaderboard(interaction.guild.id, 10);

    const description =
      entries.length === 0
        ? 'No invite statistics have been recorded in this server yet.'
        : entries
            .map((entry, idx) => {
              const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `**#${idx + 1}**`;
              return `${medal} <@${entry.userId}> — **${entry.total}** invites (\`${entry.regular}\` regular, \`${entry.left}\` left, \`${entry.fake}\` fake, \`${entry.bonus}\` bonus)`;
            })
            .join('\n');

    const embed = new EmbedBuilder()
      .setColor(COLORS.PRIMARY)
      .setTitle(`🏆 Invite Leaderboard — ${interaction.guild.name}`)
      .setDescription(description)
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  },
};
