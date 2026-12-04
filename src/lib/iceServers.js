export const DEFAULT_STUN_URLS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
];

export const deriveSignalingHttpOrigin = (wsUrl) => {
  if (typeof wsUrl !== 'string' || !wsUrl.trim()) return null;
  try {
    const parsed = new URL(wsUrl);
    if (parsed.protocol === 'wss:') return `https://${parsed.host}`;
    if (parsed.protocol === 'ws:') return `http://${parsed.host}`;
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:')
      return `${parsed.protocol}//${parsed.host}`;
    return null;
  } catch {
    return null;
  }
};

export const normalizeIceServersPayload = (payload) => {
  const rawList = payload?.iceServers;
  if (!Array.isArray(rawList) || rawList.length === 0) return null;

  const iceServers = [];
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') return null;

    let urls = null;
    if (typeof entry.urls === 'string') {
      const trimmed = entry.urls.trim();
      if (trimmed) urls = trimmed;
    } else if (Array.isArray(entry.urls)) {
      const cleaned = entry.urls
        .filter((url) => typeof url === 'string')
        .map((url) => url.trim())
        .filter(Boolean);
      if (cleaned.length > 0) urls = cleaned;
    }

    if (!urls) return null;

    const server = { urls };
    if (typeof entry.username === 'string' && entry.username.length > 0) {
      server.username = entry.username;
    }
    if (typeof entry.credential === 'string' && entry.credential.length > 0) {
      server.credential = entry.credential;
    }
    iceServers.push(server);
  }

  return iceServers.length > 0 ? { iceServers } : null;
};

export const buildFallbackIceServers = (env = {}) => {
  const configuredStunUrls = env.VITE_STUN_URLS?.split(',')
    .map((url) => url.trim())
    .filter(Boolean);
  const servers = [
    {
      urls: configuredStunUrls?.length ? configuredStunUrls : DEFAULT_STUN_URLS,
    },
  ];

  const configuredTurnUrls = (env.VITE_TURN_URLS || env.VITE_TURN_URL)
    ?.split(',')
    .map((url) => url.trim())
    .filter(Boolean);
  if (configuredTurnUrls?.length) {
    servers.push({
      urls: configuredTurnUrls,
      username: env.VITE_TURN_USERNAME,
      credential: env.VITE_TURN_PASSWORD,
    });
  }

  return { iceServers: servers };
};
