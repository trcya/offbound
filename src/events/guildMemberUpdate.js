const { Events, EmbedBuilder } = require('discord.js');
const store = require('../config/store');
const { COLORS } = require('../utils/embeds');

module.exports = {
  name: Events.GuildMemberUpdate,
  async execute(oldMember, newMember) {
    const guild = newMember.guild;
    const config = store.getGuild(guild.id);
    if (!config.nitro.enabled || !config.nitro.channelId) return;

    const channel = guild.channels.cache.get(config.nitro.channelId);
    if (!channel?.isTextBased()) return;

    const oldBoost = oldMember.premiumSinceTimestamp;
    const newBoost = newMember.premiumSinceTimestamp;

    // Member started boosting the server
    if (!oldBoost && newBoost) {
      const embed = new EmbedBuilder()
        .setColor(COLORS.NITRO)
        .setTitle('🚀 New Server Boost!')
        .setDescription(
          `Thank you so much <@${newMember.id}> for boosting **${guild.name}** with **Discord Nitro**! 💖`
        )
        .setThumbnail(newMember.user.displayAvatarURL({ size: 256 }))
        .addFields(
          {
            name: 'Total Server Boosts',
            value: `${guild.premiumSubscriptionCount ?? 0} Boosts`,
            inline: true,
          },
          {
            name: 'Boost Level',
            value: `Tier ${guild.premiumTier ?? 0}`,
            inline: true,
          }
        )
        .setFooter({ text: `Booster: ${newMember.user.tag}` })
        .setTimestamp();

      await channel.send({ content: `🎉 <@${newMember.id}>`, embeds: [embed] }).catch(() => {});
      return;
    }

    // Member stopped boosting the server
    if (oldBoost && !newBoost) {
      const embed = new EmbedBuilder()
        .setColor(COLORS.WARNING)
        .setTitle('💔 Server Boost Ended')
        .setDescription(
          `<@${newMember.id}>'s Nitro Boost for **${guild.name}** has expired.`
        )
        .setThumbnail(newMember.user.displayAvatarURL({ size: 256 }))
        .addFields(
          {
            name: 'Total Server Boosts',
            value: `${guild.premiumSubscriptionCount ?? 0} Boosts`,
            inline: true,
          },
          {
            name: 'Boost Level',
            value: `Tier ${guild.premiumTier ?? 0}`,
            inline: true,
          }
        )
        .setTimestamp();

      await channel.send({ embeds: [embed] }).catch(() => {});
    }
  },
};
