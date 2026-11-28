const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { checkHierarchy, sendModLog } = require('../../utils/moderation');
const { errorEmbed, successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a member from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((o) => o.setName('user').setDescription('Member to kick').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason for kick').setRequired(false)),

  async execute(interaction) {
    const targetUser = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

    const check = checkHierarchy(interaction.member, targetMember, interaction.guild.members.me);
    if (!check.ok) {
      return interaction.reply({
        embeds: [errorEmbed('Cannot Kick', check.reason)],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (!targetMember.kickable) {
      return interaction.reply({
        embeds: [errorEmbed('Kick Failed', 'The bot does not have permission to kick this member.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    await targetMember.kick(`${interaction.user.tag}: ${reason}`);
    await sendModLog(interaction.guild, {
      action: 'Kick',
      targetTag: targetUser.tag,
      targetId: targetUser.id,
      moderator: interaction.user,
      reason,
    });

    return interaction.reply({
      embeds: [successEmbed('Member Kicked', `**${targetUser.tag}** has been kicked.\nReason: ${reason}`)],
    });
  },
};
