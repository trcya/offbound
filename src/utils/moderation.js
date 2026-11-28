const { EmbedBuilder } = require('discord.js');
const store = require('../config/store');
const { COLORS } = require('./embeds');

function checkHierarchy(actor, targetMember, botMember) {
  if (!targetMember) return { ok: false, reason: 'Member was not found in this server.' };
  if (targetMember.id === actor.id) return { ok: false, reason: 'You cannot perform this action on yourself.' };
  if (targetMember.id === botMember.id) return { ok: false, reason: 'I cannot perform this action on myself.' };
  if (targetMember.id === targetMember.guild.ownerId) {
    return { ok: false, reason: 'Cannot moderate the server owner.' };
  }
  if (
    actor.id !== targetMember.guild.ownerId &&
    actor.roles.highest.comparePositionTo(targetMember.roles.highest) <= 0
  ) {
    return { ok: false, reason: 'The target has an equal or higher role than you.' };
  }
  if (botMember.roles.highest.comparePositionTo(targetMember.roles.highest) <= 0) {
    return { ok: false, reason: 'The target has an equal or higher role than the bot.' };
  }
  return { ok: true };
}

async function sendModLog(guild, { action, targetTag, targetId, moderator, reason, extra }) {
  const config = store.getGuild(guild.id);
  if (!config.modlog.enabled || !config.modlog.channelId) return;

  const channel = guild.channels.cache.get(config.modlog.channelId);
  if (!channel?.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor(COLORS.WARNING)
    .setTitle(`🛡️ Mod-Log: ${action}`)
    .addFields(
      { name: 'Target', value: `${targetTag} (\`${targetId}\`)`, inline: true },
      { name: 'Moderator', value: `<@${moderator.id}>`, inline: true },
      { name: 'Reason', value: reason || 'No reason provided' }
    )
    .setTimestamp();

  if (extra) {
    embed.addFields({ name: 'Details', value: extra });
  }

  await channel.send({ embeds: [embed] }).catch(() => {});
}

module.exports = {
  checkHierarchy,
  sendModLog,
};
