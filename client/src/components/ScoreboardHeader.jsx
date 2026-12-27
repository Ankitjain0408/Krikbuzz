import { Activity, AlertTriangle, Wifi, WifiOff } from 'lucide-react';

export const ScoreboardHeader = ({ match, wsStatus }) => {
  if (!match) return null;

  const activeInnings =
    match.inningsData?.find((i) => i.inningsNumber === match.currentInnings) ||
    match.inningsData?.[match.inningsData.length - 1];

  const legalBalls = activeInnings?.legalBalls || 0;
  const crr = legalBalls > 0 ? ((match.totalRuns * 6) / legalBalls).toFixed(2) : '0.00';

  const maxOvers = match.format === 'T20' ? 20 : match.format === 'ODI' ? 50 : 90;
  const remainingBalls = Math.max(0, maxOvers * 6 - legalBalls);
  const runsNeeded = match.target ? Math.max(0, match.target - match.totalRuns) : null;
  const rrr =
    runsNeeded !== null && remainingBalls > 0
      ? ((runsNeeded * 6) / remainingBalls).toFixed(2)
      : null;

  const teamAName = typeof match.teamA === 'string' ? match.teamA : match.teamA?.name;
  const teamBName = typeof match.teamB === 'string' ? match.teamB : match.teamB?.name;

  return (
    <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-pitch-900 via-pitch-900 to-pitch-800 p-5 shadow-xl">
      {/* Simulated Match Transparency Banner */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30">
            <AlertTriangle className="h-3.5 w-3.5" />
            SIMULATED MATCH {match.isDemo ? `• CYCLE #${match.cycleNumber || 1}` : ''}
          </span>
          <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
            {match.format}
          </span>
          <span className="text-xs text-slate-400">{match.venue}</span>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium">
          {wsStatus === 'connected' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-emerald-300">
              <Wifi className="h-3.5 w-3.5" />
              Live WS Connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-1 text-rose-300">
              <WifiOff className="h-3.5 w-3.5" />
              {wsStatus === 'reconnecting' ? 'Reconnecting...' : 'Connecting...'}
            </span>
          )}
        </div>
      </div>

      {/* Main Scoreline */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-medium text-slate-400">
            {teamAName} vs {teamBName} • Innings {match.currentInnings}
          </p>
          <div className="mt-1 flex items-baseline gap-3">
            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              {activeInnings?.battingTeam || teamAName}
            </h1>
            <span className="font-mono text-3xl font-extrabold text-emerald-400 sm:text-4xl">
              {match.totalRuns}/{match.totalWickets}
            </span>
            <span className="font-mono text-lg text-slate-300">({match.currentOver} ov)</span>
          </div>

          {match.matchResult ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1 text-sm font-semibold text-emerald-300">
              <Activity className="h-4 w-4" />
              {match.matchResult}
            </p>
          ) : match.target ? (
            <p className="mt-2 text-sm text-slate-300">
              Target: <span className="font-semibold text-white">{match.target}</span> • Need{' '}
              <span className="font-semibold text-emerald-400">{runsNeeded}</span> runs off{' '}
              <span className="font-semibold text-white">{remainingBalls}</span> balls
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="rounded-xl bg-pitch-950/70 px-4 py-2.5 ring-1 ring-slate-800">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">CRR</p>
            <p className="font-mono text-lg font-bold text-white">{crr}</p>
          </div>
          {rrr && (
            <div className="rounded-xl bg-pitch-950/70 px-4 py-2.5 ring-1 ring-slate-800">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">RRR</p>
              <p className="font-mono text-lg font-bold text-amber-400">{rrr}</p>
            </div>
          )}
          {activeInnings && (
            <div className="rounded-xl bg-pitch-950/70 px-4 py-2.5 ring-1 ring-slate-800">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Partnership</p>
              <p className="font-mono text-lg font-bold text-white">
                {activeInnings.partnershipRuns} ({activeInnings.partnershipBalls})
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Current Over Strip */}
      {activeInnings?.currentOverBalls?.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            This Over:
          </span>
          {activeInnings.currentOverBalls.map((token, idx) => {
            const isWicket = token === 'W';
            const isBoundary = token === '4' || token === '6';
            return (
              <span
                key={`${token}-${idx}`}
                className={`flex h-7 min-w-[28px] items-center justify-center rounded-full px-2 font-mono text-xs font-bold ${
                  isWicket
                    ? 'bg-rose-500 text-white'
                    : isBoundary
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-200'
                }`}
              >
                {token}
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
};
