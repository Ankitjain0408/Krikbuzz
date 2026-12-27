import { ChatMessage } from '../models/ChatMessage.js';
import { Match } from '../models/Match.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { publishMatchEvent } from '../config/redis.js';
import { ApiError } from '../utils/ApiError.js';

const formatChatMessage = (doc, userDoc) => ({
  id: doc._id.toString(),
  matchId: doc.matchId,
  text: doc.text,
  status: doc.status,
  createdAt: doc.createdAt,
  reactions: {
    fire: (doc.reactions?.fire || []).map((id) => id.toString()),
    clap: (doc.reactions?.clap || []).map((id) => id.toString()),
    six: (doc.reactions?.six || []).map((id) => id.toString()),
  },
  user: {
    id: userDoc._id.toString(),
    name: userDoc.name,
    avatar: userDoc.avatar || '',
    role: userDoc.role,
  },
});

export const getMatchChat = async (matchId, limit = 50) => {
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const messages = await ChatMessage.find({ matchId, status: 'active' })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .populate('userId', 'name avatar role')
    .lean();

  return messages.reverse().map((m) => ({
    id: m._id.toString(),
    matchId: m.matchId,
    text: m.text,
    status: m.status,
    createdAt: m.createdAt,
    reactions: {
      fire: (m.reactions?.fire || []).map((id) => id.toString()),
      clap: (m.reactions?.clap || []).map((id) => id.toString()),
      six: (m.reactions?.six || []).map((id) => id.toString()),
    },
    user: m.userId
      ? {
          id: m.userId._id.toString(),
          name: m.userId.name,
          avatar: m.userId.avatar || '',
          role: m.userId.role,
        }
      : { id: 'deleted', name: 'Fan', avatar: '', role: 'fan' },
  }));
};

export const postChatMessage = async ({ matchId, user, text }) => {
  const matchExists = await Match.exists({ matchId });
  if (!matchExists) {
    throw new ApiError(404, `Match "${matchId}" not found`, 'MATCH_NOT_FOUND');
  }

  const msg = await ChatMessage.create({
    userId: user._id,
    matchId,
    text: text.trim(),
    status: 'active',
  });

  const formatted = formatChatMessage(msg, user);

  await publishMatchEvent(matchId, {
    type: 'chat',
    matchId,
    message: formatted,
  });

  await ActivityLog.create({
    userId: user._id,
    action: 'CHAT_POSTED',
    matchId,
    metadata: { messageId: formatted.id },
  });

  return formatted;
};

export const toggleChatReaction = async ({ matchId, messageId, userId, reaction }) => {
  if (!['fire', 'clap', 'six'].includes(reaction)) {
    throw new ApiError(400, 'Reaction must be fire, clap, or six', 'INVALID_REACTION');
  }

  const msg = await ChatMessage.findOne({ _id: messageId, matchId, status: 'active' });
  if (!msg) {
    throw new ApiError(404, 'Chat message not found', 'NOT_FOUND');
  }

  const currentList = msg.reactions[reaction] || [];
  const uidStr = userId.toString();
  const exists = currentList.some((id) => id.toString() === uidStr);

  if (exists) {
    msg.reactions[reaction] = currentList.filter((id) => id.toString() !== uidStr);
  } else {
    msg.reactions[reaction] = [...currentList, userId];
  }

  await msg.save();

  const reactionPayload = {
    fire: msg.reactions.fire.map((id) => id.toString()),
    clap: msg.reactions.clap.map((id) => id.toString()),
    six: msg.reactions.six.map((id) => id.toString()),
  };

  await publishMatchEvent(matchId, {
    type: 'chat_reaction',
    matchId,
    messageId: msg._id.toString(),
    reactions: reactionPayload,
  });

  return { messageId: msg._id.toString(), reactions: reactionPayload };
};

export const deleteChatMessage = async ({ matchId, messageId, actor }) => {
  const msg = await ChatMessage.findOne({ _id: messageId, matchId });
  if (!msg) {
    throw new ApiError(404, 'Chat message not found', 'NOT_FOUND');
  }

  if (actor.role !== 'admin' && msg.userId.toString() !== actor._id.toString()) {
    throw new ApiError(403, 'You cannot delete this message', 'FORBIDDEN');
  }

  msg.status = 'deleted';
  await msg.save();

  await publishMatchEvent(matchId, {
    type: 'chat_deleted',
    matchId,
    messageId: msg._id.toString(),
  });

  return { deleted: true, messageId: msg._id.toString() };
};
