const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { COLORS } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('Display a high-resolution avatar for a user')
    .addUserOption((o) => o.setName('user').setDescription('Target user').setRequired(false)),

  async execute(interaction) {
    const user = interaction.options.getUser('user') || interaction.user;
    const avatarUrl = user.displayAvatarURL({ size: 1024, dynamic: true });

    const embed = new EmbedBuilder()
      .setColor(COLORS.PRIMARY)
      .setTitle(`🖼️ Avatar — ${user.username}`)
      .setDescription(`[Download Avatar](${avatarUrl})`)
      .setImage(avatarUrl)
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  },
};
