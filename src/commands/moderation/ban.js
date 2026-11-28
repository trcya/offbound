const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { checkHierarchy, sendModLog } = require('../../utils/moderation');
const { errorEmbed, successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((o) => o.setName('user').setDescription('User to ban').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason for ban').setRequired(false))
    .addIntegerOption((o) =>
      o
        .setName('delete-days')
        .setDescription('Delete message history (0-7 days)')
        .setMinValue(0)
        .setMaxValue(7)
        .setRequired(false)
    ),

  async execute(interaction) {
    const targetUser = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const deleteDays = interaction.options.getInteger('delete-days') ?? 0;
    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

    if (targetMember) {
      const check = checkHierarchy(interaction.member, targetMember, interaction.guild.members.me);
      if (!check.ok) {
        return interaction.reply({
          embeds: [errorEmbed('Cannot Ban', check.reason)],
          flags: MessageFlags.Ephemeral,
        });
      }
      if (!targetMember.bannable) {
        return interaction.reply({
          embeds: [errorEmbed('Ban Failed', 'The bot does not have permission to ban this member.')],
          flags: MessageFlags.Ephemeral,
        });
      }
    }

    await interaction.guild.members.ban(targetUser.id, {
      deleteMessageSeconds: deleteDays * 24 * 60 * 60,
      reason: `${interaction.user.tag}: ${reason}`,
    });

    await sendModLog(interaction.guild, {
      action: 'Ban',
      targetTag: targetUser.tag,
      targetId: targetUser.id,
      moderator: interaction.user,
      reason,
      extra: deleteDays > 0 ? `Deleted messages from the past ${deleteDays} day(s)` : undefined,
    });

    return interaction.reply({
      embeds: [successEmbed('User Banned', `**${targetUser.tag}** has been banned.\nReason: ${reason}`)],
    });
  },
};
