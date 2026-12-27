import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, trim: true },
    cycleNumber: { type: Number, default: 1, min: 1 },
    innings: { type: Number, required: true, min: 1, max: 4 },
    seq: { type: Number, required: true, min: 1 },
    overNumber: { type: Number, required: true, min: 1 },
    ballNumber: { type: Number, required: true, min: 1 },
    striker: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    batterRuns: { type: Number, required: true, min: 0 },
    extraRuns: { type: Number, required: true, min: 0 },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'noball', 'bye', 'legbye'],
      default: 'none',
    },
    totalRuns: { type: Number, required: true, min: 0 },
    isLegalDelivery: { type: Boolean, required: true },
    wicket: { type: Boolean, default: false },
    wicketType: {
      type: String,
      enum: ['none', 'bowled', 'caught', 'lbw', 'runout', 'stumped'],
      default: 'none',
    },
    dismissedBatter: { type: String, default: '' },
    commentary: { type: String, required: true },
    aiCommentary: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Guarantees strictly monotonic unique sequence numbers per match and fast delta sync
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycleNumber: 1, innings: 1, overNumber: 1 });

export const Ball = mongoose.model('Ball', ballSchema);
