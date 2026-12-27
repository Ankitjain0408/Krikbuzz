import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    res.status(200).json({ notifications });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/read-all', authenticate, async (req, res, next) => {
  try {
    await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/users', authenticate, requireRole('admin'), async (_req, res, next) => {
  try {
    const users = await User.find({}).sort({ createdAt: -1 }).limit(100).lean();
    res.status(200).json({
      users: users.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        role: u.role,
        isBanned: u.isBanned,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/users/:userId/ban', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const { isBanned } = req.body;
    const target = await User.findById(req.params.userId);
    if (!target) {
      throw new ApiError(404, 'User not found', 'NOT_FOUND');
    }
    if (target.role === 'admin') {
      throw new ApiError(400, 'Cannot ban an administrator', 'FORBIDDEN');
    }
    target.isBanned = Boolean(isBanned);
    await target.save();

    await ActivityLog.create({
      userId: req.user._id,
      action: target.isBanned ? 'USER_BANNED' : 'USER_UNBANNED',
      metadata: { targetUserId: target._id.toString() },
    });

    res.status(200).json({ user: target.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

export default router;
