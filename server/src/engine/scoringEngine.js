import { createInitialInnings, FORMAT_RULES, getBowlingUnit } from './matchPresets.js';

export const formatOversFromBalls = (legalBalls) =>
  `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

export const calculateRunRate = (runs, legalBalls) => {
  if (legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
};

const formatDismissal = (wicketType, bowler, team) => {
  const fielder = team.players.find((p) => p.name !== bowler)?.name || 'sub';
  switch (wicketType) {
    case 'bowled':
      return `b ${bowler}`;
    case 'lbw':
      return `lbw b ${bowler}`;
    case 'stumped':
      return `st ${fielder} b ${bowler}`;
    case 'runout':
      return `run out (${fielder})`;
    case 'caught':
    default:
      return `c ${fielder} b ${bowler}`;
  }
};

const buildDeterministicCommentary = ({
  bowler,
  striker,
  batterRuns,
  extraRuns,
  extraType,
  wicket,
  wicketType,
  overNumber,
  ballNumber,
}) => {
  const prefix = `${overNumber - 1}.${ballNumber} ${bowler} to ${striker}:`;

  if (wicket) {
    const descriptions = {
      bowled: 'OUT! Cleaned up! The off-stump goes cartwheeling!',
      caught: 'OUT! Edged and taken cleanly! Big breakthrough!',
      lbw: 'OUT! Trapped plumb in front of middle stump!',
      stumped: 'OUT! Quick glovework behind the stumps catches the batter short!',
      runout: 'OUT! Direct hit at the stumps! Tight single turns fatal!',
    };
    return `${prefix} ${descriptions[wicketType] || 'OUT! Wicket falls!'}`;
  }

  if (extraType === 'wide') {
    return `${prefix} Wide ball down the leg side, ${extraRuns} extra${extraRuns > 1 ? 's' : ''}.`;
  }
  if (extraType === 'noball') {
    if (batterRuns >= 4) {
      return `${prefix} NO BALL and smashed for ${batterRuns}! Free hit coming up!`;
    }
    return `${prefix} No ball for overstepping! ${batterRuns > 0 ? `${batterRuns} off the bat plus extra.` : 'Free hit next.'}`;
  }
  if (extraType === 'bye') {
    return `${prefix} Beats the bat and keeper, ${extraRuns} bye${extraRuns > 1 ? 's' : ''} taken.`;
  }
  if (extraType === 'legbye') {
    return `${prefix} Off the pads into the gap for ${extraRuns} leg-bye${extraRuns > 1 ? 's' : ''}.`;
  }

  switch (batterRuns) {
    case 0:
      return `${prefix} Dot ball, defended solidly back down the pitch.`;
    case 1:
      return `${prefix} Pushed into the gap for a brisk single.`;
    case 2:
      return `${prefix} Well placed in the deep, comfortable two runs.`;
    case 3:
      return `${prefix} Timed into the outfield, they sprint back for three!`;
    case 4:
      return `${prefix} FOUR! Cracked through the covers to the boundary rope!`;
    case 6:
      return `${prefix} SIX! Clean strike launched high over long-on!`;
    default:
      return `${prefix} ${batterRuns} run(s).`;
  }
};

const pickNextBowler = (innings, bowlingTeam) => {
  const unit = getBowlingUnit(bowlingTeam);
  const candidates = unit.filter((name) => name !== innings.bowler);
  const pool = candidates.length > 0 ? candidates : unit;
  const nextIndex = (innings.bowlerIndex + 1) % pool.length;
  innings.bowlerIndex = nextIndex;
  return pool[nextIndex];
};

const formatBallToken = (outcome) => {
  if (outcome.wicket) return 'W';
  if (outcome.extraType === 'wide') return outcome.extraRuns > 1 ? `${outcome.extraRuns}Wd` : 'Wd';
  if (outcome.extraType === 'noball') return outcome.batterRuns > 0 ? `${outcome.batterRuns}Nb` : 'Nb';
  if (outcome.extraType === 'bye') return `${outcome.extraRuns}B`;
  if (outcome.extraType === 'legbye') return `${outcome.extraRuns}Lb`;
  return String(outcome.batterRuns);
};

/**
 * Pure cricket scoring transition function.
 * Applies one delivery outcome to a cloned match state and returns updated state + ball record + domain events.
 */
export const applyDelivery = (rawMatchState, outcome) => {
  const state = structuredClone(rawMatchState);

  if (state.status === 'completed') {
    throw new Error('Cannot apply delivery to a completed match');
  }

  const innings = state.inningsData.find(
    (inn) => inn.inningsNumber === state.currentInnings
  );
  if (!innings) {
    throw new Error(`Active innings ${state.currentInnings} not found`);
  }

  const battingTeam = innings.battingTeam === state.teamA.name ? state.teamA : state.teamB;
  const bowlingTeam = innings.bowlingTeam === state.teamA.name ? state.teamA : state.teamB;
  const rules = FORMAT_RULES[state.format] || FORMAT_RULES.T20;

  const strikerName = innings.striker;
  const nonStrikerName = innings.nonStriker;
  const bowlerName = innings.bowler;

  const completedOversBefore = Math.floor(innings.legalBalls / 6);
  const overNumber = completedOversBefore + 1;
  const ballNumber = (innings.legalBalls % 6) + 1;

  const totalRunsOnBall = outcome.batterRuns + outcome.extraRuns;

  // Locate or initialize batter & bowler stat rows
  let strikerStat = innings.batters.find((b) => b.name === strikerName && !b.isOut);
  if (!strikerStat) {
    strikerStat = {
      name: strikerName,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissal: 'not out',
      order: innings.batters.length + 1,
    };
    innings.batters.push(strikerStat);
  }

  let bowlerStat = innings.bowlers.find((b) => b.name === bowlerName);
  if (!bowlerStat) {
    bowlerStat = {
      name: bowlerName,
      legalBalls: 0,
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      currentOverConceded: 0,
    };
    innings.bowlers.push(bowlerStat);
  }

  // Update team totals & extras separately from batter runs
  innings.runs += totalRunsOnBall;
  innings.partnershipRuns += totalRunsOnBall;

  if (outcome.extraType === 'wide') innings.extras.wides += outcome.extraRuns;
  if (outcome.extraType === 'noball') innings.extras.noballs += outcome.extraRuns;
  if (outcome.extraType === 'bye') innings.extras.byes += outcome.extraRuns;
  if (outcome.extraType === 'legbye') innings.extras.legbyes += outcome.extraRuns;

  // Batter stats: wides do NOT count as balls faced; legal balls & no-balls DO count
  if (outcome.extraType !== 'wide') {
    strikerStat.balls += 1;
    strikerStat.runs += outcome.batterRuns;
    if (outcome.batterRuns === 4) strikerStat.fours += 1;
    if (outcome.batterRuns === 6) strikerStat.sixes += 1;
  }

  // Bowler stats: byes & leg-byes are NOT charged against the bowler
  const runsChargedToBowler =
    outcome.batterRuns +
    (outcome.extraType === 'wide' || outcome.extraType === 'noball' ? outcome.extraRuns : 0);

  bowlerStat.runsConceded += runsChargedToBowler;
  bowlerStat.currentOverConceded += runsChargedToBowler;

  // Legal ball progression
  if (outcome.isLegalDelivery) {
    innings.legalBalls += 1;
    innings.partnershipBalls += 1;
    bowlerStat.legalBalls += 1;
  }

  innings.currentOverBalls.push(formatBallToken(outcome));

  let dismissedBatter = '';
  if (outcome.wicket) {
    innings.wickets += 1;
    dismissedBatter = strikerName;
    if (outcome.wicketType !== 'runout') {
      bowlerStat.wickets += 1;
    }
    const dismissalText = formatDismissal(outcome.wicketType, bowlerName, bowlingTeam);
    strikerStat.isOut = true;
    strikerStat.dismissal = dismissalText;

    innings.fallOfWickets.push({
      wicketNumber: innings.wickets,
      score: innings.runs,
      over: formatOversFromBalls(innings.legalBalls),
      batter: strikerName,
      dismissal: dismissalText,
    });

    innings.partnershipRuns = 0;
    innings.partnershipBalls = 0;

    if (innings.wickets < 10) {
      const nextPlayer =
        battingTeam.players[innings.nextBatterIndex]?.name ||
        `${battingTeam.shortName} Batter ${innings.nextBatterIndex + 1}`;
      innings.nextBatterIndex += 1;
      innings.striker = nextPlayer;
      innings.batters.push({
        name: nextPlayer,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        dismissal: 'not out',
        order: innings.batters.length + 1,
      });
    }
  } else {
    // Rotate strike on odd physical runs completed by batters
    const physicalRuns =
      outcome.batterRuns +
      (outcome.extraType === 'bye' || outcome.extraType === 'legbye'
        ? outcome.extraRuns
        : outcome.extraType === 'wide'
          ? Math.max(0, outcome.extraRuns - 1)
          : 0);

    if (physicalRuns % 2 === 1) {
      const prevStriker = innings.striker;
      innings.striker = innings.nonStriker;
      innings.nonStriker = prevStriker;
    }
  }

  const commentary = buildDeterministicCommentary({
    bowler: bowlerName,
    striker: strikerName,
    batterRuns: outcome.batterRuns,
    extraRuns: outcome.extraRuns,
    extraType: outcome.extraType,
    wicket: outcome.wicket,
    wicketType: outcome.wicketType,
    overNumber,
    ballNumber,
  });

  state.lastSeq = (state.lastSeq || 0) + 1;

  const ballRecord = {
    matchId: state.matchId,
    cycleNumber: state.cycleNumber || 1,
    innings: state.currentInnings,
    seq: state.lastSeq,
    overNumber,
    ballNumber,
    striker: strikerName,
    nonStriker: nonStrikerName,
    bowler: bowlerName,
    batterRuns: outcome.batterRuns,
    extraRuns: outcome.extraRuns,
    extraType: outcome.extraType,
    totalRuns: totalRunsOnBall,
    isLegalDelivery: outcome.isLegalDelivery,
    wicket: outcome.wicket,
    wicketType: outcome.wicketType,
    dismissedBatter,
    commentary,
    aiCommentary: '',
  };

  const events = {
    overCompleted: false,
    completedOverNumber: null,
    completedInningsNumber: state.currentInnings,
    inningsCompleted: false,
    matchCompleted: false,
  };

  // End-of-over check (every 6 legal deliveries)
  const isEndOfOver = outcome.isLegalDelivery && innings.legalBalls > 0 && innings.legalBalls % 6 === 0;
  if (isEndOfOver) {
    if (bowlerStat.currentOverConceded === 0) {
      bowlerStat.maidens += 1;
    }
    bowlerStat.currentOverConceded = 0;

    // Summarize completed over from currentOverBalls tokens or compute directly
    const overWickets = innings.fallOfWickets.filter((fow) => {
      const [o, b] = fow.over.split('.').map(Number);
      if (overNumber === 1 && o === 0 && b === 0) return true;
      return (o === overNumber - 1 && b > 0) || (o === overNumber && b === 0);
    }).length;

    const overRuns = innings.runs - innings.overHistory.reduce((s, o) => s + o.runs, 0);
    innings.overHistory.push({
      overNumber,
      runs: overRuns,
      wickets: overWickets,
      bowler: bowlerName,
    });

    events.overCompleted = true;
    events.completedOverNumber = overNumber;

    innings.currentOverBalls = [];
    innings.lastBowler = bowlerName;

    // End-of-over strike swap
    const prevStriker = innings.striker;
    innings.striker = innings.nonStriker;
    innings.nonStriker = prevStriker;

    // Change bowler
    innings.bowler = pickNextBowler(innings, bowlingTeam);
  }

  // Check innings / match completion
  const targetReached =
    state.currentInnings === rules.maxInnings &&
    state.target !== null &&
    innings.runs >= state.target;

  const allOut = innings.wickets >= 10;
  const oversFinished = innings.legalBalls >= rules.maxOvers * 6;

  if (targetReached || allOut || oversFinished) {
    innings.isCompleted = true;
    events.inningsCompleted = true;

    // Record partial final over in overHistory if match/innings ended mid-over
    if (!isEndOfOver && innings.currentOverBalls.length > 0) {
      const overRuns = innings.runs - innings.overHistory.reduce((s, o) => s + o.runs, 0);
      innings.overHistory.push({
        overNumber,
        runs: overRuns,
        wickets: outcome.wicket ? 1 : 0,
        bowler: bowlerName,
      });
    }

    if (state.format === 'TEST') {
      handleTestInningsTransition(state, innings, allOut, oversFinished);
    } else {
      handleLimitedOversTransition(state, innings);
    }

    if (state.status === 'completed') {
      events.matchCompleted = true;
    }
  } else {
    state.totalRuns = innings.runs;
    state.totalWickets = innings.wickets;
    state.currentOver = formatOversFromBalls(innings.legalBalls);
    state.status = 'live';
  }

  return { state, ballRecord, events };
};

const handleLimitedOversTransition = (state, finishedInnings) => {
  if (state.currentInnings === 1) {
    state.target = finishedInnings.runs + 1;
    state.currentInnings = 2;
    const nextBat = finishedInnings.battingTeam === state.teamA.name ? state.teamB : state.teamA;
    const nextBowl = nextBat.name === state.teamA.name ? state.teamB : state.teamA;
    state.inningsData.push(createInitialInnings(2, nextBat, nextBowl));
    state.totalRuns = 0;
    state.totalWickets = 0;
    state.currentOver = '0.0';
    state.status = 'live';
    return;
  }

  // Innings 2 finished
  state.totalRuns = finishedInnings.runs;
  state.totalWickets = finishedInnings.wickets;
  state.currentOver = formatOversFromBalls(finishedInnings.legalBalls);
  state.status = 'completed';

  const firstInnings = state.inningsData[0];
  if (finishedInnings.runs >= state.target) {
    const margin = 10 - finishedInnings.wickets;
    state.matchResult = `${finishedInnings.battingTeam} won by ${margin} wicket${margin === 1 ? '' : 's'}`;
  } else if (finishedInnings.runs === firstInnings.runs) {
    state.matchResult = 'Match Tied';
  } else {
    const margin = firstInnings.runs - finishedInnings.runs;
    state.matchResult = `${firstInnings.battingTeam} won by ${margin} run${margin === 1 ? '' : 's'}`;
  }
};

const handleTestInningsTransition = (state, finishedInnings, allOut, oversFinished) => {
  state.totalRuns = finishedInnings.runs;
  state.totalWickets = finishedInnings.wickets;
  state.currentOver = formatOversFromBalls(finishedInnings.legalBalls);

  const nextInningsNumber = state.currentInnings + 1;

  if (state.currentInnings === 1 || state.currentInnings === 2) {
    state.currentInnings = nextInningsNumber;
    const nextBat = finishedInnings.battingTeam === state.teamA.name ? state.teamB : state.teamA;
    const nextBowl = nextBat.name === state.teamA.name ? state.teamB : state.teamA;
    state.inningsData.push(createInitialInnings(nextInningsNumber, nextBat, nextBowl));
    state.totalRuns = 0;
    state.totalWickets = 0;
    state.currentOver = '0.0';
    return;
  }

  if (state.currentInnings === 3) {
    const inn1 = state.inningsData[0].runs;
    const inn2 = state.inningsData[1].runs;
    const inn3 = finishedInnings.runs;
    const teamATotal = inn1 + inn3;

    if (teamATotal < inn2) {
      state.status = 'completed';
      state.matchResult = `${state.inningsData[1].battingTeam} won by an innings and ${inn2 - teamATotal} runs`;
      return;
    }

    state.target = teamATotal - inn2 + 1;
    state.currentInnings = 4;
    const nextBat = finishedInnings.battingTeam === state.teamA.name ? state.teamB : state.teamA;
    const nextBowl = nextBat.name === state.teamA.name ? state.teamB : state.teamA;
    state.inningsData.push(createInitialInnings(4, nextBat, nextBowl));
    state.totalRuns = 0;
    state.totalWickets = 0;
    state.currentOver = '0.0';
    return;
  }

  // Innings 4 finished
  state.status = 'completed';
  if (finishedInnings.runs >= state.target) {
    const margin = 10 - finishedInnings.wickets;
    state.matchResult = `${finishedInnings.battingTeam} won by ${margin} wicket${margin === 1 ? '' : 's'}`;
  } else if (!allOut && oversFinished) {
    state.matchResult = 'Test Match Drawn';
  } else if (finishedInnings.runs === state.target - 1) {
    state.matchResult = 'Test Match Tied';
  } else {
    const margin = state.target - 1 - finishedInnings.runs;
    state.matchResult = `${state.inningsData[0].battingTeam} won by ${margin} run${margin === 1 ? '' : 's'}`;
  }
};
