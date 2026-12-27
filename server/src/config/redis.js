import { EventEmitter } from 'node:events';
import Redis from 'ioredis';
import { env } from './env.js';

const CHANNEL_PREFIX = 'krikbuzz:match:';
const localBus = new EventEmitter();
localBus.setMaxListeners(100);
const localLocks = new Map();

let pubClient = null;
let subClient = null;
let isRedisEnabled = false;

const createRedisClient = (url) =>
  new Redis(url, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    tls: url.startsWith('rediss://') ? { rejectUnauthorized: false } : undefined,
    retryStrategy(times) {
      return Math.min(times * 250, 3000);
    },
  });

export const initRedis = async () => {
  if (!env.redisUrl) {
    console.warn('[Redis] REDIS_URL not set — using local in-memory Pub/Sub & lock fallback');
    isRedisEnabled = false;
    return false;
  }

  try {
    pubClient = createRedisClient(env.redisUrl);
    subClient = createRedisClient(env.redisUrl);

    pubClient.on('error', (err) => console.error('[Redis Pub Error]', err.message));
    subClient.on('error', (err) => console.error('[Redis Sub Error]', err.message));

    await Promise.all([pubClient.ping(), subClient.ping()]);
    isRedisEnabled = true;
    console.log('Connected to Redis Pub/Sub');
    return true;
  } catch (err) {
    console.error('[Redis] Connection failed, falling back to local bus:', err.message);
    isRedisEnabled = false;
    return false;
  }
};

export const publishMatchEvent = async (matchId, payload) => {
  const serialized = JSON.stringify(payload);
  if (isRedisEnabled && pubClient) {
    await pubClient.publish(`${CHANNEL_PREFIX}${matchId}`, serialized);
    return;
  }
  localBus.emit(`${CHANNEL_PREFIX}${matchId}`, serialized);
};

export const subscribeAllMatchEvents = async (onEvent) => {
  if (isRedisEnabled && subClient) {
    await subClient.psubscribe(`${CHANNEL_PREFIX}*`);
    subClient.on('pmessage', (_pattern, channel, message) => {
      const matchId = channel.slice(CHANNEL_PREFIX.length);
      try {
        onEvent(matchId, JSON.parse(message));
      } catch (err) {
        console.error('[Redis] Failed to parse message:', err.message);
      }
    });
    return;
  }

  // Fallback listener for single-instance local dev without Redis
  const origEmit = localBus.emit.bind(localBus);
  localBus.emit = (eventName, ...args) => {
    if (typeof eventName === 'string' && eventName.startsWith(CHANNEL_PREFIX)) {
      const matchId = eventName.slice(CHANNEL_PREFIX.length);
      try {
        onEvent(matchId, JSON.parse(args[0]));
      } catch (err) {
        console.error('[LocalBus] Failed to parse message:', err.message);
      }
    }
    return origEmit(eventName, ...args);
  };
};

/**
 * Acquires a short-lived distributed lock so only one backend instance simulates a match tick.
 */
export const acquireDistributedLock = async (key, ownerId, ttlMs = 4000) => {
  if (isRedisEnabled && pubClient) {
    const result = await pubClient.set(key, ownerId, 'PX', ttlMs, 'NX');
    return result === 'OK';
  }

  const now = Date.now();
  const existing = localLocks.get(key);
  if (existing && existing.expiresAt > now && existing.ownerId !== ownerId) {
    return false;
  }
  localLocks.set(key, { ownerId, expiresAt: now + ttlMs });
  return true;
};

const RELEASE_LOCK_LUA = `
  if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
  else
    return 0
  end
`;

export const releaseDistributedLock = async (key, ownerId) => {
  if (isRedisEnabled && pubClient) {
    try {
      await pubClient.eval(RELEASE_LOCK_LUA, 1, key, ownerId);
    } catch {
      // Lock expires naturally via TTL if release fails
    }
    return;
  }

  const existing = localLocks.get(key);
  if (existing && existing.ownerId === ownerId) {
    localLocks.delete(key);
  }
};

export const closeRedis = async () => {
  const closers = [];
  if (pubClient) closers.push(pubClient.quit().catch(() => {}));
  if (subClient) closers.push(subClient.quit().catch(() => {}));
  await Promise.all(closers);
  pubClient = null;
  subClient = null;
  isRedisEnabled = false;
};

export const getRedisStatus = () => ({ enabled: isRedisEnabled });
