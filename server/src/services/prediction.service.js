import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import { Notification } from '../models/Notification.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { FORMAT_RULES } from '../engine/matchPresets.js';
import { publishMatchEvent } from '../config/redis.js';
import { ApiError } from '../utils/ApiError.js';

const POINTS_PER_WIN = 10;

export const getBucketForRuns = (runs) => {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
};

export const placePrediction = async ({ userId, matchId, innings, over, bucket }) => {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new ApiError(404, `Match "${matchId}" not found`, 'MATCH_NOT_FOUND');
  }
  if (match.status !== 'live') {
    throw new ApiError(400, 'Predictions can only be placed on a live match', 'MATCH_NOT_LIVE');
  }
  if (innings !== match.currentInnings) {
    throw new ApiError(
      400,
      `Predictions must target the active innings (${match.currentInnings})`,
      'INVALID_INNINGS'
    );
  }

  const maxOvers = FORMAT_RULES[match.format]?.maxOvers || 20;
  if (over < 1 || over > maxOvers) {
    throw new ApiError(400, `Over must be between 1 and ${maxOvers}`, 'INVALID_OVER');
  }

  const activeInn = match.inningsData.find((i) => i.inningsNumber === innings);
  if (!activeInn) {
    throw new ApiError(400, 'Active innings state unavailable', 'INVALID_INNINGS');
  }

  // Atomic locking rule: once any delivery in an over has been bowled, that over is locked
  const completedOvers = Math.floor(activeInn.legalBalls / 6);
  const currentOverStarted =
    activeInn.legalBalls % 6 > 0 || (activeInn.currentOverBalls?.length || 0) > 0;
  const lockedUpToOver = completedOvers + (currentOverStarted ? 1 : 0);

  if (over <= lockedUpToOver) {
    throw new ApiError(
      409,
      `Over ${over} has already started or completed and is locked`,
      'OVER_LOCKED'
    );
  }

  try {
    const prediction = await Prediction.create({
      userId,
      matchId,
      innings,
      over,
      bucket,
      points: 0,
      status: 'pending',
    });

    await ActivityLog.create({
      userId,
      action: 'PREDICTION_PLACED',
      matchId,
      metadata: { innings, over, bucket },
    });

    return prediction;
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(
        409,
        `You have already placed a prediction for innings ${innings}, over ${over}`,
        'DUPLICATE_PREDICTION'
      );
    }
    throw err;
  }
};

export const settleOverPredictions = async ({ matchId, innings, overNumber, overRuns }) => {
  const actualBucket = getBucketForRuns(overRuns);
  const pending = await Prediction.find({
    matchId,
    innings,
    over: overNumber,
    status: 'pending',
  });

  if (pending.length === 0) return { settledCount: 0, actualBucket };

  const winnerIds = [];
  const bulkOps = pending.map((pred) => {
    const won = pred.bucket === actualBucket;
    if (won) winnerIds.push(pred.userId);
    return {
      updateOne: {
        filter: { _id: pred._id, status: 'pending' },
        update: {
          $set: {
            status: won ? 'won' : 'lost',
            points: won ? POINTS_PER_WIN : 0,
          },
        },
      },
    };
  });

  await Prediction.bulkWrite(bulkOps);

  if (winnerIds.length > 0) {
    await Notification.insertMany(
      winnerIds.map((uid) => ({
        userId: uid,
        title: `Over ${overNumber} Prediction Won! (+${POINTS_PER_WIN} pts)`,
        message: `Your "${actualBucket}" prediction in ${matchId} (Innings ${innings}, Over ${overNumber}) hit! (${overRuns} runs scored)`,
      }))
    );
  }

  await publishMatchEvent(matchId, {
    type: 'prediction_settled',
    matchId,
    innings,
    over: overNumber,
    overRuns,
    actualBucket,
    winnersCount: winnerIds.length,
  });

  return { settledCount: pending.length, actualBucket };
};

export const getUserMatchPredictions = async (userId, matchId) =>
  Prediction.find({ userId, matchId }).sort({ innings: -1, over: -1 }).lean();

export const getMatchLeaderboard = async (matchId) => {
  const rows = await Prediction.aggregate([
    { $match: { matchId } },
    {
      $group: {
        _id: '$userId',
        totalPoints: { $sum: '$points' },
        totalPredictions: { $sum: 1 },
        wins: { $sum: { $cond: [{ $eq: ['$status', 'won'] }, 1, 0] } },
        settled: { $sum: { $cond: [{ $ne: ['$status', 'pending'] }, 1, 0] } },
      },
    },
    { $sort: { totalPoints: -1, wins: -1, totalPredictions: 1 } },
    { $limit: 25 },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: '$user' },
    {
      $project: {
        _id: 0,
        userId: { $toString: '$_id' },
        name: '$user.name',
        avatar: '$user.avatar',
        totalPoints: 1,
        totalPredictions: 1,
        wins: 1,
        accuracy: {
          $cond: [
            { $gt: ['$settled', 0] },
            { $round: [{ $multiply: [{ $divide: ['$wins', '$settled'] }, 100] }, 0] },
            0,
          ],
        },
      },
    },
  ]);

  return rows;
};
