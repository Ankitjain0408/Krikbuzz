import crypto from 'node:crypto';
import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { Prediction } from '../models/Prediction.js';
import { ArchivedMatch } from '../models/ArchivedMatch.js';
import {
  acquireDistributedLock,
  publishMatchEvent,
  releaseDistributedLock,
} from '../config/redis.js';
import {
  buildDemoMatchSeed,
  createInitialInnings,
  DEMO_TEAM_AUSTRALIA,
  DEMO_TEAM_INDIA,
} from './matchPresets.js';
import { applyDelivery, formatOversFromBalls } from './scoringEngine.js';
import { generateDeliveryOutcome } from './outcomeGenerator.js';
import { settleOverPredictions } from '../services/prediction.service.js';
import { enrichBallCommentaryAsync } from '../services/ai.service.js';

const instanceId = crypto.randomUUID();
const activeTimers = new Map(); // matchId -> Timeout
let isShuttingDown = false;

const buildMatchSummary = (matchDoc) => ({
  matchId: matchDoc.matchId,
  status: matchDoc.status,
  format: matchDoc.format,
  isDemo: matchDoc.isDemo,
  cycleNumber: matchDoc.cycleNumber,
  currentInnings: matchDoc.currentInnings,
  currentOver: matchDoc.currentOver,
  totalRuns: matchDoc.totalRuns,
  totalWickets: matchDoc.totalWickets,
  target: matchDoc.target,
  matchResult: matchDoc.matchResult,
  lastSeq: matchDoc.lastSeq,
  teamA: matchDoc.teamA.name,
  teamB: matchDoc.teamB.name,
  inningsData: matchDoc.inningsData,
  simulationSettings: matchDoc.simulationSettings,
});

const archiveAndResetDemoMatch = async (matchDoc) => {
  const allBatters = matchDoc.inningsData.flatMap((inn) => inn.batters || []);
  const topBatter = [...allBatters].sort((a, b) => b.runs - a.runs)[0];

  const allBowlers = matchDoc.inningsData.flatMap((inn) => inn.bowlers || []);
  const topBowler = [...allBowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  )[0];

  await ArchivedMatch.create({
    originalMatchId: matchDoc.matchId,
    cycleNumber: matchDoc.cycleNumber,
    teamAName: matchDoc.teamA.name,
    teamBName: matchDoc.teamB.name,
    venue: matchDoc.venue,
    format: matchDoc.format,
    target: matchDoc.target,
    matchResult: matchDoc.matchResult || 'Completed',
    inningsSummary: matchDoc.inningsData.map((inn) => ({
      inningsNumber: inn.inningsNumber,
      battingTeam: inn.battingTeam,
      runs: inn.runs,
      wickets: inn.wickets,
      overs: formatOversFromBalls(inn.legalBalls),
    })),
    topScorer: topBatter ? `${topBatter.name} (${topBatter.runs})` : '',
    topBowler: topBowler ? `${topBowler.name} (${topBowler.wickets}/${topBowler.runsConceded})` : '',
  });

  // Clear per-cycle over predictions on demo so fans can predict overs in the fresh cycle
  await Prediction.deleteMany({ matchId: matchDoc.matchId });

  const nextCycle = (matchDoc.cycleNumber || 1) + 1;
  // Alternate who bats first each simulated cycle for variety
  const indiaFirst = nextCycle % 2 === 1;
  const firstTeam = indiaFirst ? DEMO_TEAM_INDIA : DEMO_TEAM_AUSTRALIA;
  const secondTeam = indiaFirst ? DEMO_TEAM_AUSTRALIA : DEMO_TEAM_INDIA;

  const updated = await Match.findOneAndUpdate(
    { matchId: matchDoc.matchId },
    {
      $set: {
        status: 'live',
        currentInnings: 1,
        currentOver: '0.0',
        totalRuns: 0,
        totalWickets: 0,
        target: null,
        matchResult: '',
        cycleNumber: nextCycle,
        inningsData: [createInitialInnings(1, firstTeam, secondTeam)],
        'simulationSettings.isRunning': true,
      },
    },
    { new: true }
  );

  if (updated) {
    await publishMatchEvent(updated.matchId, {
      type: 'match_cycle',
      matchId: updated.matchId,
      cycleNumber: updated.cycleNumber,
      match: buildMatchSummary(updated),
    });
  }
};

/**
 * Generates, persists, and broadcasts a single delivery for `matchId`.
 * Safe under multi-instance execution via Redis distributed lock.
 */
