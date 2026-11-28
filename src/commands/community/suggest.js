const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const store = require('../../config/store');
const { errorEmbed, successEmbed } = require('../../utils/embeds');
const { buildSuggestionEmbed, buildSuggestionButtons } = require('../../utils/suggestions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('suggest')
    .setDescription('Submit a suggestion to the community suggestions channel')
    .addStringOption((o) =>
      o.setName('title').setDescription('Short title for your suggestion').setMaxLength(100).setRequired(true)
    )
    .addStringOption((o) =>
      o.setName('details').setDescription('Detailed explanation of your idea').setMaxLength(1000).setRequired(true)
    ),

  async execute(interaction) {
    const { guild, user } = interaction;
    const config = store.getGuild(guild.id);
    const targetChannel = config.suggestions.channelId
      ? guild.channels.cache.get(config.suggestions.channelId)
      : null;

    if (!config.suggestions.enabled || !targetChannel?.isTextBased()) {
      return interaction.reply({
        embeds: [
          errorEmbed(
            'Suggestions Not Configured',
            'An administrator must set `SUGGESTIONS_CHANNEL_ID` in `.env` or run `/setup suggestions` first.'
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    const title = interaction.options.getString('title', true);
    const content = interaction.options.getString('details', true);

    const draftItem = {
      authorId: user.id,
      title,
      content,
      upvotes: [],
      downvotes: [],
      status: 'pending',
      reviewedBy: null,
      createdAt: Date.now(),
    };

    const sent = await targetChannel.send({
      embeds: [buildSuggestionEmbed(draftItem, user)],
      components: [buildSuggestionButtons(draftItem)],
    });

    store.createSuggestion(guild.id, sent.id, user.id, title, content);

    return interaction.reply({
      embeds: [
        successEmbed('Suggestion Submitted', `Your suggestion has been posted in <#${targetChannel.id}>!`),
      ],
      flags: MessageFlags.Ephemeral,
    });
  },
};
