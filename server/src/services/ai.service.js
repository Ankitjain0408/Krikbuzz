import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { publishMatchEvent } from '../config/redis.js';
import { calculateRunRate } from '../engine/scoringEngine.js';

let aiClient = null;

const getGeminiClient = () => {
  if (!env.geminiApiKey) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return aiClient;
};

/**
 * Generates short, punchy live cricket commentary asynchronously AFTER ball persistence & broadcast.
 * Never blocks the scoring loop.
 */
export const enrichBallCommentaryAsync = (ball, matchSummary) => {
  // Only enrich milestone/exciting deliveries or every 6th ball to stay responsive & quota-friendly
  const isInteresting =
    ball.wicket || ball.batterRuns >= 4 || ball.seq % 6 === 0;

  if (!isInteresting || !env.geminiApiKey) return;

  setImmediate(async () => {
    try {
      const client = getGeminiClient();
      if (!client) return;

      const prompt = [
        'You are an energetic live cricket TV commentator. Note: this is a simulated match.',
        `Match: ${matchSummary.teamA} vs ${matchSummary.teamB} (${matchSummary.format}).`,
        `Score: ${matchSummary.totalRuns}/${matchSummary.totalWickets} in ${matchSummary.currentOver} overs (Innings ${ball.innings}).`,
        `Delivery: ${ball.bowler} to ${ball.striker}, base call: "${ball.commentary}".`,
        'Write ONE vivid 1-sentence commentary line (max 24 words). No hashtags or markdown.',
      ].join('\n');

      const response = await client.models.generateContent({
        model: env.geminiModel,
        contents: prompt,
      });

      const text = response?.text?.trim();
      if (!text) return;

      await Ball.updateOne(
        { matchId: ball.matchId, seq: ball.seq },
        { $set: { aiCommentary: text } }
      );

      await publishMatchEvent(ball.matchId, {
        type: 'commentary_update',
        matchId: ball.matchId,
        seq: ball.seq,
        aiCommentary: text,
      });
    } catch (err) {
      console.warn('[AI Commentary] Non-fatal enrichment error:', err.message);
    }
  });
};

const buildMatchContextSnapshot = async (matchId) => {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) return null;

  const recentBalls = await Ball.find({ matchId, cycleNumber: match.cycleNumber })
    .sort({ seq: -1 })
    .limit(12)
    .lean();

  const currentInn =
    match.inningsData.find((i) => i.inningsNumber === match.currentInnings) ||
    match.inningsData[match.inningsData.length - 1];

  const allBatters = match.inningsData.flatMap((inn) =>
    inn.batters.map((b) => ({ ...b, team: inn.battingTeam, innings: inn.inningsNumber }))
  );
  const topScorer = [...allBatters].sort((a, b) => b.runs - a.runs)[0] || null;

  const allBowlers = match.inningsData.flatMap((inn) =>
    inn.bowlers.map((b) => ({ ...b, team: inn.bowlingTeam, innings: inn.inningsNumber }))
  );
  const topBowler = [...allBowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  )[0] || null;

  const crr = currentInn ? calculateRunRate(currentInn.runs, currentInn.legalBalls) : 0;

  return { match, currentInn, recentBalls, topScorer, topBowler, crr };
};

