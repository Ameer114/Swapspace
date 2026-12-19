import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Eye, Loader2, Package, Plus, Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { useToast } from '../context/ToastContext';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import {
  CONDITION_LABELS,
  PRODUCT_STATUS_META,
  formatCurrency,
  formatRelativeTime,
} from '../utils/formatters';

const STATUS_TABS = ['ALL', 'AVAILABLE', 'RESERVED', 'EXCHANGED', 'ARCHIVED'];

export default function MyListingsPage() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ALL');
  const [deletingId, setDeletingId] = useState(null);

  const fetchMine = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/products/mine?status=${activeTab}`);
      setProducts(data.products || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchMine();
  }, [fetchMine]);

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete or archive "${product.title}"?`)) return;
    setDeletingId(product._id);
    try {
      const { data } = await api.delete(`/products/${product._id}`);
      toast.success(data.message || 'Listing removed.');
      fetchMine();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-700">
            Asset Management
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">My Inventory &amp; Listings</h1>
          <p className="mt-1 text-xs text-slate-500">
            Manage published listings, active reservations, and completed exchange records.
          </p>
        </div>

        <Link
          to="/listings/new"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-800 transition"
        >
          <Plus className="h-3.5 w-3.5" /> Publish Listing
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === tab
                ? 'bg-indigo-700 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab === 'ALL' ? 'All Listings' : PRODUCT_STATUS_META[tab]?.label || tab}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-700" />
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No listings in this category"
            description="Publish a product listing with photographs and valuation to receive exchange proposals."
            actionLabel="Publish Listing"
            actionTo="/listings/new"
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => {
              const statusMeta =
                PRODUCT_STATUS_META[product.status] || PRODUCT_STATUS_META.AVAILABLE;
              const locked = product.status === 'RESERVED' || product.status === 'EXCHANGED';

              return (
                <div
                  key={product._id}
                  className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
                >
                  <div className="flex gap-4 p-4">
                    <img
                      src={product.images?.[0]?.url}
                      alt={product.title}
                      className="h-20 w-20 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-900 truncate">
                        {product.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {product.category} • {CONDITION_LABELS[product.condition]}
                      </p>
                      <p className="mt-1.5 text-xs font-bold text-indigo-700 tabular-nums">
                        {formatCurrency(product.estimatedValue)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs">
                    <span className="text-[11px] text-slate-500">
                      Updated {formatRelativeTime(product.updatedAt)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`/products/${product._id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="h-3 w-3" /> View
                      </Link>
                      {!locked && (
                        <>
                          <Link
                            to={`/listings/${product._id}/edit`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3 w-3" /> Edit
                          </Link>
                          <button
                            type="button"
                            disabled={deletingId === product._id}
                            onClick={() => handleDelete(product)}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
