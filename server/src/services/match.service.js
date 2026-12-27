import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { ArchivedMatch } from '../models/ArchivedMatch.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { createInitialInnings, DEFAULT_PROBABILITIES } from '../engine/matchPresets.js';
import {
  clearMatchLoop,
  scheduleMatchLoop,
  simulateSingleBall,
} from '../engine/simulationService.js';
import { publishMatchEvent } from '../config/redis.js';
import { ApiError } from '../utils/ApiError.js';

export const listMatches = async () => {
  const matches = await Match.find({})
    .sort({ isDemo: -1, updatedAt: -1 })
    .lean();
  return matches;
};

export const getMatchById = async (matchId) => {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new ApiError(404, `Match "${matchId}" not found`, 'MATCH_NOT_FOUND');
  }
  return match;
};

export const getMatchBallsSince = async (matchId, sinceSeq = 0) => {
  const matchExists = await Match.exists({ matchId });
  if (!matchExists) {
    throw new ApiError(404, `Match "${matchId}" not found`, 'MATCH_NOT_FOUND');
  }

  const balls = await Ball.find({
    matchId,
    seq: { $gt: Math.max(0, sinceSeq) },
  })
    .sort({ seq: 1 })
    .limit(500)
    .lean();

  return balls;
};

export const getArchivedMatches = async (matchId) => {
  const filter = matchId ? { originalMatchId: matchId } : {};
  return ArchivedMatch.find(filter).sort({ completedAt: -1 }).limit(20).lean();
};

const normalizePlayers = (players, teamShortName) => {
  const cleaned = Array.isArray(players)
    ? players
        .filter((p) => p && typeof p.name === 'string' && p.name.trim())
        .map((p) => ({
          name: p.name.trim(),
          role: ['batter', 'bowler', 'allrounder', 'keeper'].includes(p.role)
            ? p.role
            : 'batter',
        }))
    : [];

  if (cleaned.length >= 11) return cleaned.slice(0, 11);

  const filled = [...cleaned];
  for (let i = filled.length + 1; i <= 11; i += 1) {
    filled.push({
      name: `${teamShortName} Player ${i}`,
      role: i >= 7 ? 'bowler' : 'batter',
    });
  }
  return filled;
};

export const createCustomMatch = async (payload, adminUser) => {
  const matchId = payload.matchId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-');

  if (!matchId || matchId === 'demo') {
    throw new ApiError(400, 'Invalid or reserved matchId', 'INVALID_MATCH_ID');
  }

  const existing = await Match.findOne({ matchId });
  if (existing) {
    throw new ApiError(409, `Match "${matchId}" already exists`, 'MATCH_EXISTS');
  }

  const teamAShort = (payload.teamA.shortName || payload.teamA.name.slice(0, 3)).toUpperCase();
  const teamBShort = (payload.teamB.shortName || payload.teamB.name.slice(0, 3)).toUpperCase();

  const teamA = {
    name: payload.teamA.name.trim(),
    shortName: teamAShort,
    players: normalizePlayers(payload.teamA.players, teamAShort),
  };
  const teamB = {
    name: payload.teamB.name.trim(),
    shortName: teamBShort,
    players: normalizePlayers(payload.teamB.players, teamBShort),
  };

  const intervalMs = Math.max(500, Math.min(Number(payload.intervalMs) || 2500, 30000));
  const autoStart = payload.autoStart !== false;

  const match = await Match.create({
    matchId,
    teamA,
    teamB,
    venue: payload.venue.trim(),
    format: payload.format,
    status: 'live',
    currentInnings: 1,
    currentOver: '0.0',
    totalRuns: 0,
    totalWickets: 0,
    target: null,
    matchResult: '',
    isDemo: false,
    lastSeq: 0,
    cycleNumber: 1,
    inningsData: [createInitialInnings(1, teamA, teamB)],
    simulationSettings: {
      isRunning: autoStart,
      intervalMs,
      probabilities: {
        ...DEFAULT_PROBABILITIES,
        ...(payload.probabilities || {}),
      },
    },
  });

  if (autoStart) {
    scheduleMatchLoop(match.matchId, intervalMs);
  }

  await ActivityLog.create({
    userId: adminUser._id,
    action: 'MATCH_CREATED',
    matchId: match.matchId,
    metadata: { format: match.format, venue: match.venue },
  });

  return match;
};

export const controlMatchSimulation = async (matchId, { action, intervalMs, probabilities }, adminUser) => {
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw new ApiError(404, `Match "${matchId}" not found`, 'MATCH_NOT_FOUND');
  }

  if (typeof intervalMs === 'number' && intervalMs >= 500 && intervalMs <= 30000) {
    match.simulationSettings.intervalMs = intervalMs;
  }

  if (probabilities && typeof probabilities === 'object') {
    match.simulationSettings.probabilities = {
      ...match.simulationSettings.probabilities,
      ...probabilities,
    };
  }

  if (action === 'step') {
    await match.save();
    const result = await simulateSingleBall(matchId, { bypassLock: true });
    return { action: 'step', result };
  }

  if (action === 'pause') {
    match.simulationSettings.isRunning = false;
    await match.save();
    clearMatchLoop(matchId);
  } else if (action === 'start' || action === 'resume') {
    match.simulationSettings.isRunning = true;
    await match.save();
    scheduleMatchLoop(matchId, match.simulationSettings.intervalMs);
  } else if (action === 'update') {
    await match.save();
    if (match.simulationSettings.isRunning) {
      scheduleMatchLoop(matchId, match.simulationSettings.intervalMs);
    }
  } else {
    throw new ApiError(400, 'Action must be start, pause, resume, step, or update', 'INVALID_ACTION');
  }

  await publishMatchEvent(matchId, {
    type: 'simulation_status',
    matchId,
    simulationSettings: match.simulationSettings,
  });

  await ActivityLog.create({
    userId: adminUser._id,
    action: 'SIMULATION_CONTROL',
    matchId,
    metadata: { action, intervalMs: match.simulationSettings.intervalMs },
  });

  return { action, match };
};
