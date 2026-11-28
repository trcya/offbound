const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const store = require('../../config/store');
const { COLORS } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('invites')
    .setDescription('Check invite statistics for yourself or another member')
    .addUserOption((o) => o.setName('user').setDescription('Member to check').setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('user') || interaction.user;
    const stats = store.getInviteTotals(interaction.guild.id, target.id);

    const embed = new EmbedBuilder()
      .setColor(COLORS.INFO)
      .setAuthor({ name: target.tag, iconURL: target.displayAvatarURL({ size: 128 }) })
      .setTitle('📨 Invite Statistics')
      .setDescription(`<@${target.id}> has **${stats.total}** total active invites.`)
      .addFields(
        { name: '✅ Regular', value: `${stats.regular}`, inline: true },
        { name: '🚪 Left', value: `${stats.left}`, inline: true },
        { name: '⚠️ Fake', value: `${stats.fake}`, inline: true },
        { name: '🎁 Bonus', value: `${stats.bonus}`, inline: true }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  },
};
