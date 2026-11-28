const inviteCache = new Map();

async function cacheGuildInvites(guild) {
  try {
    const invites = await guild.invites.fetch();
    const map = new Map();
    for (const invite of invites.values()) {
      map.set(invite.code, {
        uses: invite.uses ?? 0,
        inviterId: invite.inviter?.id ?? null,
      });
    }
    inviteCache.set(guild.id, map);
    return map;
  } catch {
    // Bot may not have Manage Guild permission in this server
    return null;
  }
}

function setInvite(guildId, code, uses, inviterId) {
  let map = inviteCache.get(guildId);
  if (!map) {
    map = new Map();
    inviteCache.set(guildId, map);
  }
  map.set(code, { uses: uses ?? 0, inviterId: inviterId ?? null });
}

function deleteInvite(guildId, code) {
  const map = inviteCache.get(guildId);
  if (map) {
    map.delete(code);
  }
}

async function resolveInviter(guild) {
  const previous = inviteCache.get(guild.id) || new Map();
  let currentInvites;

  try {
    currentInvites = await guild.invites.fetch();
  } catch {
    return { inviter: null, inviterId: null, code: null, type: 'unknown' };
  }

  let matchedInvite = null;
  for (const invite of currentInvites.values()) {
    const prev = previous.get(invite.code);
    const prevUses = prev ? prev.uses : 0;
    if ((invite.uses ?? 0) > prevUses) {
      matchedInvite = invite;
      break;
    }
  }

  const updated = new Map();
  for (const invite of currentInvites.values()) {
    updated.set(invite.code, {
      uses: invite.uses ?? 0,
      inviterId: invite.inviter?.id ?? null,
    });
  }
  inviteCache.set(guild.id, updated);

  if (matchedInvite) {
    return {
      inviter: matchedInvite.inviter ?? null,
      inviterId: matchedInvite.inviter?.id ?? null,
      code: matchedInvite.code,
      type: 'normal',
    };
  }

  if (guild.vanityURLCode) {
    return {
      inviter: null,
      inviterId: null,
      code: guild.vanityURLCode,
      type: 'vanity',
    };
  }

  return { inviter: null, inviterId: null, code: null, type: 'unknown' };
}

module.exports = {
  cacheGuildInvites,
  setInvite,
  deleteInvite,
  resolveInviter,
};
