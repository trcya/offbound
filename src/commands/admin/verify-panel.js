const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const store = require('../../config/store');
const { COLORS, errorEmbed, successEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('verify-panel')
    .setDescription('Send the 5-Digit Random Captcha Verification panel to a channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption((o) =>
      o
        .setName('channel')
        .setDescription('Target channel (default: current channel)')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    )
    .addStringOption((o) => o.setName('title').setDescription('Custom panel title').setRequired(false))
    .addStringOption((o) =>
      o.setName('description').setDescription('Custom panel description').setRequired(false)
    ),

  async execute(interaction) {
    const config = store.getGuild(interaction.guild.id);
    if (!config.verify.enabled || !config.verify.roleId) {
      return interaction.reply({
        embeds: [
          errorEmbed(
            'Verification Not Configured',
            'Run `/setup verify enabled:true role:@Verified` or configure `VERIFY_ROLE_ID` in `.env` first.'
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
    const title =
      interaction.options.getString('title') || `🔐 Member Verification — ${interaction.guild.name}`;
    const description =
      interaction.options.getString('description') ||
      `To unlock all channels in **${interaction.guild.name}**, please complete the **5-Digit Random Captcha** verification.\n\n` +
        `1️⃣ Click the **Verify** button below.\n` +
        `2️⃣ Read the **5 random digits** from the captcha image.\n` +
        `3️⃣ Click **Enter Code** and submit the 5 digits.`;

    const embed = new EmbedBuilder()
      .setColor(COLORS.SUCCESS)
      .setTitle(title)
      .setDescription(description)
      .setThumbnail(interaction.guild.iconURL({ dynamic: true }) || null)
      .setFooter({ text: '5-Digit Captcha Security System' })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('verify_start')
        .setLabel('Verify')
        .setEmoji('🛡️')
        .setStyle(ButtonStyle.Success)
    );

    await targetChannel.send({ embeds: [embed], components: [row] });

    return interaction.reply({
      embeds: [successEmbed('Panel Sent', `Verification panel has been posted in <#${targetChannel.id}>.`)],
      flags: MessageFlags.Ephemeral,
    });
  },
};
