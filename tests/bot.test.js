const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Collection } = require('discord.js');

const { loadCommands } = require('../src/handlers/commandHandler');
const { loadEvents } = require('../src/handlers/eventHandler');
const { CaptchaManager, renderCaptchaPng } = require('../src/utils/captcha');
const { formatTemplate } = require('../src/utils/embeds');
const { buildSuggestionEmbed, buildSuggestionButtons, buildFeedbackEmbed } = require('../src/utils/suggestions');
const { buildTicketTranscript } = require('../src/utils/transcript');
const store = require('../src/config/store');

test('Command handler loads all slash commands cleanly', () => {
  const fakeClient = { commands: new Collection() };
  const jsonList = loadCommands(fakeClient);

  assert.ok(jsonList.length >= 22, `Expected at least 22 commands, got ${jsonList.length}`);
  assert.equal(fakeClient.commands.size, jsonList.length);

  const expectedNames = [
    'setup',
    'verify-panel',
    'ticket-panel',
    'feedback-panel',
    'say',
    'suggest',
    'feedback',
    'invites',
    'invite-leaderboard',
    'manage-invites',
    'kick',
    'ban',
    'unban',
    'timeout',
    'clear',
    'warn',
    'help',
    'ping',
    'serverinfo',
    'userinfo',
    'avatar',
    'nitro',
  ];

  for (const name of expectedNames) {
    assert.ok(fakeClient.commands.has(name), `Missing command: ${name}`);
  }
});

test('Event handler registers all bot events cleanly', () => {
  const registered = [];
  const fakeClient = {
    once: (name) => registered.push({ name, once: true }),
    on: (name) => registered.push({ name, once: false }),
  };

  loadEvents(fakeClient);
  assert.ok(registered.length >= 7, `Expected at least 7 events, got ${registered.length}`);
});

test('Captcha generates 5 random digits and valid PNG buffer', () => {
  const session = CaptchaManager.createSession('test-guild', 'test-user');
  assert.match(session.code, /^\d{5}$/);
  assert.equal(session.attemptsLeft, 3);
  assert.ok(Buffer.isBuffer(session.imageBuffer));

  assert.deepEqual(
    session.imageBuffer.subarray(0, 8),
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  );

  const wrong = CaptchaManager.verify('test-guild', 'test-user', session.code === '00000' ? '99999' : '00000');
  assert.equal(wrong.ok, false);
  assert.equal(wrong.reason, 'mismatch');
  assert.equal(wrong.attemptsLeft, 2);

  const right = CaptchaManager.verify('test-guild', 'test-user', session.code);
  assert.equal(right.ok, true);
  assert.equal(right.reason, 'matched');

  assert.equal(CaptchaManager.getSession('test-guild', 'test-user'), null);

  const png = renderCaptchaPng('58291');
  assert.ok(png.length > 500);
});

test('Format template replaces placeholders safely', () => {
  const out = formatTemplate('Welcome {user} to {server}, member #{memberCount}, invited by {inviter}', {
    user: '<@123>',
    server: 'Offbound',
    memberCount: 42,
    inviter: '<@456>',
  });
  assert.equal(out, 'Welcome <@123> to Offbound, member #42, invited by <@456>');
});

