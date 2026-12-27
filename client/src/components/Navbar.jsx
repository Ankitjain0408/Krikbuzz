import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Radio, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

export const Navbar = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [openNotif, setOpenNotif] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      return;
    }
    api
      .get('/notifications')
      .then((res) => setNotifications(res.data.notifications || []))
      .catch(() => {});
  }, [isAuthenticated]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-pitch-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
              <Radio className="h-5 w-5" />
            </span>
            <span>
              Krikbuzz <span className="text-emerald-400">Live</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-4 text-sm font-medium text-slate-300 md:flex">
            <Link to="/" className="hover:text-white">
              Matches
            </Link>
            <Link to="/match/demo" className="hover:text-emerald-400">
              Demo Match
            </Link>
            {isAdmin && (
              <Link to="/admin" className="flex items-center gap-1 text-amber-400 hover:text-amber-300">
                <ShieldCheck className="h-4 w-4" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setOpenNotif((v) => !v);
                    if (!openNotif && unreadCount > 0) markAllRead();
                  }}
                  className="relative rounded-lg border border-slate-800 bg-pitch-900 p-2 text-slate-300 hover:text-white"
                  title="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-slate-950">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {openNotif && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-800 bg-pitch-900 p-3 shadow-2xl">
                    <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                      <span>Notifications</span>
                      <button
                        type="button"
                        onClick={() => setOpenNotif(false)}
                        className="text-slate-400 hover:text-white"
                      >
                        Close
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">No notifications yet.</p>
                    ) : (
                      <div className="max-h-64 space-y-2 overflow-y-auto">
                        {notifications.slice(0, 8).map((n) => (
                          <div key={n._id} className="rounded-lg bg-pitch-800/70 p-2.5 text-xs">
                            <p className="font-semibold text-emerald-400">{n.title}</p>
                            <p className="mt-0.5 text-slate-300">{n.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-lg border border-slate-800 bg-pitch-900 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-700"
              >
                <User className="h-4 w-4 text-emerald-400" />
                <span className="hidden sm:inline">{user.name}</span>
              </Link>

              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="rounded-lg border border-slate-800 bg-pitch-900 p-2 text-slate-400 hover:text-rose-400"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-300 hover:text-white"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
