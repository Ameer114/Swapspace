import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from '../common/Modal';
import DeadlineSelector from '../common/DeadlineSelector';
import api, { getErrorMessage } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/formatters';
import { buildDeadlinePayload, normalizeDeadlineState } from '../../utils/deadlines';

export default function CounterOfferModal({ isOpen, onClose, exchange, currentOffer, onSuccess }) {
  const { user } = useAuth();
  const toast = useToast();

  const [initiatorProducts, setInitiatorProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [offeredProductId, setOfferedProductId] = useState('');
  const [cashAmount, setCashAmount] = useState('0');
  const [cashDirection, setCashDirection] = useState('INITIATOR_TO_RECIPIENT');
  const [note, setNote] = useState('');
  const [deadline, setDeadline] = useState(() =>
    normalizeDeadlineState(user?.defaultResponseDeadline)
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !exchange || !currentOffer) return;

    setOfferedProductId(currentOffer.offeredProduct?._id || '');
    setCashAmount(String(currentOffer.cashAmount || 0));
    setCashDirection(
      currentOffer.cashDirection && currentOffer.cashDirection !== 'NONE'
        ? currentOffer.cashDirection
        : 'INITIATOR_TO_RECIPIENT'
    );
    setNote('');
    setDeadline(normalizeDeadlineState(user?.defaultResponseDeadline));

    const fetchInitiatorListings = async () => {
      setLoadingProducts(true);
      try {
        const { data } = await api.get(
          `/products?owner=${exchange.initiator._id}&status=AVAILABLE&limit=48`
        );
        setInitiatorProducts(data.products || []);
      } catch {
        setInitiatorProducts([]);
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchInitiatorListings();
  }, [isOpen, exchange, currentOffer, user?.defaultResponseDeadline]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericCash = Number(cashAmount || 0);

    if (!offeredProductId && numericCash <= 0) {
      toast.warning('Select a listing or enter a cash amount greater than ₹0.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post(`/exchanges/${exchange._id}/counter`, {
        offeredProductId: offeredProductId || null,
        cashAmount: numericCash,
        cashDirection: numericCash > 0 ? cashDirection : 'NONE',
        note,
        deadline: buildDeadlinePayload(deadline),
      });
      toast.success(`Counteroffer v${data.exchange.offerCount} issued.`);
      onSuccess?.(data);
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Issue Counteroffer (Version ${(currentOffer?.version || 1) + 1})`}
      subtitle="Propose revised exchange terms with a new response deadline. Prior versions remain archived."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
            Offered Listing ({exchange?.initiator?.name})
          </label>
          {loadingProducts ? (
            <div className="mt-2 flex items-center text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> Loading available inventory...
            </div>
          ) : (
            <select
              value={offeredProductId}
              onChange={(e) => setOfferedProductId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
              <option value="">No listing (Cash-only terms)</option>
              {initiatorProducts.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.title} ({formatCurrency(p.estimatedValue)})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
              Cash Adjustment (₹)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-semibold text-slate-500">
                ₹
              </span>
              <input
                type="number"
                min="0"
                step="1"
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-4 text-sm font-medium text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
              Cash Direction
            </label>
            <select
              value={cashDirection}
              onChange={(e) => setCashDirection(e.target.value)}
              disabled={Number(cashAmount || 0) <= 0}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
              <option value="INITIATOR_TO_RECIPIENT">
                {exchange?.initiator?.name} → {exchange?.recipient?.name}
              </option>
              <option value="RECIPIENT_TO_INITIATOR">
                {exchange?.recipient?.name} → {exchange?.initiator?.name}
              </option>
            </select>
          </div>
        </div>

        <DeadlineSelector
          value={deadline}
          onChange={setDeadline}
          label="Revised Response Deadline"
          helperText="Resets the expiration timer for this counteroffer version."
        />

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
            Counteroffer Rationale (Optional)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Provide reasoning for the revised valuation or terms..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-800 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Issue Counteroffer
          </button>
        </div>
      </form>
    </Modal>
  );
}