test('Store loads .env channel IDs as defaults and handles invites, warnings, tickets, and suggestions', async () => {
  process.env.WELCOME_CHANNEL_ID = '111111111111111111';
  process.env.TICKET_CREATOR_CATEGORY_ID = '222222222222222222';
  process.env.TICKET_SUPPORT_CATEGORY_ID = '333333333333333333';
  process.env.SUGGESTIONS_CHANNEL_ID = '444444444444444444';
  process.env.FEEDBACK_CHANNEL_ID = '555555555555555555';

  const guildId = 'unit-test-guild-env';
  delete store.data.guilds[guildId];

  const config = store.getGuild(guildId);
  assert.equal(config.welcome.enabled, true);
  assert.equal(config.welcome.channelId, '111111111111111111');
  assert.equal(config.ticket.enabled, true);
  assert.equal(config.ticket.creatorCategoryId, '222222222222222222');
  assert.equal(config.ticket.supportCategoryId, '333333333333333333');
  assert.equal(config.suggestions.channelId, '444444444444444444');
  assert.equal(config.feedback.channelId, '555555555555555555');

  store.recordJoinInvite(guildId, 'member-1', { inviterId: 'inviter-1', code: 'abc', type: 'normal', isFake: false });
  store.recordJoinInvite(guildId, 'member-2', { inviterId: 'inviter-1', code: 'abc', type: 'normal', isFake: true });
  store.recordLeaveInvite(guildId, 'member-1');
  store.addBonusInvites(guildId, 'inviter-1', 3);

  const totals = store.getInviteTotals(guildId, 'inviter-1');
  assert.equal(totals.total, 2);

  const warn = store.addWarning(guildId, 'member-1', 'mod-1', 'Spam');
  assert.ok(warn.id);
  assert.equal(store.clearWarnings(guildId, 'member-1'), 1);

  const n1 = store.nextTicketNumber(guildId);
  const n2 = store.nextTicketNumber(guildId);
  assert.equal(n2, n1 + 1);

  const item = store.createSuggestion(guildId, 'msg-1', 'user-1', 'Add Tournaments', 'Host weekly events');
  assert.equal(item.status, 'pending');
  store.voteSuggestion(guildId, 'msg-1', 'voter-1', 'up');
  store.voteSuggestion(guildId, 'msg-1', 'voter-2', 'down');
  const reviewed = store.setSuggestionStatus(guildId, 'msg-1', 'approved', 'Admin#0001');
  assert.equal(reviewed.status, 'approved');
  assert.equal(reviewed.upvotes.length, 1);
  assert.equal(reviewed.downvotes.length, 1);

  const sEmbed = buildSuggestionEmbed(reviewed, null);
  const sRow = buildSuggestionButtons(reviewed);
  const fEmbed = buildFeedbackEmbed({ id: 'u1', username: 'Tester', displayAvatarURL: () => null }, 5, 'Great server!');
  assert.ok(sEmbed.data.title.includes('Add Tournaments'));
  assert.equal(sRow.components.length, 4);
  assert.ok(fEmbed.data.fields[0].value.includes('5/5'));

  delete store.data.guilds[guildId];
  delete process.env.WELCOME_CHANNEL_ID;
  delete process.env.TICKET_CREATOR_CATEGORY_ID;
  delete process.env.TICKET_SUPPORT_CATEGORY_ID;
  delete process.env.SUGGESTIONS_CHANNEL_ID;
  delete process.env.FEEDBACK_CHANNEL_ID;
  await store.save();
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'data', 'database.json')));
});

test('Ticket transcript generates valid escaped HTML file', () => {
  const fakeChannel = { name: 'support-0001-tester', guild: { name: 'Offbound' } };
  const messages = [
    {
      author: { tag: 'Tester#0001', bot: false, displayAvatarURL: () => 'https://example.com/a.png' },
      createdTimestamp: Date.UTC(2026, 10, 28, 12, 0, 0),
      content: 'Hello <script>alert(1)</script>\nNeed help!',
      embeds: [{ title: 'Ticket Info', description: 'Details here', fields: [{ name: 'Subject', value: 'Help' }] }],
      attachments: new Map([['1', { url: 'https://example.com/file.png', name: 'file.png' }]]),
    },
  ];

  const transcript = buildTicketTranscript(fakeChannel, messages, {
    closedBy: { tag: 'Mod#0001' },
    ticketType: 'support',
    ownerId: '123456',
  });

  assert.equal(transcript.filename, 'transcript-support-0001-tester.html');
  assert.equal(transcript.messageCount, 1);
  const html = transcript.buffer.toString('utf8');
  assert.ok(html.includes('Ticket Transcript — #support-0001-tester'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('Support &amp; Help'));
  assert.ok(html.includes('file.png'));
});
