import { Router } from 'express';
import {
  askMatch,
  createChat,
  createMatch,
  createPrediction,
  getBalls,
  getChat,
  getHistory,
  getLeaderboard,
  getMatch,
  getMatches,
  getMyPredictions,
  reactChat,
  removeChat,
  simulateMatch,
} from '../controllers/match.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { isNonEmptyString, validate } from '../middleware/validate.js';

const router = Router();

const validateCreateMatch = validate((req) => {
  const errors = [];
  if (!isNonEmptyString(req.body?.matchId)) errors.push('matchId is required');
  if (!isNonEmptyString(req.body?.teamA?.name)) errors.push('teamA.name is required');
  if (!isNonEmptyString(req.body?.teamB?.name)) errors.push('teamB.name is required');
  if (!isNonEmptyString(req.body?.venue)) errors.push('venue is required');
  if (!['T20', 'ODI', 'TEST'].includes(req.body?.format)) {
    errors.push('format must be T20, ODI, or TEST');
  }
  return errors;
});

const validatePrediction = validate((req) => {
  const errors = [];
  const innings = Number(req.body?.innings);
  const over = Number(req.body?.over);
  if (!Number.isInteger(innings) || innings < 1 || innings > 4) {
    errors.push('innings must be an integer between 1 and 4');
  }
  if (!Number.isInteger(over) || over < 1) {
    errors.push('over must be a positive integer');
  }
  if (!['0-5', '6-10', '11+'].includes(req.body?.bucket)) {
    errors.push('bucket must be one of: 0-5, 6-10, 11+');
  }
  return errors;
});

const validateChat = validate((req) => {
  if (!isNonEmptyString(req.body?.text) || req.body.text.trim().length > 400) {
    return ['Chat message text must be between 1 and 400 characters'];
  }
  return [];
});

const validateAsk = validate((req) => {
  if (!isNonEmptyString(req.body?.question) || req.body.question.trim().length > 300) {
    return ['question must be between 1 and 300 characters'];
  }
  return [];
});

router.get('/', getMatches);
router.post('/', authenticate, requireRole('admin'), validateCreateMatch, createMatch);

router.get('/:id', getMatch);
router.get('/:id/balls', getBalls);
router.get('/:id/history', getHistory);
router.get('/:id/leaderboard', getLeaderboard);

router.post('/:id/predictions', authenticate, validatePrediction, createPrediction);
router.get('/:id/predictions/me', authenticate, getMyPredictions);

router.get('/:id/chat', getChat);
router.post('/:id/chat', authenticate, validateChat, createChat);
router.post('/:id/chat/:messageId/react', authenticate, reactChat);
router.delete('/:id/chat/:messageId', authenticate, removeChat);

router.post('/:id/ask', validateAsk, askMatch);
router.post('/:id/simulate', authenticate, requireRole('admin'), simulateMatch);

export default router;
