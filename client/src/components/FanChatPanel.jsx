import { useState } from 'react';
import { Flame, MessageSquare, Send, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export const FanChatPanel = ({ matchId, messages }) => {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (!isAuthenticated) {
      toast.error('Log in to join the fan chat');
      return;
    }

    setSending(true);
    try {
      await api.post(`/matches/${matchId}/chat`, { text: text.trim() });
      setText('');
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleReact = async (messageId, reaction) => {
    if (!isAuthenticated) {
      toast.error('Log in to react');
      return;
    }
    try {
      await api.post(`/matches/${matchId}/chat/${messageId}/react`, { reaction });
    } catch {
      // ignore
    }
  };

  const handleDelete = async (messageId) => {
    try {
      await api.delete(`/matches/${matchId}/chat/${messageId}`);
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not delete message');
    }
  };

  return (
    <div className="flex h-[460px] flex-col rounded-2xl border border-slate-800 bg-pitch-900 p-4">
      <div className="mb-3 flex items-center gap-2">
        <MessageSquare className="h-4 w-4 text-emerald-400" />
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          Live Fan Chat
        </h2>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">
            No messages yet. Start the conversation!
          </p>
        ) : (
          messages.map((msg) => {
            const canDelete = isAdmin || (user && msg.user?.id === user.id);
            return (
              <div key={msg.id} className="rounded-xl bg-pitch-950/70 p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-emerald-400">
                    {msg.user?.name || 'Fan'}
                    {msg.user?.role === 'admin' && (
                      <span className="ml-1.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                        ADMIN
                      </span>
                    )}
                  </span>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(msg.id)}
                      className="text-slate-500 hover:text-rose-400"
                      title="Delete message"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-1 text-slate-200">{msg.text}</p>
                <div className="mt-2 flex items-center gap-2">
                  {[
                    { key: 'fire', label: '🔥' },
                    { key: 'clap', label: '👏' },
                    { key: 'six', label: '6️⃣' },
                  ].map((r) => {
                    const count = msg.reactions?.[r.key]?.length || 0;
                    const active = user && msg.reactions?.[r.key]?.includes(user.id);
                    return (
                      <button
                        key={r.key}
                        type="button"
                        onClick={() => handleReact(msg.id, r.key)}
                        className={`rounded-full px-2 py-0.5 text-[11px] transition ${
                          active
                            ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-500/40'
                            : 'bg-slate-800/80 text-slate-400 hover:text-white'
                        }`}
                      >
                        {r.label} {count > 0 ? count : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSend} className="mt-3 flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={isAuthenticated ? 'Cheer for your team...' : 'Log in to chat...'}
          maxLength={400}
          className="flex-1 rounded-lg border border-slate-800 bg-pitch-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="rounded-lg bg-emerald-500 px-3 py-2 text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
