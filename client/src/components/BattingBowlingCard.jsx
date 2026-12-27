export const BattingBowlingCard = ({ match }) => {
  if (!match?.inningsData?.length) return null;

  const activeInnings =
    match.inningsData.find((i) => i.inningsNumber === match.currentInnings) ||
    match.inningsData[match.inningsData.length - 1];

  const batters = activeInnings.batters || [];
  const bowlers = activeInnings.bowlers || [];

  const formatOvers = (balls) => `${Math.floor(balls / 6)}.${balls % 6}`;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Batting Table */}
      <div className="rounded-2xl border border-slate-800 bg-pitch-900 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            {activeInnings.battingTeam} Batting
          </h2>
          <span className="text-xs text-slate-400">
            Extras: {(activeInnings.extras?.wides || 0) +
              (activeInnings.extras?.noballs || 0) +
              (activeInnings.extras?.byes || 0) +
              (activeInnings.extras?.legbyes || 0)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="pb-2 font-medium">Batter</th>
                <th className="pb-2 text-right font-medium">R</th>
                <th className="pb-2 text-right font-medium">B</th>
                <th className="pb-2 text-right font-medium">4s</th>
                <th className="pb-2 text-right font-medium">6s</th>
                <th className="pb-2 text-right font-medium">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {batters.map((b) => {
                const isStriker = !b.isOut && b.name === activeInnings.striker;
                const isNonStriker = !b.isOut && b.name === activeInnings.nonStriker;
                const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0';
                return (
                  <tr key={`${b.name}-${b.order}`} className={isStriker ? 'bg-emerald-500/5' : ''}>
                    <td className="py-2 pr-2">
                      <div className="font-medium text-white">
                        {b.name}
                        {isStriker && <span className="ml-1 text-emerald-400">*</span>}
                        {isNonStriker && <span className="ml-1 text-slate-400">•</span>}
                      </div>
                      <div className="text-[11px] text-slate-400">{b.dismissal}</div>
                    </td>
                    <td className="py-2 text-right font-mono font-bold text-white">{b.runs}</td>
                    <td className="py-2 text-right font-mono text-slate-300">{b.balls}</td>
                    <td className="py-2 text-right font-mono text-slate-300">{b.fours}</td>
                    <td className="py-2 text-right font-mono text-slate-300">{b.sixes}</td>
                    <td className="py-2 text-right font-mono text-slate-400">{sr}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bowling Table */}
      <div className="rounded-2xl border border-slate-800 bg-pitch-900 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-300">
          {activeInnings.bowlingTeam} Bowling
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="pb-2 font-medium">Bowler</th>
                <th className="pb-2 text-right font-medium">O</th>
                <th className="pb-2 text-right font-medium">M</th>
                <th className="pb-2 text-right font-medium">R</th>
                <th className="pb-2 text-right font-medium">W</th>
                <th className="pb-2 text-right font-medium">ECON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {bowlers.map((bw) => {
                const isCurrent = bw.name === activeInnings.bowler;
                const econ =
                  bw.legalBalls > 0 ? ((bw.runsConceded * 6) / bw.legalBalls).toFixed(2) : '0.00';
                return (
                  <tr key={bw.name} className={isCurrent ? 'bg-emerald-500/5' : ''}>
                    <td className="py-2 pr-2 font-medium text-white">
                      {bw.name}
                      {isCurrent && <span className="ml-1 text-emerald-400">*</span>}
                    </td>
                    <td className="py-2 text-right font-mono text-slate-300">
                      {formatOvers(bw.legalBalls)}
                    </td>
                    <td className="py-2 text-right font-mono text-slate-300">{bw.maidens}</td>
                    <td className="py-2 text-right font-mono text-slate-300">{bw.runsConceded}</td>
                    <td className="py-2 text-right font-mono font-bold text-emerald-400">
                      {bw.wickets}
                    </td>
                    <td className="py-2 text-right font-mono text-slate-400">{econ}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
