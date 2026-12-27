import {
  controlMatchSimulation,
  createCustomMatch,
  getArchivedMatches,
  getMatchBallsSince,
  getMatchById,
  listMatches,
} from '../services/match.service.js';
import {
  getMatchLeaderboard,
  getUserMatchPredictions,
  placePrediction,
} from '../services/prediction.service.js';
import {
  deleteChatMessage,
  getMatchChat,
  postChatMessage,
  toggleChatReaction,
} from '../services/chat.service.js';
import { answerMatchQuestion } from '../services/ai.service.js';
import { ApiError } from '../utils/ApiError.js';

export const getMatches = async (_req, res, next) => {
  try {
    const matches = await listMatches();
    res.status(200).json({ matches });
  } catch (err) {
    next(err);
  }
};

export const getMatch = async (req, res, next) => {
  try {
    const match = await getMatchById(req.params.id);
    res.status(200).json({ match });
  } catch (err) {
    next(err);
  }
};

export const getBalls = async (req, res, next) => {
  try {
    const since = Number.parseInt(req.query.since, 10) || 0;
    const balls = await getMatchBallsSince(req.params.id, since);
    res.status(200).json({ balls });
  } catch (err) {
    next(err);
  }
};

export const getHistory = async (req, res, next) => {
  try {
    const history = await getArchivedMatches(req.params.id);
    res.status(200).json({ history });
  } catch (err) {
    next(err);
  }
};

export const createMatch = async (req, res, next) => {
  try {
    const match = await createCustomMatch(req.body, req.user);
    res.status(201).json({ match });
  } catch (err) {
    next(err);
  }
};

export const simulateMatch = async (req, res, next) => {
  try {
    const result = await controlMatchSimulation(
      req.params.id,
      {
        action: req.body?.action || 'step',
        intervalMs: req.body?.intervalMs,
        probabilities: req.body?.probabilities,
      },
      req.user
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const createPrediction = async (req, res, next) => {
  try {
    const prediction = await placePrediction({
      userId: req.user._id,
      matchId: req.params.id,
      innings: Number(req.body.innings),
      over: Number(req.body.over),
      bucket: req.body.bucket,
    });
    res.status(201).json({ prediction });
  } catch (err) {
    next(err);
  }
};

export const getMyPredictions = async (req, res, next) => {
  try {
    const predictions = await getUserMatchPredictions(req.user._id, req.params.id);
    res.status(200).json({ predictions });
  } catch (err) {
    next(err);
  }
};

export const getLeaderboard = async (req, res, next) => {
  try {
    const leaderboard = await getMatchLeaderboard(req.params.id);
    res.status(200).json({ leaderboard });
  } catch (err) {
    next(err);
  }
};

export const getChat = async (req, res, next) => {
  try {
    const limit = Number.parseInt(req.query.limit, 10) || 50;
    const messages = await getMatchChat(req.params.id, limit);
    res.status(200).json({ messages });
  } catch (err) {
    next(err);
  }
};

export const createChat = async (req, res, next) => {
  try {
    const message = await postChatMessage({
      matchId: req.params.id,
      user: req.user,
      text: req.body.text,
    });
    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
};

export const reactChat = async (req, res, next) => {
  try {
    const updated = await toggleChatReaction({
      matchId: req.params.id,
      messageId: req.params.messageId,
      userId: req.user._id,
      reaction: req.body.reaction,
    });
    res.status(200).json(updated);
  } catch (err) {
    next(err);
  }
};

export const removeChat = async (req, res, next) => {
  try {
    const result = await deleteChatMessage({
      matchId: req.params.id,
      messageId: req.params.messageId,
      actor: req.user,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const askMatch = async (req, res, next) => {
  try {
    const result = await answerMatchQuestion(req.params.id, req.body.question.trim());
    if (!result) {
      throw new ApiError(404, `Match "${req.params.id}" not found`, 'MATCH_NOT_FOUND');
    }
    res.status(200).json({ answer: result.answer, source: result.source });
  } catch (err) {
    next(err);
  }
};
