const fs = require('node:fs');
const path = require('node:path');

function loadCommands(client) {
  const commandsDir = path.join(__dirname, '..', 'commands');
  const commandData = [];

  if (!fs.existsSync(commandsDir)) return commandData;

  const categories = fs.readdirSync(commandsDir, { withFileTypes: true });
  for (const entry of categories) {
    const fullPath = path.join(commandsDir, entry.name);
    if (entry.isDirectory()) {
      const files = fs.readdirSync(fullPath).filter((f) => f.endsWith('.js'));
      for (const file of files) {
        const command = require(path.join(fullPath, file));
        if (command?.data && typeof command.execute === 'function') {
          command.category = command.category || entry.name;
          client.commands.set(command.data.name, command);
          commandData.push(command.data.toJSON());
        }
      }
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      const command = require(fullPath);
      if (command?.data && typeof command.execute === 'function') {
        client.commands.set(command.data.name, command);
        commandData.push(command.data.toJSON());
      }
    }
  }

  return commandData;
}

module.exports = { loadCommands };
