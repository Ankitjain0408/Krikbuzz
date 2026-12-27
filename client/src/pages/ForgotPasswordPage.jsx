import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../api/client';

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
      toast.success('Reset instructions sent if the email exists');
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-slate-800 bg-pitch-900 p-6">
        <h1 className="text-xl font-bold text-white">Reset Password</h1>
        <p className="mt-1 text-xs text-slate-400">
          Enter your email to receive a time-limited password reset link.
        </p>
        {sent ? (
          <div className="mt-6 rounded-xl bg-emerald-500/10 p-4 text-xs text-emerald-300">
            If an account exists for <strong>{email}</strong>, a reset link has been dispatched.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-sm">
            <input
              type="email"
              required
              placeholder="fan@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-pitch-950 px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-emerald-500 py-2.5 font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}
        <Link to="/login" className="mt-4 block text-center text-xs text-slate-400 hover:text-white">
          Back to login
        </Link>
      </div>
    </div>
  );
};
