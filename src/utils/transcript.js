function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTimestamp(ms) {
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

async function fetchAllChannelMessages(channel, maxMessages = 1000) {
  const collected = [];
  let beforeId;

  while (collected.length < maxMessages) {
    const batchSize = Math.min(100, maxMessages - collected.length);
    const batch = await channel.messages.fetch({
      limit: batchSize,
      ...(beforeId ? { before: beforeId } : {}),
    });

    if (batch.size === 0) break;
    for (const msg of batch.values()) {
      collected.push(msg);
    }
    beforeId = batch.last().id;
    if (batch.size < batchSize) break;
  }

  return collected.reverse();
}

function buildTicketTranscript(channel, messages, { closedBy, ticketType = 'support', ownerId = null } = {}) {
  const typeLabel = ticketType === 'creator' ? 'Content Creator' : 'Support & Help';
  const rowsHtml = messages
    .map((msg) => {
      const authorTag = msg.author?.tag || msg.author?.username || 'Unknown User';
      const isBot = Boolean(msg.author?.bot);
      const avatarUrl =
        typeof msg.author?.displayAvatarURL === 'function'
          ? msg.author.displayAvatarURL({ size: 64 })
          : '';
      const timeStr = formatTimestamp(msg.createdTimestamp || Date.now());

      const contentHtml = msg.content
        ? `<div class="content">${escapeHtml(msg.content).replace(/\n/g, '<br>')}</div>`
        : '';

      const embedsHtml = (msg.embeds || [])
        .map((emb) => {
          const title = emb.title ? `<div class="embed-title">${escapeHtml(emb.title)}</div>` : '';
          const desc = emb.description
            ? `<div class="embed-desc">${escapeHtml(emb.description).replace(/\n/g, '<br>')}</div>`
            : '';
          const fields = (emb.fields || [])
            .map(
              (f) =>
                `<div class="embed-field"><span class="field-name">${escapeHtml(f.name)}:</span> ${escapeHtml(f.value)}</div>`
            )
            .join('');
          return `<div class="embed">${title}${desc}${fields}</div>`;
        })
        .join('');

      const attachmentsList = Array.from(msg.attachments?.values?.() || []);
      const attachmentsHtml =
        attachmentsList.length > 0
          ? `<div class="attachments">${attachmentsList
              .map(
                (att) =>
                  `<a href="${escapeHtml(att.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(att.name || att.url)}</a>`
              )
              .join(' • ')}</div>`
          : '';

      return `
        <div class="msg">
          <div class="avatar">${avatarUrl ? `<img src="${escapeHtml(avatarUrl)}" alt="">` : escapeHtml(authorTag[0] || '?')}</div>
          <div class="body">
            <div class="meta">
              <span class="author">${escapeHtml(authorTag)}</span>
              ${isBot ? '<span class="badge">BOT</span>' : ''}
              <span class="time">${escapeHtml(timeStr)}</span>
            </div>
            ${contentHtml}${embedsHtml}${attachmentsHtml}
          </div>
        </div>`;
    })
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Transcript - #${escapeHtml(channel.name)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #1e1f22; color: #dbdee1; margin: 0; padding: 24px; }
    .header { background: #2b2d31; border-radius: 10px; padding: 18px 22px; margin-bottom: 18px; border-left: 4px solid #5865f2; }
    .header h1 { margin: 0 0 8px 0; font-size: 20px; color: #ffffff; }
    .header p { margin: 4px 0; font-size: 13px; color: #b5bac1; }
    .messages { background: #313338; border-radius: 10px; padding: 12px 18px; }
    .msg { display: flex; gap: 12px; padding: 10px 0; border-bottom: 1px solid #26282c; }
    .msg:last-child { border-bottom: none; }
    .avatar { width: 38px; height: 38px; border-radius: 50%; background: #5865f2; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; overflow: hidden; flex-shrink: 0; }
    .avatar img { width: 100%; height: 100%; object-fit: cover; }
    .body { flex: 1; min-width: 0; }
    .meta { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
    .author { font-weight: 600; color: #f2f3f5; font-size: 14px; }
    .badge { background: #5865f2; color: #fff; font-size: 10px; padding: 1px 5px; border-radius: 4px; font-weight: 700; }
    .time { font-size: 11px; color: #949ba4; }
    .content { font-size: 14px; line-height: 1.45; word-wrap: break-word; }
    .embed { background: #2b2d31; border-left: 3px solid #5865f2; border-radius: 6px; padding: 8px 12px; margin-top: 6px; font-size: 13px; }
    .embed-title { font-weight: 700; color: #fff; margin-bottom: 4px; }
    .embed-desc { color: #dbdee1; margin-bottom: 4px; }
    .embed-field { color: #b5bac1; margin-top: 2px; }
    .field-name { font-weight: 600; color: #f2f3f5; }
    .attachments { margin-top: 6px; font-size: 12px; }
    .attachments a { color: #00a8fc; text-decoration: none; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Ticket Transcript — #${escapeHtml(channel.name)}</h1>
    <p><strong>Server:</strong> ${escapeHtml(channel.guild?.name || 'Discord Server')} | <strong>Type:</strong> ${escapeHtml(typeLabel)} | <strong>Messages:</strong> ${messages.length}</p>
    <p><strong>Owner ID:</strong> ${escapeHtml(ownerId || 'Unknown')} | <strong>Closed By:</strong> ${escapeHtml(closedBy?.tag || closedBy?.username || 'Staff')} | <strong>Generated:</strong> ${escapeHtml(formatTimestamp(Date.now()))}</p>
  </div>
  <div class="messages">
    ${rowsHtml || '<p>No messages recorded in this ticket.</p>'}
  </div>
</body>
</html>`;

  return {
    buffer: Buffer.from(html, 'utf8'),
    filename: `transcript-${channel.name}.html`,
    messageCount: messages.length,
  };
}

module.exports = {
  escapeHtml,
  fetchAllChannelMessages,
  buildTicketTranscript,
};
