const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
  EmbedBuilder,
} = require('discord.js');
const store = require('../../config/store');
const { COLORS, successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Configure bot systems (Welcome, Goodbye, Nitro, Invites, Verify, Tickets, Feedback)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((sub) =>
      sub
        .setName('welcome')
        .setDescription('Configure the Welcome channel and message')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Enable welcome messages?').setRequired(true))
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Target channel for welcome messages')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
        .addStringOption((o) =>
          o
            .setName('message')
            .setDescription('Message template ({user}, {username}, {server}, {memberCount}, {inviter})')
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('goodbye')
        .setDescription('Configure the Goodbye channel and message')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Enable goodbye messages?').setRequired(true))
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Target channel for goodbye messages')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
        .addStringOption((o) =>
          o
            .setName('message')
            .setDescription('Message template ({username}, {server}, {memberCount})')
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('nitro')
        .setDescription('Configure the Nitro Server Boost announcement channel')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Enable boost announcements?').setRequired(true))
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Channel for boost announcements')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('invites')
        .setDescription('Configure the Invite Tracker log channel')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Enable invite logs?').setRequired(true))
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Channel for invite logs')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('verify')
        .setDescription('Configure the 5-Digit Random Captcha verification system')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Enable verification?').setRequired(true))
        .addRoleOption((o) => o.setName('role').setDescription('Role granted after verification').setRequired(false))
        .addRoleOption((o) =>
          o.setName('unverified-role').setDescription('Temporary role assigned before verification (optional)').setRequired(false)
        )
        .addChannelOption((o) =>
          o
            .setName('log-channel')
            .setDescription('Verification log channel (optional)')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('modlog')
        .setDescription('Configure the moderation log channel (kick, ban, warn, timeout)')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Enable mod-log?').setRequired(true))
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Channel for moderation logs')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('ticket')
        .setDescription('Configure the Ticket system (Content Creator & Support/Help)')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Enable ticket system?').setRequired(true))
        .addChannelOption((o) =>
          o
            .setName('category')
            .setDescription('Default category for ticket channels')
            .addChannelTypes(ChannelType.GuildCategory)
            .setRequired(false)
        )
        .addChannelOption((o) =>
          o
            .setName('creator-category')
            .setDescription('Category for Content Creator tickets (optional)')
            .addChannelTypes(ChannelType.GuildCategory)
            .setRequired(false)
        )
        .addChannelOption((o) =>
          o
            .setName('support-category')
            .setDescription('Category for Support & Help tickets (optional)')
            .addChannelTypes(ChannelType.GuildCategory)
            .setRequired(false)
        )
        .addRoleOption((o) => o.setName('staff-role').setDescription('Staff role with access to tickets').setRequired(false))
        .addChannelOption((o) =>
          o
            .setName('log-channel')
            .setDescription('Channel for closed ticket logs')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('suggestions')
        .setDescription('Configure the Suggestions channel')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Enable suggestions?').setRequired(true))
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Channel where suggestions are posted')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('feedback')
        .setDescription('Configure the Community Feedback channel')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Enable feedback?').setRequired(true))
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Channel where feedback is posted')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) => sub.setName('status').setDescription('View all active bot settings in this server')),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;
    const current = store.getGuild(guildId);

    if (sub === 'status') {
      const ch = (id) => (id ? `<#${id}>` : '`Not set`');
      const rl = (id) => (id ? `<@&${id}>` : '`Not set`');
      const flag = (val) => (val ? '🟢 Enabled' : '🔴 Disabled');

      const embed = new EmbedBuilder()
        .setColor(COLORS.PRIMARY)
        .setTitle(`⚙️ Bot Configuration — ${interaction.guild.name}`)
        .addFields(
          {
            name: '👋 Welcome',
            value: `Status: ${flag(current.welcome.enabled)}\nChannel: ${ch(current.welcome.channelId)}`,
            inline: true,
          },
          {
            name: '🚪 Goodbye',
            value: `Status: ${flag(current.goodbye.enabled)}\nChannel: ${ch(current.goodbye.channelId)}`,
            inline: true,
          },
          {
            name: '🚀 Nitro Boost',
            value: `Status: ${flag(current.nitro.enabled)}\nChannel: ${ch(current.nitro.channelId)}`,
            inline: true,
          },
          {
            name: '📨 Invite Tracker',
            value: `Status: ${flag(current.invites.enabled)}\nChannel: ${ch(current.invites.channelId)}`,
            inline: true,
          },
          {
            name: '🔐 Verify Captcha (5-Digit)',
            value: `Status: ${flag(current.verify.enabled)}\nVerified: ${rl(current.verify.roleId)}\nUnverified: ${rl(current.verify.unverifiedRoleId)}\nLog: ${ch(current.verify.logChannelId)}`,
            inline: true,
          },
          {
            name: '🛡️ Mod-Log',
            value: `Status: ${flag(current.modlog.enabled)}\nChannel: ${ch(current.modlog.channelId)}`,
            inline: true,
          },
          {
            name: '🎫 Tickets (Creator & Support)',
            value: `Status: ${flag(current.ticket.enabled)}\nDefault Cat: ${ch(current.ticket.categoryId)}\nCreator Cat: ${ch(current.ticket.creatorCategoryId)}\nSupport Cat: ${ch(current.ticket.supportCategoryId)}\nStaff: ${rl(current.ticket.staffRoleId)}\nLog: ${ch(current.ticket.logChannelId)}`,
            inline: true,
          },
          {
            name: '💡 Suggestions & Feedback',
            value: `Suggestions: ${flag(current.suggestions.enabled)} (${ch(current.suggestions.channelId)})\nFeedback: ${flag(current.feedback.enabled)} (${ch(current.feedback.channelId)})`,
            inline: true,
          }
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    const enabled = interaction.options.getBoolean('enabled', true);

    if (sub === 'welcome') {
      const channel = interaction.options.getChannel('channel');
      const message = interaction.options.getString('message');
      const updated = store.updateSection(guildId, 'welcome', {
        enabled,
        channelId: channel ? channel.id : current.welcome.channelId,
        message: message || current.welcome.message,
      });
      return interaction.reply({
        embeds: [
          successEmbed(
            'Welcome Updated',
            `Status: **${updated.enabled ? 'Enabled' : 'Disabled'}**\nChannel: ${updated.channelId ? `<#${updated.channelId}>` : '`Not set`'}`
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'goodbye') {
      const channel = interaction.options.getChannel('channel');
      const message = interaction.options.getString('message');
      const updated = store.updateSection(guildId, 'goodbye', {
        enabled,
        channelId: channel ? channel.id : current.goodbye.channelId,
        message: message || current.goodbye.message,
      });
      return interaction.reply({
        embeds: [
          successEmbed(
            'Goodbye Updated',
            `Status: **${updated.enabled ? 'Enabled' : 'Disabled'}**\nChannel: ${updated.channelId ? `<#${updated.channelId}>` : '`Not set`'}`
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'nitro') {
      const channel = interaction.options.getChannel('channel');
      const updated = store.updateSection(guildId, 'nitro', {
        enabled,
        channelId: channel ? channel.id : current.nitro.channelId,
      });
      return interaction.reply({
        embeds: [
          successEmbed(
            'Nitro Boost Tracker Updated',
            `Status: **${updated.enabled ? 'Enabled' : 'Disabled'}**\nChannel: ${updated.channelId ? `<#${updated.channelId}>` : '`Not set`'}`
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'invites') {
      const channel = interaction.options.getChannel('channel');
      const updated = store.updateSection(guildId, 'invites', {
        enabled,
        channelId: channel ? channel.id : current.invites.channelId,
      });
      return interaction.reply({
        embeds: [
          successEmbed(
            'Invite Tracker Updated',
            `Status: **${updated.enabled ? 'Enabled' : 'Disabled'}**\nChannel: ${updated.channelId ? `<#${updated.channelId}>` : '`Not set`'}`
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'verify') {
      const role = interaction.options.getRole('role');
      const unverifiedRole = interaction.options.getRole('unverified-role');
      const logChannel = interaction.options.getChannel('log-channel');
      const updated = store.updateSection(guildId, 'verify', {
        enabled,
        roleId: role ? role.id : current.verify.roleId,
        unverifiedRoleId: unverifiedRole ? unverifiedRole.id : current.verify.unverifiedRoleId,
        logChannelId: logChannel ? logChannel.id : current.verify.logChannelId,
      });
      return interaction.reply({
        embeds: [
          successEmbed(
            'Verify Captcha Updated',
            `Status: **${updated.enabled ? 'Enabled' : 'Disabled'}**\n` +
              `Verified Role: ${updated.roleId ? `<@&${updated.roleId}>` : '`Not set`'}\n` +
              `Unverified Role: ${updated.unverifiedRoleId ? `<@&${updated.unverifiedRoleId}>` : '`Optional`'}\n` +
              `Use \`/verify-panel\` to post the verification panel.`
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'modlog') {
      const channel = interaction.options.getChannel('channel');
      const updated = store.updateSection(guildId, 'modlog', {
        enabled,
        channelId: channel ? channel.id : current.modlog.channelId,
      });
      return interaction.reply({
        embeds: [
          successEmbed(
            'Mod-Log Updated',
            `Status: **${updated.enabled ? 'Enabled' : 'Disabled'}**\nChannel: ${updated.channelId ? `<#${updated.channelId}>` : '`Not set`'}`
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'ticket') {
      const category = interaction.options.getChannel('category');
      const creatorCategory = interaction.options.getChannel('creator-category');
      const supportCategory = interaction.options.getChannel('support-category');
      const staffRole = interaction.options.getRole('staff-role');
      const logChannel = interaction.options.getChannel('log-channel');
      const updated = store.updateSection(guildId, 'ticket', {
        enabled,
        categoryId: category ? category.id : current.ticket.categoryId,
        creatorCategoryId: creatorCategory ? creatorCategory.id : current.ticket.creatorCategoryId,
        supportCategoryId: supportCategory ? supportCategory.id : current.ticket.supportCategoryId,
        staffRoleId: staffRole ? staffRole.id : current.ticket.staffRoleId,
        logChannelId: logChannel ? logChannel.id : current.ticket.logChannelId,
      });
      return interaction.reply({
        embeds: [
          successEmbed(
            'Ticket System Updated',
            `Status: **${updated.enabled ? 'Enabled' : 'Disabled'}**\n` +
              `Default Category: ${updated.categoryId ? `<#${updated.categoryId}>` : '`Default`'}\n` +
              `Creator Category: ${updated.creatorCategoryId ? `<#${updated.creatorCategoryId}>` : '`Uses default`'}\n` +
              `Support Category: ${updated.supportCategoryId ? `<#${updated.supportCategoryId}>` : '`Uses default`'}\n` +
              `Staff Role: ${updated.staffRoleId ? `<@&${updated.staffRoleId}>` : '`Not set`'}\n` +
              `Use \`/ticket-panel\` to post the Content Creator & Support/Help ticket panel.`
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'suggestions') {
      const channel = interaction.options.getChannel('channel');
      const updated = store.updateSection(guildId, 'suggestions', {
        enabled,
        channelId: channel ? channel.id : current.suggestions.channelId,
      });
      return interaction.reply({
        embeds: [
          successEmbed(
            'Suggestions Updated',
            `Status: **${updated.enabled ? 'Enabled' : 'Disabled'}**\nChannel: ${updated.channelId ? `<#${updated.channelId}>` : '`Not set`'}`
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'feedback') {
      const channel = interaction.options.getChannel('channel');
      const updated = store.updateSection(guildId, 'feedback', {
        enabled,
        channelId: channel ? channel.id : current.feedback.channelId,
      });
      return interaction.reply({
        embeds: [
          successEmbed(
            'Feedback Updated',
            `Status: **${updated.enabled ? 'Enabled' : 'Disabled'}**\nChannel: ${updated.channelId ? `<#${updated.channelId}>` : '`Not set`'}`
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
