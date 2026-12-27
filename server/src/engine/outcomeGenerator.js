import { DEFAULT_PROBABILITIES, FORMAT_RULES } from './matchPresets.js';

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'caught', 'stumped', 'runout'];

const pickWeighted = (entries) => {
  const total = entries.reduce((sum, [, weight]) => sum + Math.max(0, weight), 0);
  if (total <= 0) return entries[0][0];

  let r = Math.random() * total;
  for (const [key, weight] of entries) {
    r -= Math.max(0, weight);
    if (r <= 0) return key;
  }
  return entries[entries.length - 1][0];
};

/**
 * Generates a realistic cricket delivery outcome using configurable probabilities
 * adjusted mildly for match format and phase (powerplay / middle / death).
 */
export const generateDeliveryOutcome = (matchState) => {
  const probs = {
    ...DEFAULT_PROBABILITIES,
    ...(matchState.simulationSettings?.probabilities || {}),
  };

  const activeInnings = matchState.inningsData.find(
    (inn) => inn.inningsNumber === matchState.currentInnings
  );
  const maxOvers = FORMAT_RULES[matchState.format]?.maxOvers || 20;
  const completedOvers = activeInnings ? Math.floor(activeInnings.legalBalls / 6) : 0;
  const isDeathPhase = matchState.format !== 'TEST' && completedOvers >= Math.floor(maxOvers * 0.75);

  const adjusted = { ...probs };
  if (matchState.format === 'TEST') {
    adjusted.dot += 0.14;
    adjusted.six = Math.max(0.01, adjusted.six * 0.3);
    adjusted.four = Math.max(0.05, adjusted.four * 0.8);
  } else if (isDeathPhase) {
    adjusted.four *= 1.25;
    adjusted.six *= 1.5;
    adjusted.wicket *= 1.3;
    adjusted.dot = Math.max(0.15, adjusted.dot * 0.8);
  }

  const outcomeType = pickWeighted(Object.entries(adjusted));

  switch (outcomeType) {
    case 'dot':
      return { batterRuns: 0, extraRuns: 0, extraType: 'none', isLegalDelivery: true, wicket: false, wicketType: 'none' };
    case 'single':
      return { batterRuns: 1, extraRuns: 0, extraType: 'none', isLegalDelivery: true, wicket: false, wicketType: 'none' };
    case 'double':
      return { batterRuns: 2, extraRuns: 0, extraType: 'none', isLegalDelivery: true, wicket: false, wicketType: 'none' };
    case 'triple':
      return { batterRuns: 3, extraRuns: 0, extraType: 'none', isLegalDelivery: true, wicket: false, wicketType: 'none' };
    case 'four':
      return { batterRuns: 4, extraRuns: 0, extraType: 'none', isLegalDelivery: true, wicket: false, wicketType: 'none' };
    case 'six':
      return { batterRuns: 6, extraRuns: 0, extraType: 'none', isLegalDelivery: true, wicket: false, wicketType: 'none' };
    case 'wicket': {
      const wicketType = WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)];
      return { batterRuns: 0, extraRuns: 0, extraType: 'none', isLegalDelivery: true, wicket: true, wicketType };
    }
    case 'wide': {
      const extraRuns = Math.random() < 0.12 ? 2 : 1;
      return { batterRuns: 0, extraRuns, extraType: 'wide', isLegalDelivery: false, wicket: false, wicketType: 'none' };
    }
    case 'noball': {
      const batterRuns = pickWeighted([
        [0, 0.45],
        [1, 0.3],
        [2, 0.1],
        [4, 0.1],
        [6, 0.05],
      ]);
      return { batterRuns, extraRuns: 1, extraType: 'noball', isLegalDelivery: false, wicket: false, wicketType: 'none' };
    }
    case 'bye': {
      const extraRuns = Math.random() < 0.15 ? 4 : 1;
      return { batterRuns: 0, extraRuns, extraType: 'bye', isLegalDelivery: true, wicket: false, wicketType: 'none' };
    }
    case 'legbye': {
      const extraRuns = Math.random() < 0.2 ? 2 : 1;
      return { batterRuns: 0, extraRuns, extraType: 'legbye', isLegalDelivery: true, wicket: false, wicketType: 'none' };
    }
    default:
      return { batterRuns: 0, extraRuns: 0, extraType: 'none', isLegalDelivery: true, wicket: false, wicketType: 'none' };
  }
};
