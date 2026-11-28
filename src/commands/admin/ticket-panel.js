const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const store = require('../../config/store');
const { COLORS, errorEmbed, successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ticket-panel')
    .setDescription('Send the Ticket panel (Content Creator & Support/Help) to a channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption((o) =>
      o
        .setName('channel')
        .setDescription('Target channel (default: current channel)')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    )
    .addStringOption((o) => o.setName('title').setDescription('Custom panel title').setRequired(false))
    .addStringOption((o) =>
      o.setName('description').setDescription('Custom panel description').setRequired(false)
    ),

  async execute(interaction) {
    const config = store.getGuild(interaction.guild.id);
    if (!config.ticket.enabled) {
      return interaction.reply({
        embeds: [
          errorEmbed(
            'Tickets Disabled',
            'Run `/setup ticket enabled:true` or set ticket IDs in `.env` first.'
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
    const title = interaction.options.getString('title') || `🎫 Ticket Center — ${interaction.guild.name}`;
    const description =
      interaction.options.getString('description') ||
      `Select the ticket category that matches your request:\n\n` +
        `🎬 **Content Creator**\nApply for a creator role, sponsorship, media partnership, or collaboration.\n\n` +
        `🛠️ **Support & Help**\nGet technical support, report issues, or ask our staff team for assistance.`;

    const embed = new EmbedBuilder()
      .setColor(COLORS.PRIMARY)
      .setTitle(title)
      .setDescription(description)
      .setThumbnail(interaction.guild.iconURL({ dynamic: true }) || null)
      .setFooter({ text: `${interaction.guild.name} • Ticket System` })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('ticket_create_creator')
        .setLabel('Content Creator')
        .setEmoji('🎬')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('ticket_create_support')
        .setLabel('Support & Help')
        .setEmoji('🛠️')
        .setStyle(ButtonStyle.Success)
    );

    await targetChannel.send({ embeds: [embed], components: [row] });

    return interaction.reply({
      embeds: [successEmbed('Panel Sent', `Ticket panel has been posted in <#${targetChannel.id}>.`)],
      flags: MessageFlags.Ephemeral,
    });
  },
};
