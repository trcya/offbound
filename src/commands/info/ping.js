const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { COLORS } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder().setName('ping').setDescription('Check bot latency and uptime'),

  async execute(interaction) {
    const start = Date.now();
    await interaction.deferReply();
    const roundtrip = Date.now() - start;
    const wsPing = Math.max(0, Math.round(interaction.client.ws.ping));

    const embed = new EmbedBuilder()
      .setColor(COLORS.INFO)
      .setTitle('🏓 Pong!')
      .addFields(
        { name: 'Roundtrip Latency', value: `\`${roundtrip}ms\``, inline: true },
        { name: 'WebSocket Ping', value: `\`${wsPing}ms\``, inline: true },
        {
          name: 'Uptime',
          value: `\`${Math.floor(process.uptime())}s\``,
          inline: true,
        }
      )
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  },
};
