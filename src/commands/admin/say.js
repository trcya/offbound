const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
} = require('discord.js');
const { COLORS, successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('say')
    .setDescription('Send a message or announcement through the bot')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption((o) => o.setName('message').setDescription('Message content').setRequired(true))
    .addChannelOption((o) =>
      o
        .setName('channel')
        .setDescription('Target channel (default: current channel)')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    )
    .addBooleanOption((o) =>
      o.setName('embed').setDescription('Send as an Embed?').setRequired(false)
    ),

  async execute(interaction) {
    const text = interaction.options.getString('message', true);
    const channel = interaction.options.getChannel('channel') || interaction.channel;
    const asEmbed = interaction.options.getBoolean('embed') ?? false;

    if (asEmbed) {
      const embed = new EmbedBuilder()
        .setColor(COLORS.PRIMARY)
        .setDescription(text)
        .setFooter({ text: `Sent by ${interaction.user.tag}` })
        .setTimestamp();
      await channel.send({ embeds: [embed] });
    } else {
      await channel.send({ content: text });
    }

    return interaction.reply({
      embeds: [successEmbed('Message Sent', `Your message has been posted in <#${channel.id}>.`)],
      flags: MessageFlags.Ephemeral,
    });
  },
};
