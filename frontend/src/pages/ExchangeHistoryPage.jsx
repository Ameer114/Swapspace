import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Banknote, History, Loader2 } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import EmptyState from '../components/common/EmptyState';
import {
  EXCHANGE_STATUS_META,
  formatCurrency,
  formatDateTime,
} from '../utils/formatters';

const HISTORY_TABS = [
  { key: 'history', label: 'All Records' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'TIMED_OUT', label: 'Timed Out' },
  { key: 'REJECTED', label: 'Declined' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export default function ExchangeHistoryPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [exchanges, setExchanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState('history');

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/exchanges?status=${statusTab}`);
      setExchanges(data.exchanges || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusTab]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-700">
          Transaction Ledger
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Exchange History</h1>
        <p className="mt-1 text-xs text-slate-500">
          Permanent archive of completed exchanges, declined offers, cancelled deals, and timed-out proposals.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {HISTORY_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusTab(tab.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              statusTab === tab.key
                ? 'bg-indigo-700 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-3">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-700" />
          </div>
        ) : exchanges.length === 0 ? (
          <EmptyState
            icon={History}
            title="No archived transactions"
            description="Completed, declined, cancelled, and timed-out exchanges are permanently retained here."
            actionLabel="View Active Exchanges"
            actionTo="/exchanges"
          />
        ) : (
          exchanges.map((ex) => {
            const isInitiator = String(ex.initiator?._id) === String(user?._id);
            const partner = isInitiator ? ex.recipient : ex.initiator;
            const statusMeta = EXCHANGE_STATUS_META[ex.status] || EXCHANGE_STATUS_META.COMPLETED;
            const offer = ex.currentOffer;

            return (
              <Link
                key={ex._id}
                to={`/exchanges/${ex._id}`}
                className="block rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs hover:border-indigo-300 hover:shadow-sm transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
                    <span className="text-[11px] font-medium text-slate-500">
                      {ex.offerCount} offer version{ex.offerCount === 1 ? '' : 's'}
                    </span>
                    {offer?.deadlineConfig?.label && (
                      <span className="text-[11px] text-slate-400">
                        • Deadline: {offer.deadlineConfig.label}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {formatDateTime(ex.completedAt || ex.cancelledAt || ex.lastActivityAt)}
                  </span>
                </div>

                <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    {offer?.offeredProduct ? (
                      <div className="flex items-center gap-2.5">
                        <img
                          src={offer.offeredProduct.images?.[0]?.url}
                          alt={offer.offeredProduct.title}
                          className="h-11 w-11 rounded-md object-cover border border-slate-200"
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            {offer.offeredProduct.title}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {formatCurrency(offer.offeredProduct.estimatedValue)}
                            {offer.cashAmount > 0 && ` + ${formatCurrency(offer.cashAmount)}`}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 tabular-nums">
                        <Banknote className="h-4 w-4" />
                        {formatCurrency(offer?.cashAmount || 0)} cash
                      </div>
                    )}

                    <ArrowRight className="h-4 w-4 text-slate-400" />

                    <div className="flex items-center gap-2.5">
                      <img
                        src={ex.targetProduct?.images?.[0]?.url}
                        alt={ex.targetProduct?.title}
                        className="h-11 w-11 rounded-md object-cover border border-slate-200"
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{ex.targetProduct?.title}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {formatCurrency(ex.targetProduct?.estimatedValue)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Avatar user={partner} size="sm" />
                    <div className="text-right">
                      <p className="text-xs font-semibold text-slate-800">{partner?.name}</p>
                      <p className="text-[11px] text-indigo-700 font-medium">View audit trail →</p>
                    </div>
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