export const simulateSingleBall = async (matchId, { bypassLock = false } = {}) => {
  const lockKey = `lock:sim:${matchId}`;
  if (!bypassLock) {
    const acquired = await acquireDistributedLock(lockKey, instanceId, 4500);
    if (!acquired) return null;
  }

  try {
    const matchDoc = await Match.findOne({ matchId });
    if (!matchDoc) return null;

    if (matchDoc.status === 'completed') {
      if (matchDoc.isDemo) {
        await archiveAndResetDemoMatch(matchDoc);
      }
      return null;
    }

    const plainState = matchDoc.toObject();
    const outcome = generateDeliveryOutcome(plainState);
    const { state: nextState, ballRecord, events } = applyDelivery(plainState, outcome);

    // 1. Persist Ball FIRST (unique index { matchId, seq } prevents duplicates)
    const savedBall = await Ball.create(ballRecord);

    // 2. Persist updated Match state in MongoDB
    const updatedMatch = await Match.findOneAndUpdate(
      { matchId, lastSeq: plainState.lastSeq },
      {
        $set: {
          status: nextState.status,
          currentInnings: nextState.currentInnings,
          currentOver: nextState.currentOver,
          totalRuns: nextState.totalRuns,
          totalWickets: nextState.totalWickets,
          target: nextState.target,
          matchResult: nextState.matchResult,
          lastSeq: nextState.lastSeq,
          inningsData: nextState.inningsData,
        },
      },
      { new: true }
    );

    if (!updatedMatch) {
      return null;
    }

    const plainBall = savedBall.toObject();
    const matchSummary = buildMatchSummary(updatedMatch);

    // 3. Broadcast AFTER persistence via Redis Pub/Sub -> WebSocket fan-out
    await publishMatchEvent(matchId, {
      type: 'ball',
      seq: plainBall.seq,
      ball: plainBall,
      match: matchSummary,
    });

    // 4. Settle over predictions if an over just completed
    if (events.overCompleted && events.completedOverNumber) {
      const completedInn = updatedMatch.inningsData.find(
        (i) => i.inningsNumber === events.completedInningsNumber
      );
      const overStat = completedInn?.overHistory?.find(
        (o) => o.overNumber === events.completedOverNumber
      );
      if (overStat) {
        await settleOverPredictions({
          matchId,
          innings: events.completedInningsNumber,
          overNumber: events.completedOverNumber,
          overRuns: overStat.runs,
        });
      }
    }

    // 5. Async non-blocking Gemini commentary enrichment
    enrichBallCommentaryAsync(plainBall, matchSummary);

    return { ball: plainBall, match: matchSummary, events };
  } catch (err) {
    if (err.code === 11000) {
      // Another instance beat us cleanly on sequence allocation; safe to skip
      return null;
    }
    console.error(`[Simulator:${matchId}] Tick error:`, err.message);
    return null;
  } finally {
    if (!bypassLock) {
      await releaseDistributedLock(lockKey, instanceId);
    }
  }
};

export const scheduleMatchLoop = (matchId, intervalMs = 2500) => {
  if (isShuttingDown) return;
  clearMatchLoop(matchId);

  const safeInterval = Math.max(500, Math.min(intervalMs, 30000));
  const timer = setTimeout(async () => {
    activeTimers.delete(matchId);
    if (isShuttingDown) return;

    const match = await Match.findOne({ matchId }).lean();
    if (!match) return;

    if (!match.simulationSettings?.isRunning && !match.isDemo) {
      return;
    }

    // If demo is paused explicitly by admin, respect pause; otherwise keep running
    if (match.simulationSettings?.isRunning) {
      const result = await simulateSingleBall(matchId);
      const nextDelay =
        result?.events?.matchCompleted && match.isDemo
          ? 8000
          : match.simulationSettings?.intervalMs || safeInterval;
      scheduleMatchLoop(matchId, nextDelay);
    }
  }, safeInterval);

  activeTimers.set(matchId, timer);
};

export const clearMatchLoop = (matchId) => {
  const existing = activeTimers.get(matchId);
  if (existing) {
    clearTimeout(existing);
    activeTimers.delete(matchId);
  }
};

export const ensureDemoMatch = async () => {
  let demo = await Match.findOne({ matchId: 'demo' });
  if (!demo) {
    demo = await Match.create(buildDemoMatchSeed());
    console.log('Initialized permanent simulated demo match (India vs Australia)');
  } else {
    // Ensure demo always resumes automatically after backend restarts
    if (!demo.simulationSettings?.isRunning) {
      demo.simulationSettings.isRunning = true;
      await demo.save();
    }
    if (demo.status === 'completed') {
      await archiveAndResetDemoMatch(demo);
    }
    console.log(`Restored demo match at seq=${demo.lastSeq}, score=${demo.totalRuns}/${demo.totalWickets} (${demo.currentOver})`);
  }
  return demo;
};

export const initSimulationEngine = async () => {
  isShuttingDown = false;
  await ensureDemoMatch();

  const runningMatches = await Match.find({
    $or: [{ matchId: 'demo' }, { status: 'live', 'simulationSettings.isRunning': true }],
  }).lean();

  for (const match of runningMatches) {
    scheduleMatchLoop(match.matchId, match.simulationSettings?.intervalMs || 2500);
  }
  console.log(`Simulation engine active for ${runningMatches.length} match(es)`);
};

export const stopSimulationEngine = () => {
  isShuttingDown = true;
  for (const timer of activeTimers.values()) {
    clearTimeout(timer);
  }
  activeTimers.clear();
};
