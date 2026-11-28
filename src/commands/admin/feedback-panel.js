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
    .setName('feedback-panel')
    .setDescription('Send the Suggestions & Feedback panel to a channel')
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
    if (!config.suggestions.enabled && !config.feedback.enabled) {
      return interaction.reply({
        embeds: [
          errorEmbed(
            'Suggestions & Feedback Not Configured',
            'Set `SUGGESTIONS_CHANNEL_ID` / `FEEDBACK_CHANNEL_ID` in `.env` or run `/setup suggestions` and `/setup feedback` first.'
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
    const title =
      interaction.options.getString('title') || `💡 Suggestions & Feedback — ${interaction.guild.name}`;
    const description =
      interaction.options.getString('description') ||
      `We value your ideas and honest feedback to help improve **${interaction.guild.name}**!\n\n` +
        `💡 **Submit Suggestion** — Share new ideas or features for community voting.\n` +
        `📝 **Submit Feedback** — Rate your experience and leave constructive feedback.`;

    const embed = new EmbedBuilder()
      .setColor(COLORS.INFO)
      .setTitle(title)
      .setDescription(description)
      .setThumbnail(interaction.guild.iconURL({ dynamic: true }) || null)
      .setFooter({ text: `${interaction.guild.name} • Community Input` })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('panel_suggest_open')
        .setLabel('Submit Suggestion')
        .setEmoji('💡')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('panel_feedback_open')
        .setLabel('Submit Feedback')
        .setEmoji('📝')
        .setStyle(ButtonStyle.Success)
    );

    await targetChannel.send({ embeds: [embed], components: [row] });

    return interaction.reply({
      embeds: [
        successEmbed('Panel Sent', `Suggestions & Feedback panel has been posted in <#${targetChannel.id}>.`),
      ],
      flags: MessageFlags.Ephemeral,
    });
  },
};
