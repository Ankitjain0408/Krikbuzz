import mongoose from 'mongoose';

const archivedMatchSchema = new mongoose.Schema(
  {
    originalMatchId: { type: String, required: true, index: true },
    cycleNumber: { type: Number, required: true },
    teamAName: { type: String, required: true },
    teamBName: { type: String, required: true },
    venue: { type: String, required: true },
    format: { type: String, required: true },
    target: { type: Number, default: null },
    matchResult: { type: String, required: true },
    inningsSummary: [
      {
        inningsNumber: Number,
        battingTeam: String,
        runs: Number,
        wickets: Number,
        overs: String,
      },
    ],
    topScorer: { type: String, default: '' },
    topBowler: { type: String, default: '' },
    completedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

archivedMatchSchema.index({ originalMatchId: 1, cycleNumber: -1 });

export const ArchivedMatch = mongoose.model('ArchivedMatch', archivedMatchSchema);
