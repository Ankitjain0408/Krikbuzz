export const DEFAULT_PROBABILITIES = {
  dot: 0.32,
  single: 0.31,
  double: 0.08,
  triple: 0.01,
  four: 0.11,
  six: 0.05,
  wicket: 0.045,
  wide: 0.035,
  noball: 0.015,
  bye: 0.01,
  legbye: 0.015,
};

export const DEMO_TEAM_INDIA = {
  name: 'India',
  shortName: 'IND',
  players: [
    { name: 'Rohit Sharma', role: 'batter' },
    { name: 'Yashasvi Jaiswal', role: 'batter' },
    { name: 'Virat Kohli', role: 'batter' },
    { name: 'Suryakumar Yadav', role: 'batter' },
    { name: 'Rishabh Pant', role: 'keeper' },
    { name: 'Hardik Pandya', role: 'allrounder' },
    { name: 'Ravindra Jadeja', role: 'allrounder' },
    { name: 'Axar Patel', role: 'allrounder' },
    { name: 'Kuldeep Yadav', role: 'bowler' },
    { name: 'Jasprit Bumrah', role: 'bowler' },
    { name: 'Arshdeep Singh', role: 'bowler' },
  ],
};

export const DEMO_TEAM_AUSTRALIA = {
  name: 'Australia',
  shortName: 'AUS',
  players: [
    { name: 'Travis Head', role: 'batter' },
    { name: 'Mitchell Marsh', role: 'allrounder' },
    { name: 'Steve Smith', role: 'batter' },
    { name: 'Glenn Maxwell', role: 'allrounder' },
    { name: 'Marcus Stoinis', role: 'allrounder' },
    { name: 'Josh Inglis', role: 'keeper' },
    { name: 'Tim David', role: 'batter' },
    { name: 'Pat Cummins', role: 'bowler' },
    { name: 'Mitchell Starc', role: 'bowler' },
    { name: 'Adam Zampa', role: 'bowler' },
    { name: 'Josh Hazlewood', role: 'bowler' },
  ],
};

export const FORMAT_RULES = {
  T20: { maxOvers: 20, maxInnings: 2 },
  ODI: { maxOvers: 50, maxInnings: 2 },
  TEST: { maxOvers: 90, maxInnings: 4 },
};

/**
 * Selects the bowling attack from a team (bowlers and allrounders first, fallback to last 5).
 */
export const getBowlingUnit = (team) => {
  const specialists = team.players.filter((p) => p.role === 'bowler' || p.role === 'allrounder');
  if (specialists.length >= 4) {
    return specialists.map((p) => p.name);
  }
  return team.players.slice(-5).map((p) => p.name);
};

/**
 * Builds a fresh innings state subdocument.
 */
export const createInitialInnings = (inningsNumber, battingTeam, bowlingTeam) => {
  const opener1 = battingTeam.players[0]?.name || `${battingTeam.shortName} Batter 1`;
  const opener2 = battingTeam.players[1]?.name || `${battingTeam.shortName} Batter 2`;
  const bowlers = getBowlingUnit(bowlingTeam);
  const openingBowler = bowlers[0] || `${bowlingTeam.shortName} Bowler 1`;

  return {
    inningsNumber,
    battingTeam: battingTeam.name,
    bowlingTeam: bowlingTeam.name,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noballs: 0, byes: 0, legbyes: 0 },
    striker: opener1,
    nonStriker: opener2,
    bowler: openingBowler,
    lastBowler: '',
    nextBatterIndex: 2,
    bowlerIndex: 0,
    partnershipRuns: 0,
    partnershipBalls: 0,
    currentOverBalls: [],
    batters: [
      { name: opener1, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissal: 'not out', order: 1 },
      { name: opener2, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissal: 'not out', order: 2 },
    ],
    bowlers: [
      { name: openingBowler, legalBalls: 0, maidens: 0, runsConceded: 0, wickets: 0, currentOverConceded: 0 },
    ],
    fallOfWickets: [],
    overHistory: [],
    isCompleted: false,
  };
};

export const buildDemoMatchSeed = () => ({
  matchId: 'demo',
  teamA: DEMO_TEAM_INDIA,
  teamB: DEMO_TEAM_AUSTRALIA,
  venue: 'Melbourne Cricket Ground (MCG)',
  format: 'T20',
  status: 'live',
  currentInnings: 1,
  currentOver: '0.0',
  totalRuns: 0,
  totalWickets: 0,
  target: null,
  matchResult: '',
  isDemo: true,
  lastSeq: 0,
  cycleNumber: 1,
  inningsData: [createInitialInnings(1, DEMO_TEAM_INDIA, DEMO_TEAM_AUSTRALIA)],
  simulationSettings: {
    isRunning: true,
    intervalMs: 2500,
    probabilities: { ...DEFAULT_PROBABILITIES },
  },
});
