import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Banknote, Loader2, Package, Plus } from 'lucide-react';
import Modal from '../common/Modal';
import DeadlineSelector from '../common/DeadlineSelector';
import api, { getErrorMessage } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/formatters';
import { buildDeadlinePayload, normalizeDeadlineState } from '../../utils/deadlines';

export default function ProposeExchangeModal({ isOpen, onClose, targetProduct }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [myProducts, setMyProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [offerMode, setOfferMode] = useState('PRODUCT');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [note, setNote] = useState('');
  const [deadline, setDeadline] = useState(() =>
    normalizeDeadlineState(user?.defaultResponseDeadline)
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDeadline(normalizeDeadlineState(user?.defaultResponseDeadline));
    setCashAmount('');
    setNote('');

    const fetchMyProducts = async () => {
      setLoadingProducts(true);
      try {
        const { data } = await api.get('/products/mine?status=AVAILABLE');
        const items = data.products || [];
        setMyProducts(items);
        if (items.length > 0) {
          setOfferMode('PRODUCT');
          setSelectedProductId(items[0]._id);
        } else {
          setOfferMode('CASH_ONLY');
          setSelectedProductId('');
        }
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not load your listings.'));
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchMyProducts();
  }, [isOpen, user?.defaultResponseDeadline]);

  const selectedProduct = myProducts.find((p) => p._id === selectedProductId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericCash = Number(cashAmount || 0);

    if (offerMode === 'PRODUCT' && !selectedProductId) {
      toast.warning('Select one of your available listings or choose a cash-only proposal.');
      return;
    }

    if (offerMode === 'CASH_ONLY' && numericCash <= 0) {
      toast.warning('Enter a valid cash amount greater than ₹0.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        targetProductId: targetProduct._id,
        offeredProductId: offerMode === 'PRODUCT' ? selectedProductId : null,
        cashAmount: numericCash > 0 ? numericCash : 0,
        note,
        deadline: buildDeadlinePayload(deadline),
      };
      const { data } = await api.post('/exchanges', payload);
      toast.success('Exchange proposal submitted.');
      onClose();
      navigate(`/exchanges/${data.exchange._id}`);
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
      title="Submit Exchange Proposal"
      subtitle={`Target listing: ${targetProduct?.title}`}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <img
            src={targetProduct?.images?.[0]?.url}
            alt={targetProduct?.title}
            className="h-12 w-12 rounded-md object-cover border border-slate-200 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Requested Item
            </p>
            <p className="text-sm font-bold text-slate-900 truncate">{targetProduct?.title}</p>
            <p className="text-xs font-semibold text-indigo-700 tabular-nums">
              {formatCurrency(targetProduct?.estimatedValue)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setOfferMode('PRODUCT')}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition ${
              offerMode === 'PRODUCT'
                ? 'bg-white text-indigo-800 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Listing (± Cash)
          </button>
          <button
            type="button"
            onClick={() => {
              setOfferMode('CASH_ONLY');
              setSelectedProductId('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition ${
              offerMode === 'CASH_ONLY'
                ? 'bg-white text-indigo-800 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Banknote className="h-3.5 w-3.5" />
            Cash-Only Proposal
          </button>
        </div>

        {offerMode === 'PRODUCT' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Select Offered Listing
              </label>
              <Link
                to="/listings/new"
                onClick={onClose}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Create listing
              </Link>
            </div>

            {loadingProducts ? (
              <div className="flex items-center justify-center py-6 text-slate-500 text-xs">
                <Loader2 className="h-4 w-4 animate-spin mr-2 text-indigo-700" />
                Loading available inventory...
              </div>
            ) : myProducts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                <p className="text-xs text-slate-600">
                  No available listings in your inventory.
                </p>
                <div className="mt-2 flex items-center justify-center gap-3">
                  <Link
                    to="/listings/new"
                    onClick={onClose}
                    className="text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    Publish a listing
                  </Link>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setOfferMode('CASH_ONLY')}
                    className="text-xs font-semibold text-slate-700 hover:underline"
                  >
                    Submit cash-only proposal
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {myProducts.map((item) => {
                  const active = selectedProductId === item._id;
                  return (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => setSelectedProductId(item._id)}
                      className={`flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition ${
                        active
                          ? 'border-indigo-700 bg-indigo-50/50 ring-1 ring-indigo-700'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <img
                        src={item.images?.[0]?.url}
                        alt={item.title}
                        className="h-11 w-11 rounded-md object-cover shrink-0 border border-slate-200"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 truncate">{item.title}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {item.category} • {formatCurrency(item.estimatedValue)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
            {offerMode === 'CASH_ONLY'
              ? 'Proposed Cash Amount (₹)'
              : 'Additional Cash Consideration (₹, optional)'}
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
              placeholder={offerMode === 'CASH_ONLY' ? 'e.g. 35000' : '0'}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-4 text-sm font-medium text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            />
          </div>
        </div>

        <DeadlineSelector value={deadline} onChange={setDeadline} />

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
            Proposal Note (Optional)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Specify condition details, verification preferences, or handoff logistics..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          />
        </div>

        {(selectedProduct || Number(cashAmount) > 0) && (
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-800 flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-indigo-700 shrink-0" />
            <span>
              <strong>Summary:</strong>{' '}
              {offerMode === 'PRODUCT' && selectedProduct ? selectedProduct.title : ''}
              {offerMode === 'PRODUCT' && selectedProduct && Number(cashAmount) > 0 ? ' + ' : ''}
              {Number(cashAmount) > 0 ? formatCurrency(Number(cashAmount)) + ' cash' : ''}{' '}
              <span className="text-slate-500">in exchange for</span>{' '}
              <strong>{targetProduct?.title}</strong>
            </span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-800 disabled:opacity-60 transition"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Submit Proposal
          </button>
        </div>
      </form>
    </Modal>
  );
}
