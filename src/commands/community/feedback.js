const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const store = require('../../config/store');
const { errorEmbed, successEmbed } = require('../../utils/embeds');
const { buildFeedbackEmbed } = require('../../utils/suggestions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('feedback')
    .setDescription('Submit community feedback and a rating')
    .addIntegerOption((o) =>
      o
        .setName('rating')
        .setDescription('Rating from 1 to 5 stars')
        .setMinValue(1)
        .setMaxValue(5)
        .setRequired(true)
    )
    .addStringOption((o) =>
      o.setName('message').setDescription('Your feedback message').setMaxLength(1000).setRequired(true)
    ),

  async execute(interaction) {
    const { guild, user } = interaction;
    const config = store.getGuild(guild.id);
    const channelId = config.feedback.channelId || config.suggestions.channelId;
    const targetChannel = channelId ? guild.channels.cache.get(channelId) : null;

    if (!config.feedback.enabled || !targetChannel?.isTextBased()) {
      return interaction.reply({
        embeds: [
          errorEmbed(
            'Feedback Not Configured',
            'An administrator must set `FEEDBACK_CHANNEL_ID` in `.env` or run `/setup feedback` first.'
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    const rating = interaction.options.getInteger('rating', true);
    const message = interaction.options.getString('message', true);

    await targetChannel.send({ embeds: [buildFeedbackEmbed(user, rating, message)] });

    return interaction.reply({
      embeds: [
        successEmbed('Feedback Submitted', `Thank you! Your feedback has been posted in <#${targetChannel.id}>.`),
      ],
      flags: MessageFlags.Ephemeral,
    });
  },
};
