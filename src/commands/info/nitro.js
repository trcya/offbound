const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { COLORS } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nitro')
    .setDescription('View server Nitro Boost status and active boosters'),

  async execute(interaction) {
    const { guild } = interaction;
    await guild.members.fetch().catch(() => {});

    const boosters = guild.members.cache
      .filter((m) => m.premiumSinceTimestamp !== null)
      .sort((a, b) => a.premiumSinceTimestamp - b.premiumSinceTimestamp);

    const boosterList =
      boosters.size === 0
        ? 'No members are currently boosting this server.'
        : Array.from(boosters.values())
            .slice(0, 20)
            .map((m) => `• <@${m.id}> — since <t:${Math.floor(m.premiumSinceTimestamp / 1000)}:R>`)
            .join('\n');

    const embed = new EmbedBuilder()
      .setColor(COLORS.NITRO)
      .setTitle(`🚀 Nitro Boost Status — ${guild.name}`)
      .setThumbnail(guild.iconURL({ size: 256 }) || null)
      .addFields(
        { name: 'Boost Level', value: `Tier ${guild.premiumTier ?? 0}`, inline: true },
        { name: 'Total Boosts', value: `${guild.premiumSubscriptionCount ?? 0} Boosts`, inline: true },
        { name: 'Active Boosters', value: `${boosters.size} Member(s)`, inline: true },
        { name: 'Booster List', value: boosterList }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  },
};
