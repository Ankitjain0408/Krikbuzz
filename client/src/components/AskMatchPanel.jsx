import { useState } from 'react';
import { Bot, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../api/client';

const QUICK_PROMPTS = [
  'Who is the top scorer?',
  'Who is the leading bowler?',
  'What is the target and required runs?',
];

export const AskMatchPanel = ({ matchId }) => {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);

  const ask = async (q) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const res = await api.post(`/matches/${matchId}/ask`, { question: trimmed });
      setAnswer(res.data.answer);
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not get match answer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-pitch-900 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Bot className="h-4 w-4 text-emerald-400" />
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          Ask the Match (AI)
        </h2>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setQuestion(q);
              ask(q);
            }}
            className="rounded-full border border-slate-800 bg-pitch-950 px-2.5 py-1 text-[11px] text-slate-300 hover:border-emerald-500/50 hover:text-white"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about scorers, wickets, run rate..."
          maxLength={300}
          className="flex-1 rounded-lg border border-slate-800 bg-pitch-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="rounded-lg bg-emerald-500 px-3 py-2 text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {loading && <p className="mt-3 text-xs text-slate-400">Analyzing live match state...</p>}
      {answer && !loading && (
        <div className="mt-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs leading-relaxed text-slate-200">
          {answer}
        </div>
      )}
    </div>
  );
};
