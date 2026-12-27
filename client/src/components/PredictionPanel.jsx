import { useEffect, useState } from 'react';
import { Trophy, Target } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const BUCKETS = ['0-5', '6-10', '11+'];

export const PredictionPanel = ({ matchId, match }) => {
  const { isAuthenticated } = useAuth();
  const [bucket, setBucket] = useState('6-10');
  const [myPredictions, setMyPredictions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const activeInnings =
    match?.inningsData?.find((i) => i.inningsNumber === match.currentInnings) ||
    match?.inningsData?.[match.inningsData.length - 1];

  const completedOvers = activeInnings ? Math.floor(activeInnings.legalBalls / 6) : 0;
  const currentOverStarted =
    activeInnings &&
    (activeInnings.legalBalls % 6 > 0 || (activeInnings.currentOverBalls?.length || 0) > 0);
  const nextPredictableOver = completedOvers + (currentOverStarted ? 2 : 1);

  const [targetOver, setTargetOver] = useState(nextPredictableOver);

  useEffect(() => {
    setTargetOver((prev) => (prev < nextPredictableOver ? nextPredictableOver : prev));
  }, [nextPredictableOver]);

  const fetchData = async () => {
    try {
      const lbRes = await api.get(`/matches/${matchId}/leaderboard`);
      setLeaderboard(lbRes.data.leaderboard || []);
      if (isAuthenticated) {
        const myRes = await api.get(`/matches/${matchId}/predictions/me`);
        setMyPredictions(myRes.data.predictions || []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchData();
  }, [matchId, isAuthenticated, completedOvers]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.error('Please log in to place over predictions');
      return;
    }

    setSubmitting(true);
    try {
      await api.post(`/matches/${matchId}/predictions`, {
        innings: match.currentInnings,
        over: Number(targetOver),
        bucket,
      });
      toast.success(`Prediction locked for Innings ${match.currentInnings}, Over ${targetOver}`);
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Failed to place prediction');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-pitch-900 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Target className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            Over Runs Prediction
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-pitch-950/70 p-2.5">
              <span className="text-slate-400">Innings</span>
              <p className="font-mono font-bold text-white">{match?.currentInnings || 1}</p>
            </div>
            <label className="rounded-lg bg-pitch-950/70 p-2.5">
              <span className="block text-slate-400">Over #</span>
              <input
                type="number"
                min={nextPredictableOver}
                value={targetOver}
                onChange={(e) => setTargetOver(Number(e.target.value))}
                className="mt-0.5 w-full bg-transparent font-mono font-bold text-white outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {BUCKETS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBucket(b)}
                className={`rounded-lg py-2 font-mono text-xs font-bold transition ${
                  bucket === b
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-pitch-950/70 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {b} runs
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting || match?.status !== 'live'}
            className="w-full rounded-lg bg-emerald-500 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {submitting ? 'Locking...' : `Lock Prediction (+10 pts)`}
          </button>
        </form>

        {myPredictions.length > 0 && (
          <div className="mt-4 border-t border-slate-800 pt-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Your Predictions
            </p>
            <div className="max-h-32 space-y-1.5 overflow-y-auto text-xs">
              {myPredictions.slice(0, 6).map((p) => (
                <div
                  key={p._id}
                  className="flex items-center justify-between rounded-lg bg-pitch-950/60 px-2.5 py-1.5"
                >
                  <span className="text-slate-300">
                    Inn {p.innings} • Ov {p.over} ({p.bucket})
                  </span>
                  <span
                    className={`font-semibold uppercase ${
                      p.status === 'won'
                        ? 'text-emerald-400'
                        : p.status === 'lost'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Match Leaderboard */}
      <div className="rounded-2xl border border-slate-800 bg-pitch-900 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            Fan Leaderboard
          </h2>
        </div>
        {leaderboard.length === 0 ? (
          <p className="text-xs text-slate-500">No predictions placed yet. Be the first!</p>
        ) : (
          <div className="space-y-2 text-xs">
            {leaderboard.slice(0, 8).map((row, idx) => (
              <div
                key={row.userId}
                className="flex items-center justify-between rounded-lg bg-pitch-950/60 px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-slate-400">#{idx + 1}</span>
                  <span className="font-medium text-white">{row.name}</span>
                </div>
                <div className="font-mono text-emerald-400 font-bold">
                  {row.totalPoints} pts <span className="text-slate-500">({row.wins}W)</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
