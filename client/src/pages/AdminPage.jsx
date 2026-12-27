import { useEffect, useState } from 'react';
import { Pause, Play, Plus, StepForward } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../api/client';

export const AdminPage = () => {
  const [matches, setMatches] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    matchId: '',
    teamAName: '',
    teamBName: '',
    venue: 'Wankhede Stadium, Mumbai',
    format: 'T20',
    intervalMs: 2500,
  });

  const loadData = async () => {
    try {
      const [mRes, uRes] = await Promise.all([api.get('/matches'), api.get('/admin/users')]);
      setMatches(mRes.data.matches || []);
      setUsers(uRes.data.users || []);
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Failed to load admin data');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/matches', {
        matchId: form.matchId,
        teamA: { name: form.teamAName },
        teamB: { name: form.teamBName },
        venue: form.venue,
        format: form.format,
        intervalMs: Number(form.intervalMs),
      });
      toast.success('Match created & simulation started');
      setForm({ ...form, matchId: '', teamAName: '', teamBName: '' });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Failed to create match');
    }
  };

  const controlSim = async (matchId, action) => {
    try {
      await api.post(`/matches/${matchId}/simulate`, { action });
      toast.success(`Simulation ${action} executed for ${matchId}`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Simulation control failed');
    }
  };

  const toggleBan = async (userId, currentBanned) => {
    try {
      await api.patch(`/admin/users/${userId}/ban`, { isBanned: !currentBanned });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not update user');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <h1 className="text-2xl font-bold text-white">Admin Match & Simulation Console</h1>

      {/* Create Match */}
      <form
        onSubmit={handleCreate}
        className="grid gap-4 rounded-2xl border border-slate-800 bg-pitch-900 p-5 md:grid-cols-3"
      >
        <input
          type="text"
          required
          placeholder="Match ID (e.g. ind-eng-t20)"
          value={form.matchId}
          onChange={(e) => setForm({ ...form, matchId: e.target.value })}
          className="rounded-lg border border-slate-800 bg-pitch-950 px-3 py-2 text-sm text-white"
        />
        <input
          type="text"
          required
          placeholder="Team A (e.g. India)"
          value={form.teamAName}
          onChange={(e) => setForm({ ...form, teamAName: e.target.value })}
          className="rounded-lg border border-slate-800 bg-pitch-950 px-3 py-2 text-sm text-white"
        />
        <input
          type="text"
          required
          placeholder="Team B (e.g. England)"
          value={form.teamBName}
          onChange={(e) => setForm({ ...form, teamBName: e.target.value })}
          className="rounded-lg border border-slate-800 bg-pitch-950 px-3 py-2 text-sm text-white"
        />
        <input
          type="text"
          required
          placeholder="Venue"
          value={form.venue}
          onChange={(e) => setForm({ ...form, venue: e.target.value })}
          className="rounded-lg border border-slate-800 bg-pitch-950 px-3 py-2 text-sm text-white"
        />
        <select
          value={form.format}
          onChange={(e) => setForm({ ...form, format: e.target.value })}
          className="rounded-lg border border-slate-800 bg-pitch-950 px-3 py-2 text-sm text-white"
        >
          <option value="T20">T20</option>
          <option value="ODI">ODI</option>
          <option value="TEST">TEST</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          Create Simulated Match
        </button>
      </form>

      {/* Match Controls */}
      <div className="rounded-2xl border border-slate-800 bg-pitch-900 p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-300">
          Simulation Controls
        </h2>
        <div className="space-y-3">
          {matches.map((m) => (
            <div
              key={m.matchId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-pitch-950/70 p-3 text-sm"
            >
              <div>
                <p className="font-bold text-white">
                  {m.teamA?.name} vs {m.teamB?.name}{' '}
                  <span className="font-mono text-xs text-slate-400">({m.matchId})</span>
                </p>
                <p className="font-mono text-xs text-emerald-400">
                  {m.totalRuns}/{m.totalWickets} ({m.currentOver} ov) • seq #{m.lastSeq}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => controlSim(m.matchId, 'start')}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
                >
                  <Play className="h-3.5 w-3.5" /> Start
                </button>
                <button
                  type="button"
                  onClick={() => controlSim(m.matchId, 'pause')}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30"
                >
                  <Pause className="h-3.5 w-3.5" /> Pause
                </button>
                <button
                  type="button"
                  onClick={() => controlSim(m.matchId, 'step')}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  <StepForward className="h-3.5 w-3.5" /> Step 1 Ball
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* User Moderation */}
      <div className="rounded-2xl border border-slate-800 bg-pitch-900 p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-300">
          Registered Users
        </h2>
        <div className="space-y-2 text-xs">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between rounded-lg bg-pitch-950/70 px-3 py-2"
            >
              <div>
                <span className="font-semibold text-white">{u.name}</span>{' '}
                <span className="text-slate-400">({u.email})</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="uppercase text-emerald-400">{u.role}</span>
                {u.role !== 'admin' && (
                  <button
                    type="button"
                    onClick={() => toggleBan(u.id, u.isBanned)}
                    className={`rounded px-2.5 py-1 font-semibold ${
                      u.isBanned
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {u.isBanned ? 'Unban' : 'Ban'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
