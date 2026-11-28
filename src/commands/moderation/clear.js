const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { errorEmbed, successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Bulk delete recent messages in this channel (max 100)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((o) =>
      o
        .setName('amount')
        .setDescription('Number of messages to delete (1-100)')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    )
    .addUserOption((o) =>
      o.setName('user').setDescription('Only delete messages from this user (optional)').setRequired(false)
    ),

  async execute(interaction) {
    const amount = interaction.options.getInteger('amount', true);
    const targetUser = interaction.options.getUser('user');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const fetched = await interaction.channel.messages.fetch({ limit: amount });
    const filtered = targetUser
      ? fetched.filter((m) => m.author.id === targetUser.id)
      : fetched;

    if (filtered.size === 0) {
      return interaction.editReply({
        embeds: [errorEmbed('No Messages Found', 'No matching messages were found to delete.')],
      });
    }

    const deleted = await interaction.channel.bulkDelete(filtered, true);
    return interaction.editReply({
      embeds: [
        successEmbed(
          'Messages Deleted',
          `Successfully deleted **${deleted.size}** message(s).${deleted.size < filtered.size ? ' (Messages older than 14 days were skipped by Discord)' : ''}`
        ),
      ],
    });
  },
};
