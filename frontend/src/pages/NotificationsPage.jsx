import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  CheckCheck,
  CheckCircle2,
  Loader2,
  MessageSquare,
  XCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import EmptyState from '../components/common/EmptyState';
import { formatRelativeTime } from '../utils/formatters';

const TYPE_ICON = {
  OFFER_RECEIVED: { icon: ArrowLeftRight, cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  COUNTEROFFER_RECEIVED: { icon: ArrowLeftRight, cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  OFFER_ACCEPTED: { icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  OFFER_REJECTED: { icon: XCircle, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  OFFER_TIMED_OUT: { icon: AlertTriangle, cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  EXCHANGE_COMPLETION_CONFIRMED: { icon: CheckCircle2, cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  EXCHANGE_COMPLETED: { icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  EXCHANGE_CANCELLED: { icon: XCircle, cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  NEW_MESSAGE: { icon: MessageSquare, cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
};

export default function NotificationsPage() {
  const { setUnreadCount, socket } = useSocket();
  const toast = useToast();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/notifications?unreadOnly=${unreadOnly}&limit=50`);
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, setUnreadCount]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!socket) return;
    const onNew = () => fetchNotifications();
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket, fetchNotifications]);

  const markAsRead = async (id) => {
    try {
      const { data } = await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked read.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-700">
            Activity Feed
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="mt-1 text-xs text-slate-500">
            Alerts for proposals, counteroffers, deadline expirations, and correspondence.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              unreadOnly
                ? 'border-indigo-700 bg-indigo-50 text-indigo-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {unreadOnly ? 'Showing Unread' : 'Unread Only'}
          </button>
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 transition"
          >
            <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
          </button>
        </div>
      </div>

      <div className="mt-5 space-y-2">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-700" />
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={unreadOnly ? 'No unread notifications' : 'No notifications recorded'}
            description="Alerts for new proposals, expirations, and messages appear here in real time."
            actionLabel="Browse Directory"
            actionTo="/explore"
          />
        ) : (
          notifications.map((n) => {
            const meta = TYPE_ICON[n.type] || TYPE_ICON.OFFER_RECEIVED;
            const Icon = meta.icon;
            const targetLink = n.exchange ? `/exchanges/${n.exchange}` : '/exchanges';

            return (
              <Link
                key={n._id}
                to={targetLink}
                onClick={() => !n.isRead && markAsRead(n._id)}
                className={`flex items-start gap-3.5 rounded-xl border p-4 transition ${
                  n.isRead
                    ? 'border-slate-200 bg-white hover:border-slate-300'
                    : 'border-indigo-200 bg-indigo-50/40 hover:border-indigo-300'
                }`}
              >
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border shrink-0 ${meta.cls}`}
                >
                  <Icon className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">{n.title}</p>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{n.message}</p>
                </div>

                {!n.isRead && (
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-indigo-700 shrink-0" />
                )}
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
