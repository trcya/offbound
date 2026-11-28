const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { checkHierarchy, sendModLog } = require('../../utils/moderation');
const { errorEmbed, successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Timeout or remove timeout from a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true))
    .addIntegerOption((o) =>
      o
        .setName('minutes')
        .setDescription('Duration in minutes (enter 0 to remove timeout)')
        .setMinValue(0)
        .setMaxValue(40320)
        .setRequired(true)
    )
    .addStringOption((o) => o.setName('reason').setDescription('Reason for timeout').setRequired(false)),

  async execute(interaction) {
    const targetUser = interaction.options.getUser('user', true);
    const minutes = interaction.options.getInteger('minutes', true);
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

    const check = checkHierarchy(interaction.member, targetMember, interaction.guild.members.me);
    if (!check.ok) {
      return interaction.reply({
        embeds: [errorEmbed('Cannot Timeout', check.reason)],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (!targetMember.moderatable) {
      return interaction.reply({
        embeds: [errorEmbed('Timeout Failed', 'The bot does not have permission to timeout this member.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    const durationMs = minutes > 0 ? minutes * 60 * 1000 : null;
    await targetMember.timeout(durationMs, `${interaction.user.tag}: ${reason}`);

    await sendModLog(interaction.guild, {
      action: minutes > 0 ? 'Timeout' : 'Remove Timeout',
      targetTag: targetUser.tag,
      targetId: targetUser.id,
      moderator: interaction.user,
      reason,
      extra: minutes > 0 ? `Duration: ${minutes} minute(s)` : 'Timeout removed',
    });

    const msg =
      minutes > 0
        ? `**${targetUser.tag}** has been timed out for **${minutes} minute(s)**.\nReason: ${reason}`
        : `Timeout for **${targetUser.tag}** has been removed.`;

    return interaction.reply({ embeds: [successEmbed('Timeout Updated', msg)] });
  },
};