const deterministicFallbackAnswer = (question, ctx) => {
  const q = question.toLowerCase();
  const { match, currentInn, topScorer, topBowler, crr, recentBalls } = ctx;

  if (q.includes('top scorer') || q.includes('highest') || q.includes('most runs')) {
    if (!topScorer) return 'No batting stats recorded yet.';
    return `In this simulated match, the top scorer so far is ${topScorer.name} (${topScorer.team}) with ${topScorer.runs} runs off ${topScorer.balls} balls (${topScorer.fours} fours, ${topScorer.sixes} sixes).`;
  }

  if (q.includes('wicket') || q.includes('bowler') || q.includes('bowling')) {
    if (!topBowler) return 'No bowling stats recorded yet.';
    return `The leading bowler in this simulated match is ${topBowler.name} (${topBowler.team}) with ${topBowler.wickets} wicket(s) for ${topBowler.runsConceded} runs.`;
  }

  if (q.includes('target') || q.includes('need') || q.includes('chase')) {
    if (!match.target) {
      return `${currentInn?.battingTeam || match.teamA.name} are batting first in Innings ${match.currentInnings} at ${match.totalRuns}/${match.totalWickets} (${match.currentOver} overs). No target is set yet.`;
    }
    const needed = Math.max(0, match.target - match.totalRuns);
    return `The target in this simulated match is ${match.target}. ${currentInn?.battingTeam} are ${match.totalRuns}/${match.totalWickets} (${match.currentOver} overs) and need ${needed} more run(s).`;
  }

  if (q.includes('last') || q.includes('recent') || q.includes('ball')) {
    const latest = recentBalls[0];
    if (!latest) return 'No deliveries have been bowled yet.';
    return `Latest delivery (#${latest.seq}): ${latest.commentary}`;
  }

  return `[Simulated Match Summary] ${match.teamA.name} vs ${match.teamB.name} (${match.format}) at ${match.venue}. Status: ${match.status.toUpperCase()}. Current score: ${currentInn?.battingTeam || ''} ${match.totalRuns}/${match.totalWickets} in ${match.currentOver} overs (CRR: ${crr}).${match.target ? ` Target: ${match.target}.` : ''}${topScorer ? ` Top scorer: ${topScorer.name} (${topScorer.runs}).` : ''}`;
};

export const answerMatchQuestion = async (matchId, question) => {
  const ctx = await buildMatchContextSnapshot(matchId);
  if (!ctx) {
    return null;
  }

  const client = getGeminiClient();
  if (!client) {
    return {
      answer: deterministicFallbackAnswer(question, ctx),
      source: 'analytics-fallback',
    };
  }

  try {
    const { match, currentInn, recentBalls, topScorer, topBowler, crr } = ctx;
    const summaryData = {
      note: 'THIS IS A SIMULATED CRICKET MATCH.',
      matchId: match.matchId,
      teams: `${match.teamA.name} vs ${match.teamB.name}`,
      format: match.format,
      venue: match.venue,
      status: match.status,
      matchResult: match.matchResult,
      currentInnings: match.currentInnings,
      score: `${match.totalRuns}/${match.totalWickets}`,
      overs: match.currentOver,
      currentRunRate: crr,
      target: match.target,
      striker: currentInn?.striker,
      nonStriker: currentInn?.nonStriker,
      bowler: currentInn?.bowler,
      topScorer,
      topBowler,
      inningsSummaries: match.inningsData.map((inn) => ({
        innings: inn.inningsNumber,
        battingTeam: inn.battingTeam,
        runs: inn.runs,
        wickets: inn.wickets,
        legalBalls: inn.legalBalls,
        batters: inn.batters,
        bowlers: inn.bowlers,
      })),
      recentDeliveries: recentBalls.slice(0, 6).map((b) => b.commentary),
    };

    const prompt = [
      'You are Krikbuzz AI, a concise cricket analyst. Always refer to the match data provided below and clearly treat it as a simulated match when relevant. Never invent stats not present in the JSON.',
      `MATCH_DATA: ${JSON.stringify(summaryData)}`,
      `USER_QUESTION: ${question}`,
      'Answer accurately in 2-3 clear sentences.',
    ].join('\n\n');

    const response = await client.models.generateContent({
      model: env.geminiModel,
      contents: prompt,
    });

    const answer = response?.text?.trim();
    if (!answer) {
      return {
        answer: deterministicFallbackAnswer(question, ctx),
        source: 'analytics-fallback',
      };
    }

    return { answer, source: 'gemini' };
  } catch (err) {
    console.warn('[AI Ask] Gemini call failed, using fallback:', err.message);
    return {
      answer: deterministicFallbackAnswer(question, ctx),
      source: 'analytics-fallback',
    };
  }
};
