import mongoose from 'mongoose';

const playerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['batter', 'bowler', 'allrounder', 'keeper'],
      default: 'batter',
    },
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true, uppercase: true, maxlength: 5 },
    players: { type: [playerSchema], default: [] },
  },
  { _id: false }
);

const batterStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    isOut: { type: Boolean, default: false },
    dismissal: { type: String, default: 'not out' },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const bowlerStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    legalBalls: { type: Number, default: 0 },
    maidens: { type: Number, default: 0 },
    runsConceded: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    currentOverConceded: { type: Number, default: 0 },
  },
  { _id: false }
);

const fallOfWicketSchema = new mongoose.Schema(
  {
    wicketNumber: { type: Number, required: true },
    score: { type: Number, required: true },
    over: { type: String, required: true },
    batter: { type: String, required: true },
    dismissal: { type: String, required: true },
  },
  { _id: false }
);

const overSummarySchema = new mongoose.Schema(
  {
    overNumber: { type: Number, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    bowler: { type: String, default: '' },
  },
  { _id: false }
);

const inningsStateSchema = new mongoose.Schema(
  {
    inningsNumber: { type: Number, required: true },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    extras: {
      wides: { type: Number, default: 0 },
      noballs: { type: Number, default: 0 },
      byes: { type: Number, default: 0 },
      legbyes: { type: Number, default: 0 },
    },
    striker: { type: String, default: '' },
    nonStriker: { type: String, default: '' },
    bowler: { type: String, default: '' },
    lastBowler: { type: String, default: '' },
    nextBatterIndex: { type: Number, default: 2 },
    bowlerIndex: { type: Number, default: 0 },
    partnershipRuns: { type: Number, default: 0 },
    partnershipBalls: { type: Number, default: 0 },
    currentOverBalls: { type: [String], default: [] },
    batters: { type: [batterStatSchema], default: [] },
    bowlers: { type: [bowlerStatSchema], default: [] },
    fallOfWickets: { type: [fallOfWicketSchema], default: [] },
    overHistory: { type: [overSummarySchema], default: [] },
    isCompleted: { type: Boolean, default: false },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    teamA: { type: teamSchema, required: true },
    teamB: { type: teamSchema, required: true },
    venue: { type: String, required: true, trim: true },
    format: {
      type: String,
      enum: ['T20', 'ODI', 'TEST'],
      default: 'T20',
    },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'completed'],
      default: 'live',
      index: true,
    },
    currentInnings: { type: Number, default: 1, min: 1, max: 4 },
    currentOver: { type: String, default: '0.0' },
    totalRuns: { type: Number, default: 0, min: 0 },
    totalWickets: { type: Number, default: 0, min: 0, max: 10 },
    target: { type: Number, default: null },
    matchResult: { type: String, default: '' },
    isDemo: { type: Boolean, default: false, index: true },
    lastSeq: { type: Number, default: 0, min: 0 },
    cycleNumber: { type: Number, default: 1, min: 1 },
    inningsData: { type: [inningsStateSchema], default: [] },
    simulationSettings: {
      isRunning: { type: Boolean, default: true },
      intervalMs: { type: Number, default: 2500, min: 500, max: 30000 },
      probabilities: {
        dot: { type: Number, default: 0.32 },
        single: { type: Number, default: 0.31 },
        double: { type: Number, default: 0.08 },
        triple: { type: Number, default: 0.01 },
        four: { type: Number, default: 0.11 },
        six: { type: Number, default: 0.05 },
        wicket: { type: Number, default: 0.045 },
        wide: { type: Number, default: 0.035 },
        noball: { type: Number, default: 0.015 },
        bye: { type: Number, default: 0.01 },
        legbye: { type: Number, default: 0.015 },
      },
    },
  },
  {
    timestamps: true,
  }
);

export const Match = mongoose.model('Match', matchSchema);
