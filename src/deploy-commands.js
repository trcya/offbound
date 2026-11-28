require('dotenv').config();
const { REST, Routes, Collection } = require('discord.js');
const { loadCommands } = require('./handlers/commandHandler');

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID;

if (!token || !clientId) {
  console.error('[Error] Please set DISCORD_TOKEN and CLIENT_ID in your .env file!');
  process.exit(1);
}

const dummyClient = { commands: new Collection() };
const commands = loadCommands(dummyClient);

const rest = new REST().setToken(token);

(async () => {
  try {
    console.log(`[Deploy] Registering ${commands.length} slash commands...`);
    if (guildId) {
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
      console.log(`[Deploy] Successfully registered ${commands.length} commands to Guild ${guildId}.`);
    } else {
      await rest.put(Routes.applicationCommands(clientId), { body: commands });
      console.log(`[Deploy] Successfully registered ${commands.length} commands globally.`);
    }
  } catch (error) {
    console.error('[Deploy] Failed to register commands:', error);
    process.exit(1);
  }
})();
