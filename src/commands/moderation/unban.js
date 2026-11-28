const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { sendModLog } = require('../../utils/moderation');
const { errorEmbed, successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban a user by their User ID')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption((o) => o.setName('user-id').setDescription('ID of the banned user').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason for unban').setRequired(false)),

  async execute(interaction) {
    const userId = interaction.options.getString('user-id', true).trim();
    const reason = interaction.options.getString('reason') || 'No reason provided';

    try {
      const ban = await interaction.guild.bans.fetch(userId);
      await interaction.guild.members.unban(userId, `${interaction.user.tag}: ${reason}`);

      await sendModLog(interaction.guild, {
        action: 'Unban',
        targetTag: ban.user.tag,
        targetId: ban.user.id,
        moderator: interaction.user,
        reason,
      });

      return interaction.reply({
        embeds: [successEmbed('User Unbanned', `**${ban.user.tag}** has been unbanned.\nReason: ${reason}`)],
      });
    } catch {
      return interaction.reply({
        embeds: [errorEmbed('Unban Failed', 'User ID was not found in this server’s ban list.')],
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
