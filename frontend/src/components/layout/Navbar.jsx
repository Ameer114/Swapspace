import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  Compass,
  History,
  LogOut,
  Menu,
  Package,
  Plus,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import Avatar from '../common/Avatar';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { unreadCount } = useSocket();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition ${
      isActive
        ? 'bg-indigo-50 text-indigo-800 ring-1 ring-inset ring-indigo-200'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-15 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-700 text-white shadow-2xs transition group-hover:bg-indigo-800">
              <ArrowLeftRight className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Swap<span className="text-indigo-700">Space</span>
              </span>
              <span className="hidden lg:inline-block text-[10px] font-semibold uppercase tracking-widest text-slate-400 border-l border-slate-200 pl-2">
                Exchange
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <NavLink to="/explore" className={navLinkClass}>
              <Compass className="h-3.5 w-3.5" />
              Directory
            </NavLink>
            {isAuthenticated && (
              <>
                <NavLink to="/my-listings" className={navLinkClass}>
                  <Package className="h-3.5 w-3.5" />
                  Inventory
                </NavLink>
                <NavLink to="/exchanges" className={navLinkClass}>
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Exchanges
                </NavLink>
                <NavLink to="/history" className={navLinkClass}>
                  <History className="h-3.5 w-3.5" />
                  History
                </NavLink>
              </>
            )}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-2.5">
          {isAuthenticated ? (
            <>
              <Link
                to="/listings/new"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-1.5 text-[13px] font-semibold text-white shadow-2xs hover:bg-indigo-800 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Publish Listing
              </Link>

              <Link
                to="/notifications"
                className="relative rounded-lg border border-transparent p-2 text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900 transition"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-700 px-1 text-[10px] font-bold text-white ring-2 ring-white tabular-nums">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>

              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 hover:border-slate-300 hover:bg-slate-50 transition"
              >
                <Avatar user={user} size="xs" />
                <span className="text-[13px] font-medium text-slate-800 max-w-[120px] truncate">
                  {user?.name}
                </span>
              </Link>

              <button
                onClick={handleLogout}
                className="rounded-lg border border-transparent p-2 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3.5 py-1.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-indigo-700 px-3.5 py-1.5 text-[13px] font-semibold text-white shadow-2xs hover:bg-indigo-800 transition"
              >
                Register Account
              </Link>
            </>
          )}
        </div>

        <div className="flex md:hidden items-center gap-2">
          {isAuthenticated && (
            <Link to="/notifications" className="relative p-2 text-slate-600">
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-700 px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
          )}
          <button
            onClick={() => setMobileOpen((o) => !o)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          <NavLink
            to="/explore"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <Compass className="h-4 w-4" /> Directory
          </NavLink>

          {isAuthenticated ? (
            <>
              <NavLink
                to="/listings/new"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" /> Publish Listing
              </NavLink>
              <NavLink
                to="/my-listings"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Package className="h-4 w-4" /> Inventory
              </NavLink>
              <NavLink
                to="/exchanges"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <ArrowLeftRight className="h-4 w-4" /> Exchanges
              </NavLink>
              <NavLink
                to="/history"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <History className="h-4 w-4" /> History
              </NavLink>
              <NavLink
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <UserIcon className="h-4 w-4" /> Account & Deadlines
              </NavLink>
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </>
          ) : (
            <div className="pt-2 flex flex-col gap-2">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-slate-200 py-2 text-center text-sm font-semibold text-slate-700"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-indigo-700 py-2 text-center text-sm font-semibold text-white"
              >
                Register Account
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
