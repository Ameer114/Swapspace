import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, ArrowRight, Banknote, Loader2, MessageSquare } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import CountdownBadge from '../components/common/CountdownBadge';
import EmptyState from '../components/common/EmptyState';
import {
  EXCHANGE_STATUS_META,
  formatCurrency,
  formatRelativeTime,
} from '../utils/formatters';

export default function ExchangesPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [exchanges, setExchanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');

  const fetchExchanges = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/exchanges?role=${roleFilter}&status=${statusFilter}`);
      setExchanges(data.exchanges || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [roleFilter, statusFilter]);

  useEffect(() => {
    fetchExchanges();
  }, [fetchExchanges]);

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => fetchExchanges();
    socket.on('exchange:updated', handleUpdate);
    return () => socket.off('exchange:updated', handleUpdate);
  }, [socket, fetchExchanges]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-700">
            Negotiations &amp; Active Deals
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Exchange Requests</h1>
          <p className="mt-1 text-xs text-slate-500">
            Monitor incoming proposals, outgoing offers, counteroffers, and reserved transactions.
          </p>
        </div>

        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
        >
          View Transaction History →
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { key: 'all', label: 'All Roles' },
            { key: 'incoming', label: 'Incoming' },
            { key: 'outgoing', label: 'Outgoing' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setRoleFilter(item.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                roleFilter === item.key
                  ? 'bg-indigo-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {[
            { key: 'active', label: 'Active (Pending & Accepted)' },
            { key: 'PENDING', label: 'Pending' },
            { key: 'ACCEPTED', label: 'Accepted' },
            { key: 'all', label: 'Include Past' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === item.key
                  ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="mt-5 space-y-3">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-700" />
          </div>
        ) : exchanges.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title="No exchange requests found"
            description="Browse the marketplace directory and propose an exchange on any available listing."
            actionLabel="Browse Directory"
            actionTo="/explore"
          />
        ) : (
          exchanges.map((ex) => {
            const isInitiator = String(ex.initiator?._id) === String(user?._id);
            const otherUser = isInitiator ? ex.recipient : ex.initiator;
            const statusMeta = EXCHANGE_STATUS_META[ex.status] || EXCHANGE_STATUS_META.PENDING;
            const offer = ex.currentOffer;
            const isMyTurn =
              ex.status === 'PENDING' &&
              offer &&
              String(offer.respondingUser?._id || offer.respondingUser) === String(user?._id);

            return (
              <Link
                key={ex._id}
                to={`/exchanges/${ex._id}`}
                className="block rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs transition hover:border-indigo-300 hover:shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
                    <Badge color="slate">{isInitiator ? 'Outgoing' : 'Incoming'}</Badge>
                    {isMyTurn && (
                      <Badge color="indigo">Decision Required • v{offer.version}</Badge>
                    )}
                    {!isMyTurn && ex.status === 'PENDING' && (
                      <span className="text-[11px] font-medium text-slate-500">
                        Awaiting {otherUser?.name} • Offer v{offer?.version || 1}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    {offer && ex.status === 'PENDING' && (
                      <CountdownBadge
                        expiresAt={offer.expiresAt}
                        status={offer.status}
                        deadlineLabel={offer.deadlineConfig?.label}
                      />
                    )}
                    <span className="text-[11px] text-slate-400">
                      {formatRelativeTime(ex.lastActivityAt || ex.updatedAt)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-12 items-center gap-3">
                  <div className="md:col-span-5 flex items-center gap-3 rounded-lg bg-slate-50 p-3 border border-slate-200/80">
                    {offer?.offeredProduct ? (
                      <>
                        <img
                          src={offer.offeredProduct.images?.[0]?.url}
                          alt={offer.offeredProduct.title}
                          className="h-12 w-12 rounded-md object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {isInitiator ? 'Your Offer' : `${ex.initiator?.name} Offers`}
                          </p>
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {offer.offeredProduct.title}
                          </p>
                          <p className="text-[11px] text-slate-600 tabular-nums">
                            {formatCurrency(offer.offeredProduct.estimatedValue)}
                            {offer.cashAmount > 0 && (
                              <span className="ml-1.5 font-semibold text-emerald-700">
                                + {formatCurrency(offer.cashAmount)} cash
                              </span>
                            )}
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700">
                          <Banknote className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Cash-Only Proposal
                          </p>
                          <p className="text-sm font-bold text-emerald-700 tabular-nums">
                            {formatCurrency(offer?.cashAmount || 0)}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-1 flex justify-center">
                    <ArrowRight className="h-4 w-4 text-indigo-600" />
                  </div>

                  <div className="md:col-span-4 flex items-center gap-3 rounded-lg bg-indigo-50/30 p-3 border border-indigo-200/80">
                    <img
                      src={ex.targetProduct?.images?.[0]?.url}
                      alt={ex.targetProduct?.title}
                      className="h-12 w-12 rounded-md object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                        {isInitiator ? 'Target Listing' : 'Your Listing'}
                      </p>
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {ex.targetProduct?.title}
                      </p>
                      <p className="text-[11px] text-slate-600 tabular-nums">
                        {formatCurrency(ex.targetProduct?.estimatedValue)}
                      </p>
                    </div>
                  </div>

                  <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-3">
                    <div className="flex items-center gap-2">
                      <Avatar user={otherUser} size="sm" />
                      <span className="text-xs font-semibold text-slate-700 truncate max-w-[90px]">
                        {otherUser?.name}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800">
                      <MessageSquare className="h-3 w-3" /> Open
                    </span>
                  </div>
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
