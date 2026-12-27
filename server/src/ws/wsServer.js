import { WebSocket, WebSocketServer } from 'ws';
import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { subscribeAllMatchEvents } from '../config/redis.js';

const HEARTBEAT_INTERVAL_MS = 30000;
const MAX_BUFFERED_BYTES = 1024 * 1024; // 1 MB backpressure guard

const matchRooms = new Map(); // matchId -> Set<WebSocket>
let wss = null;
let heartbeatTimer = null;

const addSocketToRoom = (matchId, ws) => {
  if (!matchRooms.has(matchId)) {
    matchRooms.set(matchId, new Set());
  }
  matchRooms.get(matchId).add(ws);
};

const removeSocketFromRoom = (matchId, ws) => {
  const room = matchRooms.get(matchId);
  if (!room) return;
  room.delete(ws);
  if (room.size === 0) {
    matchRooms.delete(matchId);
  }
};

const safeSend = (ws, payloadObj) => {
  if (ws.readyState !== WebSocket.OPEN) return;
  if (ws.bufferedAmount > MAX_BUFFERED_BYTES) return;
  ws.send(JSON.stringify(payloadObj));
};

export const broadcastToMatchRoom = (matchId, payloadObj) => {
  const room = matchRooms.get(matchId);
  if (!room || room.size === 0) return;

  const serialized = JSON.stringify(payloadObj);
  for (const ws of room) {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount <= MAX_BUFFERED_BYTES) {
      ws.send(serialized);
    }
  }
};

export const initWebSocketServer = async (httpServer) => {
  wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', async (req, socket, head) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      if (url.pathname !== '/ws') {
        socket.destroy();
        return;
      }

      const matchId = (url.searchParams.get('matchId') || 'demo').trim();
      const sinceRaw = url.searchParams.get('since');
      const since = sinceRaw !== null ? Math.max(0, Number.parseInt(sinceRaw, 10) || 0) : 0;

      const match = await Match.findOne({ matchId }).lean();
      if (!match) {
        socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        ws.matchId = matchId;
        ws.since = since;
        ws.isAlive = true;
        wss.emit('connection', ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (ws) => {
    const { matchId, since } = ws;
    addSocketToRoom(matchId, ws);

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('close', () => {
      removeSocketFromRoom(matchId, ws);
    });

    ws.on('error', () => {
      removeSocketFromRoom(matchId, ws);
    });

    try {
      // Replay missed balls in ascending sequence order immediately on connect/reconnect
      const missedBalls = await Ball.find({
        matchId,
        seq: { $gt: since },
      })
        .sort({ seq: 1 })
        .limit(500)
        .lean();

      for (const ball of missedBalls) {
        safeSend(ws, {
          type: 'ball',
          seq: ball.seq,
          ball,
          replayed: true,
        });
      }

      safeSend(ws, {
        type: 'sync',
        matchId,
        replayedCount: missedBalls.length,
        latestSeq: missedBalls.length > 0 ? missedBalls[missedBalls.length - 1].seq : since,
      });
    } catch (err) {
      safeSend(ws, {
        type: 'error',
        message: 'Failed to replay missed deliveries',
      });
      console.error('[WS] Replay error:', err.message);
    }
  });

  // Heartbeat loop to terminate half-open / dead mobile connections
  heartbeatTimer = setInterval(() => {
    if (!wss) return;
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        removeSocketFromRoom(ws.matchId, ws);
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);

  // Subscribe to Redis Pub/Sub so events published by any backend instance reach local clients
  await subscribeAllMatchEvents((matchId, eventPayload) => {
    broadcastToMatchRoom(matchId, eventPayload);
  });

  console.log('Native WebSocket server attached at /ws');
  return wss;
};

export const closeWebSocketServer = async () => {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (wss) {
    for (const ws of wss.clients) {
      ws.terminate();
    }
    await new Promise((resolve) => wss.close(() => resolve()));
    wss = null;
  }
  matchRooms.clear();
};

export const getConnectedCount = (matchId) => matchRooms.get(matchId)?.size || 0;
