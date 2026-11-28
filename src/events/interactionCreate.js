const {
  Events,
  MessageFlags,
  AttachmentBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  PermissionFlagsBits,
} = require('discord.js');
const store = require('../config/store');
const { CaptchaManager } = require('../utils/captcha');
const { COLORS, errorEmbed, successEmbed } = require('../utils/embeds');
const {
  buildSuggestionEmbed,
  buildSuggestionButtons,
  buildFeedbackEmbed,
} = require('../utils/suggestions');
const { fetchAllChannelMessages, buildTicketTranscript } = require('../utils/transcript');

function buildCaptchaPayload(session) {
  const attachment = new AttachmentBuilder(session.imageBuffer, { name: 'captcha.png' });
  const expiresRelative = `<t:${Math.floor(session.expiresAt / 1000)}:R>`;

  const embed = new EmbedBuilder()
    .setColor(COLORS.PRIMARY)
    .setTitle('🔐 Captcha Verification (5 Random Digits)')
    .setDescription(
      `Please read the **5 random digits** shown in the image below, then click **Enter Code**.\n\n` +
        `• Expires: ${expiresRelative}\n` +
        `• Attempts remaining: **${session.attemptsLeft}**`
    )
    .setImage('attachment://captcha.png')
    .setFooter({ text: 'Do not share this captcha code with anyone.' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('verify_open_modal')
      .setLabel('Enter Code')
      .setEmoji('⌨️')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('verify_refresh')
      .setLabel('New Code')
      .setEmoji('🔄')
      .setStyle(ButtonStyle.Secondary)
  );

  return { embeds: [embed], files: [attachment], components: [row] };
}

async function handleVerifyButton(interaction) {
  const { guild, member } = interaction;
  const config = store.getGuild(guild.id);

  if (!config.verify.enabled || !config.verify.roleId) {
    return interaction.reply({
      embeds: [
        errorEmbed(
          'Verification Not Configured',
          'An administrator needs to configure verification first using `/setup verify` or `VERIFY_ROLE_ID` in `.env`.'
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  if (member.roles.cache.has(config.verify.roleId)) {
    return interaction.reply({
      embeds: [successEmbed('Already Verified', 'You already have the verified role!')],
      flags: MessageFlags.Ephemeral,
    });
  }

  const session = CaptchaManager.createSession(guild.id, interaction.user.id);
  const payload = buildCaptchaPayload(session);
  return interaction.reply({ ...payload, flags: MessageFlags.Ephemeral });
}

async function handleVerifyRefresh(interaction) {
  const { guild, member } = interaction;
  const config = store.getGuild(guild.id);

  if (!config.verify.enabled || !config.verify.roleId) {
    return interaction.update({
      embeds: [errorEmbed('Verification Disabled', 'Verification is currently disabled.')],
      files: [],
      components: [],
    });
  }

  if (member.roles.cache.has(config.verify.roleId)) {
    return interaction.update({
      embeds: [successEmbed('Already Verified', 'You are already verified.')],
      files: [],
      components: [],
    });
  }

  const session = CaptchaManager.createSession(guild.id, interaction.user.id);
  const payload = buildCaptchaPayload(session);
  return interaction.update(payload);
}

async function handleVerifyOpenModal(interaction) {
  const session = CaptchaManager.getSession(interaction.guild.id, interaction.user.id);
  if (!session) {
    return interaction.reply({
      embeds: [
        errorEmbed(
          'Captcha Expired',
          'Your captcha code has expired. Click **Verify** or **New Code** to generate a new one.'
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  const modal = new ModalBuilder()
    .setCustomId('verify_modal')
    .setTitle('5-Digit Captcha Verification');

  const codeInput = new TextInputBuilder()
    .setCustomId('captcha_code')
    .setLabel('Enter the 5 digits from the captcha image')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Example: 48291')
    .setMinLength(5)
    .setMaxLength(5)
    .setRequired(true);

  modal.addComponents(new ActionRowBuilder().addComponents(codeInput));
  return interaction.showModal(modal);
}

async function handleVerifyModalSubmit(interaction) {
  const { guild, member, user } = interaction;
  const config = store.getGuild(guild.id);
  const input = interaction.fields.getTextInputValue('captcha_code');

  const result = CaptchaManager.verify(guild.id, user.id, input);

  if (!result.ok) {
    if (result.reason === 'expired') {
      return interaction.reply({
        embeds: [
          errorEmbed(
            'Captcha Expired',
            'Your captcha timed out. Please click **Verify** again to get a new code.'
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }
    if (result.reason === 'exhausted') {
      return interaction.reply({
        embeds: [
          errorEmbed(
            'Too Many Failed Attempts',
            'You entered the wrong code 3 times. Please click **Verify** again to generate a new code.'
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }
    return interaction.reply({
      embeds: [
        errorEmbed(
          'Incorrect Captcha Code',
          `The digits you entered did not match. Attempts remaining: **${result.attemptsLeft}**.`
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  const verifiedRole = config.verify.roleId ? guild.roles.cache.get(config.verify.roleId) : null;
  if (!verifiedRole) {
    return interaction.reply({
      embeds: [
        errorEmbed(
          'Role Not Found',
          'The configured verified role was not found in this server. Please contact an administrator.'
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  try {
    await member.roles.add(verifiedRole, 'Passed 5-digit captcha verification');
    if (config.verify.unverifiedRoleId && member.roles.cache.has(config.verify.unverifiedRoleId)) {
      await member.roles
        .remove(config.verify.unverifiedRoleId, 'Completed captcha verification')
        .catch(() => {});
    }
  } catch {
    return interaction.reply({
      embeds: [
        errorEmbed(
          'Failed to Assign Role',
          'Please make sure the bot role is higher than the verified role and has the **Manage Roles** permission.'
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  if (config.verify.logChannelId) {
    const logChannel = guild.channels.cache.get(config.verify.logChannelId);
    if (logChannel?.isTextBased()) {
      const logEmbed = new EmbedBuilder()
        .setColor(COLORS.SUCCESS)
        .setTitle('✅ Verification Completed')
        .setDescription(`<@${user.id}> (${user.tag}) passed the 5-digit captcha verification.`)
        .setThumbnail(user.displayAvatarURL({ size: 128 }))
        .setTimestamp();
      await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
    }
  }

  return interaction.reply({
    embeds: [
      successEmbed(
        'Verification Successful!',
        `Welcome to **${guild.name}**! You have been granted the <@&${verifiedRole.id}> role.`
      ),
    ],
    flags: MessageFlags.Ephemeral,
  });
}

function getTicketTopicPrefix(userId, ticketType) {
  return `ticket-owner:${userId}:${ticketType}`;
}

function findExistingTicket(guild, userId, ticketType) {
  const targetTopic = getTicketTopicPrefix(userId, ticketType);
  return guild.channels.cache.find(
    (ch) => ch.type === ChannelType.GuildText && ch.topic === targetTopic
  );
}

async function handleTicketButton(interaction, ticketType) {
  const { guild, user } = interaction;
  const config = store.getGuild(guild.id);

  if (!config.ticket.enabled) {
    return interaction.reply({
      embeds: [
        errorEmbed(
          'Tickets Disabled',
          'An administrator must enable the ticket system via `/setup ticket` or `.env` first.'
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  const existing = findExistingTicket(guild, user.id, ticketType);
  if (existing) {
    const label = ticketType === 'creator' ? 'Content Creator' : 'Support & Help';
    return interaction.reply({
      embeds: [
        errorEmbed(
          'Open Ticket Exists',
          `You already have an open **${label}** ticket at <#${existing.id}>.`
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  if (ticketType === 'creator') {
    const modal = new ModalBuilder()
      .setCustomId('ticket_modal_creator')
      .setTitle('Content Creator Ticket');

    const platformInput = new TextInputBuilder()
      .setCustomId('creator_platform')
      .setLabel('Platform & Channel / Profile Link')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('e.g., YouTube / Twitch / TikTok — https://...')
      .setRequired(true)
      .setMaxLength(200);

    const detailsInput = new TextInputBuilder()
      .setCustomId('creator_details')
      .setLabel('Content Focus & Partnership Details')
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder('Tell us about your audience, content type, and how you want to collaborate.')
      .setRequired(true)
      .setMaxLength(1000);

    modal.addComponents(
      new ActionRowBuilder().addComponents(platformInput),
      new ActionRowBuilder().addComponents(detailsInput)
    );
    return interaction.showModal(modal);
  }

  const modal = new ModalBuilder()
    .setCustomId('ticket_modal_support')
    .setTitle('Support & Help Ticket');

  const subjectInput = new TextInputBuilder()
    .setCustomId('support_subject')
    .setLabel('Subject / Topic')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('e.g., Account issue, Bug report, Question')
    .setRequired(true)
    .setMaxLength(150);

  const detailsInput = new TextInputBuilder()
    .setCustomId('support_details')
    .setLabel('How can we help you?')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Please describe your issue or question in detail.')
    .setRequired(true)
    .setMaxLength(1000);

  modal.addComponents(
    new ActionRowBuilder().addComponents(subjectInput),
    new ActionRowBuilder().addComponents(detailsInput)
  );
  return interaction.showModal(modal);
}

async function handleTicketModalSubmit(interaction, ticketType) {
  const { guild, user } = interaction;
  const config = store.getGuild(guild.id);

  const existing = findExistingTicket(guild, user.id, ticketType);
  if (existing) {
    return interaction.reply({
      embeds: [errorEmbed('Open Ticket Exists', `You already have an open ticket at <#${existing.id}>.`)],
      flags: MessageFlags.Ephemeral,
    });
  }

  const number = store.nextTicketNumber(guild.id);
  const safeName =
    user.username
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12) || 'user';
  const prefix = ticketType === 'creator' ? 'creator' : 'support';
  const channelName = `${prefix}-${String(number).padStart(4, '0')}-${safeName}`;

  const parentCategory =
    ticketType === 'creator'
      ? config.ticket.creatorCategoryId || config.ticket.categoryId || null
      : config.ticket.supportCategoryId || config.ticket.categoryId || null;

  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel],
    },
    {
      id: user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
      ],
    },
    {
      id: guild.members.me.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ReadMessageHistory,
      ],
    },
  ];

  if (config.ticket.staffRoleId) {
    overwrites.push({
      id: config.ticket.staffRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
      ],
    });
  }

  try {
    const ticketChannel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: parentCategory,
      topic: getTicketTopicPrefix(user.id, ticketType),
      permissionOverwrites: overwrites,
    });

    const isCreator = ticketType === 'creator';
    const field1Label = isCreator ? 'Platform & Link' : 'Subject';
    const field1Val = isCreator
      ? interaction.fields.getTextInputValue('creator_platform')
      : interaction.fields.getTextInputValue('support_subject');
    const field2Label = isCreator ? 'Content & Partnership Details' : 'Issue Description';
    const field2Val = isCreator
      ? interaction.fields.getTextInputValue('creator_details')
      : interaction.fields.getTextInputValue('support_details');

    const embed = new EmbedBuilder()
      .setColor(isCreator ? COLORS.NITRO : COLORS.PRIMARY)
      .setTitle(
        `${isCreator ? '🎬 Content Creator Ticket' : '🛠️ Support & Help Ticket'} #${String(number).padStart(4, '0')}`
      )
      .setDescription(
        `Hello <@${user.id}>! Our staff team has been notified and will assist you shortly.`
      )
      .addFields(
        { name: 'Opened By', value: `<@${user.id}> (${user.tag})`, inline: true },
        {
          name: 'Category',
          value: isCreator ? 'Content Creator' : 'Support & Help',
          inline: true,
        },
        { name: field1Label, value: field1Val },
        { name: field2Label, value: field2Val }
      )
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('ticket_close')
        .setLabel('Close Ticket')
        .setEmoji('🔒')
        .setStyle(ButtonStyle.Danger)
    );

    const mentionStaff = config.ticket.staffRoleId ? `<@&${config.ticket.staffRoleId}>` : '';
    await ticketChannel.send({
      content: `<@${user.id}> ${mentionStaff}`.trim(),
      embeds: [embed],
      components: [row],
    });

    return interaction.reply({
      embeds: [
        successEmbed(
          'Ticket Created',
          `Your **${isCreator ? 'Content Creator' : 'Support & Help'}** ticket has been opened at <#${ticketChannel.id}>.`
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  } catch {
    return interaction.reply({
      embeds: [
        errorEmbed(
          'Failed to Create Ticket',
          'Please verify that the bot has **Manage Channels** permission and the configured category ID is valid.'
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }
}

async function handleTicketClose(interaction) {
  const { channel, guild, user } = interaction;
  const config = store.getGuild(guild.id);

  if (!channel.topic?.startsWith('ticket-owner:')) {
    return interaction.reply({
      embeds: [errorEmbed('Invalid Channel', 'This button can only be used inside a ticket channel.')],
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.reply({
    embeds: [
      successEmbed(
        'Ticket Closed',
        `Closed by <@${user.id}>. Generating transcript and deleting this channel in **5 seconds**.`
      ),
    ],
  });

  const [, ownerId, type = 'support'] = channel.topic.split(':');
  let transcriptAttachment = null;
  let messageCount = 0;

  try {
    const messages = await fetchAllChannelMessages(channel);
    const transcript = buildTicketTranscript(channel, messages, {
      closedBy: user,
      ticketType: type,
      ownerId,
    });
    messageCount = transcript.messageCount;
    transcriptAttachment = new AttachmentBuilder(transcript.buffer, { name: transcript.filename });
  } catch (err) {
    console.error('[Ticket] Failed to build transcript:', err);
  }

  const summaryEmbed = new EmbedBuilder()
    .setColor(COLORS.WARNING)
    .setTitle('🔒 Ticket Closed & Transcript Saved')
    .addFields(
      { name: 'Channel', value: channel.name, inline: true },
      { name: 'Type', value: type === 'creator' ? 'Content Creator' : 'Support & Help', inline: true },
      { name: 'Owner', value: `<@${ownerId}>`, inline: true },
      { name: 'Closed By', value: `<@${user.id}>`, inline: true },
      { name: 'Messages Logged', value: `${messageCount}`, inline: true }
    )
    .setTimestamp();

  if (config.ticket.logChannelId) {
    const logChannel = guild.channels.cache.get(config.ticket.logChannelId);
    if (logChannel?.isTextBased()) {
      await logChannel
        .send({
          embeds: [summaryEmbed],
          files: transcriptAttachment ? [transcriptAttachment] : [],
        })
        .catch(() => {});
    }
  }

  // Send a copy of the transcript to the ticket owner via DM if possible
  if (ownerId && transcriptAttachment) {
    const ownerUser = await guild.client.users.fetch(ownerId).catch(() => null);
    if (ownerUser) {
      await ownerUser
        .send({
          embeds: [summaryEmbed],
          files: [transcriptAttachment],
        })
        .catch(() => {});
    }
  }

  setTimeout(() => {
    channel.delete(`Ticket closed by ${user.tag}`).catch(() => {});
  }, 5000);
}

async function handlePanelSuggestOpen(interaction) {
  const config = store.getGuild(interaction.guild.id);
  if (!config.suggestions.enabled || !config.suggestions.channelId) {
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

  const modal = new ModalBuilder()
    .setCustomId('suggest_modal')
    .setTitle('Submit a Suggestion');

  const titleInput = new TextInputBuilder()
    .setCustomId('suggest_title')
    .setLabel('Suggestion Title')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Short summary of your idea')
    .setRequired(true)
    .setMaxLength(100);

  const bodyInput = new TextInputBuilder()
    .setCustomId('suggest_body')
    .setLabel('Suggestion Details')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Explain your suggestion and why it would benefit the community.')
    .setRequired(true)
    .setMaxLength(1000);

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(bodyInput)
  );
  return interaction.showModal(modal);
}

async function handlePanelFeedbackOpen(interaction) {
  const config = store.getGuild(interaction.guild.id);
  const channelId = config.feedback.channelId || config.suggestions.channelId;
  if (!config.feedback.enabled || !channelId) {
    return interaction.reply({
      embeds: [
        errorEmbed(
          'Feedback Not Configured',
          'An administrator must set `FEEDBACK_CHANNEL_ID` in `.env` or run `/setup feedback` first.'
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  const modal = new ModalBuilder()
    .setCustomId('feedback_modal')
    .setTitle('Submit Community Feedback');

  const ratingInput = new TextInputBuilder()
    .setCustomId('feedback_rating')
    .setLabel('Rating (1 to 5)')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('5')
    .setMinLength(1)
    .setMaxLength(1)
    .setRequired(true);

  const bodyInput = new TextInputBuilder()
    .setCustomId('feedback_body')
    .setLabel('Your Feedback')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Share your honest feedback about our server, events, or staff.')
    .setRequired(true)
    .setMaxLength(1000);

  modal.addComponents(
    new ActionRowBuilder().addComponents(ratingInput),
    new ActionRowBuilder().addComponents(bodyInput)
  );
  return interaction.showModal(modal);
}

async function handleSuggestModalSubmit(interaction) {
  const { guild, user } = interaction;
  const config = store.getGuild(guild.id);
  const targetChannel = config.suggestions.channelId
    ? guild.channels.cache.get(config.suggestions.channelId)
    : null;

  if (!config.suggestions.enabled || !targetChannel?.isTextBased()) {
    return interaction.reply({
      embeds: [errorEmbed('Channel Not Found', 'The suggestions channel is missing or disabled.')],
      flags: MessageFlags.Ephemeral,
    });
  }

  const title = interaction.fields.getTextInputValue('suggest_title');
  const content = interaction.fields.getTextInputValue('suggest_body');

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
}

async function handleFeedbackModalSubmit(interaction) {
  const { guild, user } = interaction;
  const config = store.getGuild(guild.id);
  const channelId = config.feedback.channelId || config.suggestions.channelId;
  const targetChannel = channelId ? guild.channels.cache.get(channelId) : null;

  if (!config.feedback.enabled || !targetChannel?.isTextBased()) {
    return interaction.reply({
      embeds: [errorEmbed('Channel Not Found', 'The feedback channel is missing or disabled.')],
      flags: MessageFlags.Ephemeral,
    });
  }

  const rawRating = interaction.fields.getTextInputValue('feedback_rating');
  const rating = parseInt(rawRating, 10);
  if (Number.isNaN(rating) || rating < 1 || rating > 5) {
    return interaction.reply({
      embeds: [errorEmbed('Invalid Rating', 'Please enter a rating number between **1** and **5**.')],
      flags: MessageFlags.Ephemeral,
    });
  }

  const message = interaction.fields.getTextInputValue('feedback_body');
  const embed = buildFeedbackEmbed(user, rating, message);
  await targetChannel.send({ embeds: [embed] });

  return interaction.reply({
    embeds: [
      successEmbed('Feedback Submitted', `Thank you! Your feedback was posted in <#${targetChannel.id}>.`),
    ],
    flags: MessageFlags.Ephemeral,
  });
}

async function handleSuggestionAction(interaction, action) {
  const { guild, message, user, member } = interaction;
  const item = store.getSuggestion(guild.id, message.id);

  if (!item) {
    return interaction.reply({
      embeds: [errorEmbed('Suggestion Not Found', 'This suggestion record no longer exists.')],
      flags: MessageFlags.Ephemeral,
    });
  }

  if (action === 'approve' || action === 'deny') {
    if (!member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        embeds: [
          errorEmbed(
            'Permission Denied',
            'Only staff with the **Manage Server** permission can approve or deny suggestions.'
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    const updated = store.setSuggestionStatus(
      guild.id,
      message.id,
      action === 'approve' ? 'approved' : 'denied',
      user.tag
    );
    const author = await guild.client.users.fetch(updated.authorId).catch(() => null);

    return interaction.update({
      embeds: [buildSuggestionEmbed(updated, author)],
      components: [buildSuggestionButtons(updated)],
    });
  }

  const updated = store.voteSuggestion(guild.id, message.id, user.id, action);
  const author = await guild.client.users.fetch(updated.authorId).catch(() => null);

  return interaction.update({
    embeds: [buildSuggestionEmbed(updated, author)],
    components: [buildSuggestionButtons(updated)],
  });
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction, client) {
    try {
      if (interaction.isChatInputCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return;

        if (!interaction.inGuild()) {
          return interaction.reply({
            embeds: [errorEmbed('Server Only', 'Slash commands can only be used inside a server.')],
            flags: MessageFlags.Ephemeral,
          });
        }

        await command.execute(interaction, client);
        return;
      }

      if (interaction.isButton()) {
        switch (interaction.customId) {
          case 'verify_start':
            return await handleVerifyButton(interaction);
          case 'verify_refresh':
            return await handleVerifyRefresh(interaction);
          case 'verify_open_modal':
            return await handleVerifyOpenModal(interaction);
          case 'ticket_create_creator':
            return await handleTicketButton(interaction, 'creator');
          case 'ticket_create_support':
            return await handleTicketButton(interaction, 'support');
          case 'ticket_close':
            return await handleTicketClose(interaction);
          case 'panel_suggest_open':
            return await handlePanelSuggestOpen(interaction);
          case 'panel_feedback_open':
            return await handlePanelFeedbackOpen(interaction);
          case 'suggest_upvote':
            return await handleSuggestionAction(interaction, 'up');
          case 'suggest_downvote':
            return await handleSuggestionAction(interaction, 'down');
          case 'suggest_approve':
            return await handleSuggestionAction(interaction, 'approve');
          case 'suggest_deny':
            return await handleSuggestionAction(interaction, 'deny');
          default:
            break;
        }
      }

      if (interaction.isModalSubmit()) {
        switch (interaction.customId) {
          case 'verify_modal':
            return await handleVerifyModalSubmit(interaction);
          case 'ticket_modal_creator':
            return await handleTicketModalSubmit(interaction, 'creator');
          case 'ticket_modal_support':
            return await handleTicketModalSubmit(interaction, 'support');
          case 'suggest_modal':
            return await handleSuggestModalSubmit(interaction);
          case 'feedback_modal':
            return await handleFeedbackModalSubmit(interaction);
          default:
            break;
        }
      }
    } catch (error) {
      console.error('[InteractionCreate] Error:', error);
      const replyPayload = {
        embeds: [errorEmbed('Unexpected Error', 'An error occurred while processing this interaction.')],
        flags: MessageFlags.Ephemeral,
      };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(replyPayload).catch(() => {});
      } else {
        await interaction.reply(replyPayload).catch(() => {});
      }
    }
  },
};
