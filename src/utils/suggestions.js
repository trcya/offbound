const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { COLORS } = require('./embeds');

const STATUS_META = {
  pending: { label: '🟡 Pending Review', color: COLORS.PRIMARY },
  approved: { label: '🟢 Approved', color: COLORS.SUCCESS },
  denied: { label: '🔴 Denied', color: COLORS.DANGER },
};

function buildSuggestionEmbed(item, author) {
  const meta = STATUS_META[item.status] || STATUS_META.pending;
  const totalVotes = item.upvotes.length + item.downvotes.length;
  const approval =
    totalVotes === 0 ? '0%' : `${Math.round((item.upvotes.length / totalVotes) * 100)}%`;

  const embed = new EmbedBuilder()
    .setColor(meta.color)
    .setTitle(`💡 Suggestion: ${item.title}`)
    .setDescription(item.content)
    .addFields(
      { name: 'Status', value: meta.label, inline: true },
      { name: 'Approval', value: `${approval} (${totalVotes} votes)`, inline: true }
    )
    .setTimestamp(item.createdAt);

  if (author) {
    embed.setAuthor({
      name: author.tag || author.username,
      iconURL: author.displayAvatarURL?.({ size: 128 }),
    });
  } else {
    embed.addFields({ name: 'Submitted By', value: `<@${item.authorId}>`, inline: true });
  }

  if (item.reviewedBy) {
    embed.setFooter({ text: `Reviewed by ${item.reviewedBy}` });
  }

  return embed;
}

function buildSuggestionButtons(item) {
  const isFinal = item.status !== 'pending';
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('suggest_upvote')
      .setLabel(`Upvote (${item.upvotes.length})`)
      .setEmoji('👍')
      .setStyle(ButtonStyle.Success)
      .setDisabled(isFinal),
    new ButtonBuilder()
      .setCustomId('suggest_downvote')
      .setLabel(`Downvote (${item.downvotes.length})`)
      .setEmoji('👎')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(isFinal),
    new ButtonBuilder()
      .setCustomId('suggest_approve')
      .setLabel('Approve')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(isFinal),
    new ButtonBuilder()
      .setCustomId('suggest_deny')
      .setLabel('Deny')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(isFinal)
  );
}

function buildFeedbackEmbed(author, rating, message) {
  const clamped = Math.min(5, Math.max(1, Number(rating) || 5));
  const stars = '⭐'.repeat(clamped) + '☆'.repeat(5 - clamped);

  return new EmbedBuilder()
    .setColor(COLORS.INFO)
    .setAuthor({
      name: author.tag || author.username,
      iconURL: author.displayAvatarURL({ size: 128 }),
    })
    .setTitle('📝 New Community Feedback')
    .setDescription(message)
    .addFields(
      { name: 'Rating', value: `${stars} (${clamped}/5)`, inline: true },
      { name: 'Submitted By', value: `<@${author.id}>`, inline: true }
    )
    .setTimestamp();
}

module.exports = {
  buildSuggestionEmbed,
  buildSuggestionButtons,
  buildFeedbackEmbed,
};
