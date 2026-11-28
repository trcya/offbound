const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, MessageFlags } = require('discord.js');
const store = require('../../config/store');
const { sendModLog } = require('../../utils/moderation');
const { COLORS, successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Manage member warnings')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Issue a warning to a member')
        .addUserOption((o) => o.setName('user').setDescription('Member to warn').setRequired(true))
        .addStringOption((o) => o.setName('reason').setDescription('Reason for warning').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('list')
        .setDescription('View warnings for a member')
        .addUserOption((o) => o.setName('user').setDescription('Member to check').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('clear')
        .setDescription('Clear all warnings for a member')
        .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true))
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const user = interaction.options.getUser('user', true);
    const guildId = interaction.guild.id;

    if (sub === 'add') {
      const reason = interaction.options.getString('reason', true);
      const warning = store.addWarning(guildId, user.id, interaction.user.id, reason);
      const total = store.getWarnings(guildId, user.id).length;

      await sendModLog(interaction.guild, {
        action: 'Warning',
        targetTag: user.tag,
        targetId: user.id,
        moderator: interaction.user,
        reason,
        extra: `Total warnings: ${total} (ID: ${warning.id})`,
      });

      return interaction.reply({
        embeds: [
          successEmbed(
            'Warning Issued',
            `<@${user.id}> has been warned.\n**Reason:** ${reason}\n**Total Warnings:** ${total}`
          ),
        ],
      });
    }

    if (sub === 'list') {
      const warnings = store.getWarnings(guildId, user.id);
      const description =
        warnings.length === 0
          ? `<@${user.id}> has no warnings.`
          : warnings
              .map(
                (w, idx) =>
                  `**${idx + 1}.** \`${w.id}\` — ${w.reason}\n   By <@${w.moderatorId}> • <t:${Math.floor(w.timestamp / 1000)}:R>`
              )
              .join('\n\n');

      const embed = new EmbedBuilder()
        .setColor(COLORS.WARNING)
        .setTitle(`⚠️ Warnings — ${user.tag}`)
        .setDescription(description)
        .setTimestamp();

      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    if (sub === 'clear') {
      const count = store.clearWarnings(guildId, user.id);
      return interaction.reply({
        embeds: [
          successEmbed('Warnings Cleared', `Cleared **${count}** warning(s) for <@${user.id}>.`),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
