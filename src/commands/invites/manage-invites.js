const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const store = require('../../config/store');
const { successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('manage-invites')
    .setDescription('Manage member invite counts (Admin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Add or subtract bonus invites for a member')
        .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true))
        .addIntegerOption((o) =>
          o.setName('amount').setDescription('Bonus amount (negative values allowed)').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('reset')
        .setDescription('Reset invite statistics for a single member')
        .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub.setName('reset-all').setDescription('Reset all invite statistics in this server')
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'add') {
      const user = interaction.options.getUser('user', true);
      const amount = interaction.options.getInteger('amount', true);
      const stats = store.addBonusInvites(guildId, user.id, amount);
      return interaction.reply({
        embeds: [
          successEmbed(
            'Bonus Invites Updated',
            `Adjusted bonus invites for <@${user.id}> by **${amount >= 0 ? `+${amount}` : amount}**.\nCurrent total invites: **${stats.total}**.`
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'reset') {
      const user = interaction.options.getUser('user', true);
      store.resetUserInvites(guildId, user.id);
      return interaction.reply({
        embeds: [successEmbed('Invites Reset', `Invite statistics for <@${user.id}> have been reset to 0.`)],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'reset-all') {
      store.resetAllInvites(guildId);
      return interaction.reply({
        embeds: [successEmbed('All Invites Reset', 'All invite statistics in this server have been cleared.')],
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
