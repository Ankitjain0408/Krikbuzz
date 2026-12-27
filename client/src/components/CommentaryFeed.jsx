import { Sparkles } from 'lucide-react';

export const CommentaryFeed = ({ balls }) => {
  const ordered = [...balls].reverse();

  return (
    <div className="rounded-2xl border border-slate-800 bg-pitch-900 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          Ball-by-Ball Commentary
        </h2>
        <span className="text-xs text-slate-400">{balls.length} deliveries</span>
      </div>

      {ordered.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Waiting for the next delivery from the pitch...
        </p>
      ) : (
        <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
          {ordered.map((ball) => {
            const badge = ball.wicket
              ? 'W'
              : ball.extraType === 'wide'
                ? 'Wd'
                : ball.extraType === 'noball'
                  ? 'Nb'
                  : ball.totalRuns;

            const badgeColor = ball.wicket
              ? 'bg-rose-500 text-white'
              : ball.batterRuns === 6
                ? 'bg-amber-400 text-slate-950'
                : ball.batterRuns === 4
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-200';

            return (
              <div
                key={`${ball.matchId}-${ball.seq}`}
                className="rounded-xl border border-slate-800/80 bg-pitch-950/60 p-3 transition"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${badgeColor}`}
                  >
                    {badge}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="font-mono font-semibold text-slate-300">
                        Inn {ball.innings} • Ov {ball.overNumber - 1}.{ball.ballNumber}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">seq #{ball.seq}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-200">{ball.commentary}</p>
                    {ball.aiCommentary && (
                      <p className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-300">
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{ball.aiCommentary}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
