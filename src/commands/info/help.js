const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { COLORS } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Display all available bot commands and features'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setColor(COLORS.PRIMARY)
      .setTitle(`📖 Bot Command List — ${interaction.client.user.username}`)
      .setDescription(
        'Here are all available features and slash commands. Channel IDs can be configured in `.env` or per-server with `/setup`.'
      )
      .addFields(
        {
          name: '⚙️ Configuration & Panels (Admin)',
          value:
            '`/setup welcome` • `/setup goodbye` • `/setup nitro` • `/setup invites`\n' +
            '`/setup verify` • `/setup modlog` • `/setup ticket` • `/setup suggestions`\n' +
            '`/setup feedback` • `/setup status`\n' +
            '`/verify-panel` • `/ticket-panel` • `/feedback-panel` • `/say`',
        },
        {
          name: '🔐 5-Digit Captcha Verification',
          value:
            'Click **Verify** on the verification panel, read the 5 random digits from the PNG image, and submit the code via the modal.',
        },
        {
          name: '🎫 Dual Ticket System + Transcripts',
          value:
            'Supports **Content Creator** and **Support & Help** tickets via `/ticket-panel` with dedicated modals and automatic HTML transcripts on close.',
        },
        {
          name: '💡 Suggestions & Feedback',
          value:
            '`/suggest` • `/feedback` • `/feedback-panel` (includes community voting & staff Approve/Deny buttons).',
        },
        {
          name: '📨 Invite Tracker',
          value: '`/invites [user]` • `/invite-leaderboard` • `/manage-invites`',
        },
        {
          name: '🚀 Nitro Boost',
          value: '`/nitro` (view server boost tier, boost count, and active boosters) + automatic boost announcements.',
        },
        {
          name: '🛡️ Moderation',
          value:
            '`/kick` • `/ban` • `/unban` • `/timeout` • `/clear` • `/warn add|list|clear`',
        },
        {
          name: 'ℹ️ Information & Utilities',
          value: '`/help` • `/ping` • `/serverinfo` • `/userinfo` • `/avatar`',
        }
      )
      .setFooter({ text: 'Tip: Use /setup status to check active channel and role bindings.' })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
