import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Radio, Trophy } from 'lucide-react';
import { api } from '../api/client';

export const HomePage = () => {
  const [matches, setMatches] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/matches'), api.get('/matches/demo/history')])
      .then(([mRes, hRes]) => {
        setMatches(mRes.data.matches || []);
        setHistory(hRes.data.history || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-r from-pitch-900 via-pitch-900 to-emerald-950/30 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Simulated Real-Time Cricket Platform
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Krikbuzz Live Match Centre
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Watch continuous ball-by-ball simulated cricket powered by native WebSockets, Redis
              Pub/Sub, MongoDB sequence recovery, over predictions, fan chat, and Gemini AI
              insights.
            </p>
          </div>
          <Link
            to="/match/demo"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400"
          >
            <Radio className="h-4 w-4" />
            Watch Demo Match Live
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-bold text-white">Active & Configured Matches</h2>
        {loading ? (
          <p className="text-sm text-slate-400">Loading matches...</p>
        ) : matches.length === 0 ? (
          <p className="text-sm text-slate-400">No matches found.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {matches.map((m) => (
              <Link
                key={m.matchId}
                to={`/match/${m.matchId}`}
                className="group rounded-2xl border border-slate-800 bg-pitch-900 p-5 transition hover:border-emerald-500/50"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-300">
                    SIMULATED • {m.format}
                  </span>
                  <span
                    className={`font-semibold uppercase ${
                      m.status === 'live' ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-white group-hover:text-emerald-400">
                  {m.teamA?.name} vs {m.teamB?.name}
                </h3>
                <p className="text-xs text-slate-400">{m.venue}</p>
                <div className="mt-4 flex items-baseline justify-between border-t border-slate-800 pt-3">
                  <span className="font-mono text-2xl font-extrabold text-emerald-400">
                    {m.totalRuns}/{m.totalWickets}
                  </span>
                  <span className="font-mono text-xs text-slate-300">
                    {m.currentOver} ov • Inn {m.currentInnings}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {history.length > 0 && (
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">Recent Completed Demo Cycles</h2>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {history.slice(0, 6).map((h) => (
              <div
                key={h._id}
                className="rounded-xl border border-slate-800 bg-pitch-900/70 p-4 text-xs"
              >
                <div className="flex items-center justify-between text-slate-400">
                  <span>
                    Cycle #{h.cycleNumber} • {h.format}
                  </span>
                  <span>{new Date(h.completedAt).toLocaleString()}</span>
                </div>
                <p className="mt-1 text-sm font-bold text-emerald-400">{h.matchResult}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-slate-300">
                  {h.inningsSummary?.map((inn) => (
                    <span key={inn.inningsNumber} className="font-mono">
                      {inn.battingTeam}: {inn.runs}/{inn.wickets} ({inn.overs})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
