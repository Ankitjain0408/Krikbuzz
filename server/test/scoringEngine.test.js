import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildDemoMatchSeed } from '../src/engine/matchPresets.js';
import { applyDelivery, calculateRunRate, formatOversFromBalls } from '../src/engine/scoringEngine.js';
import { getBucketForRuns } from '../src/services/prediction.service.js';

describe('Cricket Scoring Engine', () => {
  it('rotates strike on odd batter runs and does not on even runs', () => {
    const initial = buildDemoMatchSeed();
    const opener1 = initial.inningsData[0].striker;
    const opener2 = initial.inningsData[0].nonStriker;

    // Single -> strike swaps
    const afterSingle = applyDelivery(initial, {
      batterRuns: 1,
      extraRuns: 0,
      extraType: 'none',
      isLegalDelivery: true,
      wicket: false,
      wicketType: 'none',
    });

    assert.equal(afterSingle.state.inningsData[0].striker, opener2);
    assert.equal(afterSingle.state.inningsData[0].nonStriker, opener1);
    assert.equal(afterSingle.state.totalRuns, 1);
    assert.equal(afterSingle.state.currentOver, '0.1');
    assert.equal(afterSingle.ballRecord.seq, 1);

    // Four -> strike stays with opener2
    const afterFour = applyDelivery(afterSingle.state, {
      batterRuns: 4,
      extraRuns: 0,
      extraType: 'none',
      isLegalDelivery: true,
      wicket: false,
      wicketType: 'none',
    });

    assert.equal(afterFour.state.inningsData[0].striker, opener2);
    assert.equal(afterFour.state.totalRuns, 5);
    assert.equal(afterFour.state.currentOver, '0.2');
  });

  it('does not count wides or no-balls as legal deliveries and separates extras', () => {
    const initial = buildDemoMatchSeed();

    const afterWide = applyDelivery(initial, {
      batterRuns: 0,
      extraRuns: 1,
      extraType: 'wide',
      isLegalDelivery: false,
      wicket: false,
      wicketType: 'none',
    });

    assert.equal(afterWide.state.totalRuns, 1);
    assert.equal(afterWide.state.currentOver, '0.0');
    assert.equal(afterWide.state.inningsData[0].extras.wides, 1);
    assert.equal(afterWide.state.inningsData[0].batters[0].balls, 0);

    const afterNoBallFour = applyDelivery(afterWide.state, {
      batterRuns: 4,
      extraRuns: 1,
      extraType: 'noball',
      isLegalDelivery: false,
      wicket: false,
      wicketType: 'none',
    });

    assert.equal(afterNoBallFour.state.totalRuns, 6);
    assert.equal(afterNoBallFour.state.currentOver, '0.0');
    assert.equal(afterNoBallFour.state.inningsData[0].extras.noballs, 1);
    assert.equal(afterNoBallFour.state.inningsData[0].batters[0].runs, 4);
    assert.equal(afterNoBallFour.state.inningsData[0].batters[0].balls, 1);
  });

  it('does not charge byes or leg-byes to the bowler', () => {
    const initial = buildDemoMatchSeed();
    const afterBye = applyDelivery(initial, {
      batterRuns: 0,
      extraRuns: 4,
      extraType: 'bye',
      isLegalDelivery: true,
      wicket: false,
      wicketType: 'none',
    });

    assert.equal(afterBye.state.totalRuns, 4);
    assert.equal(afterBye.state.inningsData[0].extras.byes, 4);
    assert.equal(afterBye.state.inningsData[0].bowlers[0].runsConceded, 0);
    assert.equal(afterBye.state.currentOver, '0.1');
  });

  it('completes an over after 6 legal balls, swaps strike, and changes bowler', () => {
    let state = buildDemoMatchSeed();
    const openingBowler = state.inningsData[0].bowler;
    const opener1 = state.inningsData[0].striker;
    const opener2 = state.inningsData[0].nonStriker;

    let lastResult;
    for (let i = 0; i < 6; i += 1) {
      lastResult = applyDelivery(state, {
        batterRuns: 0,
        extraRuns: 0,
        extraType: 'none',
        isLegalDelivery: true,
        wicket: false,
        wicketType: 'none',
      });
      state = lastResult.state;
    }

    assert.equal(lastResult.events.overCompleted, true);
    assert.equal(lastResult.events.completedOverNumber, 1);
    assert.equal(state.currentOver, '1.0');
    assert.equal(state.inningsData[0].striker, opener2);
    assert.equal(state.inningsData[0].nonStriker, opener1);
    assert.notEqual(state.inningsData[0].bowler, openingBowler);
    assert.equal(state.inningsData[0].bowlers[0].maidens, 1);
  });

  it('handles wickets, resets partnership, and transitions innings when all out', () => {
    let state = buildDemoMatchSeed();
    for (let i = 0; i < 10; i += 1) {
      const res = applyDelivery(state, {
        batterRuns: 0,
        extraRuns: 0,
        extraType: 'none',
        isLegalDelivery: true,
        wicket: true,
        wicketType: 'bowled',
      });
      state = res.state;
    }

    assert.equal(state.currentInnings, 2);
    assert.equal(state.target, 1);
    assert.equal(state.status, 'live');
    assert.equal(state.inningsData[0].isCompleted, true);
    assert.equal(state.inningsData[0].wickets, 10);
  });

  it('computes overs and run rate accurately', () => {
    assert.equal(formatOversFromBalls(15), '2.3');
    assert.equal(calculateRunRate(36, 24), 9);
    assert.equal(calculateRunRate(0, 0), 0);
  });
});

describe('Prediction Buckets', () => {
  it('maps over run totals to the exact required buckets', () => {
    assert.equal(getBucketForRuns(0), '0-5');
    assert.equal(getBucketForRuns(5), '0-5');
    assert.equal(getBucketForRuns(6), '6-10');
    assert.equal(getBucketForRuns(10), '6-10');
    assert.equal(getBucketForRuns(11), '11+');
  });
});
