import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageSearch, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ProductCard from '../components/common/ProductCard';
import EmptyState from '../components/common/EmptyState';
import { CONDITION_LABELS, PRODUCT_CATEGORIES } from '../utils/formatters';

export default function ExplorePage() {
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [showFilters, setShowFilters] = useState(false);

  const [filters, setFilters] = useState({
    search: '',
    category: 'ALL',
    condition: 'ALL',
    minValue: '',
    maxValue: '',
    location: '',
    sort: 'newest',
    excludeMine: true,
    page: 1,
  });

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.search.trim()) params.set('search', filters.search.trim());
      if (filters.category !== 'ALL') params.set('category', filters.category);
      if (filters.condition !== 'ALL') params.set('condition', filters.condition);
      if (filters.minValue !== '') params.set('minValue', filters.minValue);
      if (filters.maxValue !== '') params.set('maxValue', filters.maxValue);
      if (filters.location.trim()) params.set('location', filters.location.trim());
      params.set('sort', filters.sort);
      params.set('status', 'AVAILABLE');
      if (isAuthenticated && filters.excludeMine) params.set('excludeMine', 'true');
      params.set('page', String(filters.page));
      params.set('limit', '12');

      const { data } = await api.get(`/products?${params.toString()}`);
      setProducts(data.products || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters, isAuthenticated]);

  useEffect(() => {
    const timer = setTimeout(fetchProducts, 220);
    return () => clearTimeout(timer);
  }, [fetchProducts]);

  const resetFilters = () => {
    setFilters({
      search: '',
      category: 'ALL',
      condition: 'ALL',
      minValue: '',
      maxValue: '',
      location: '',
      sort: 'newest',
      excludeMine: true,
      page: 1,
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-700">
            Marketplace Directory
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Available Listings
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Browse verified items open for direct product or product-plus-cash exchange proposals.
          </p>
        </div>

        {isAuthenticated && (
          <Link
            to="/listings/new"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-800 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Publish Listing
          </Link>
        )}
      </div>

      {/* Filter Bar */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
              placeholder="Search by title, category, location, or preferred swap..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value, page: 1 }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-600 focus:outline-none"
            >
              <option value="ALL">All Categories</option>
              {PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={filters.sort}
              onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value, page: 1 }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-600 focus:outline-none"
            >
              <option value="newest">Sort: Newest</option>
              <option value="oldest">Sort: Oldest</option>
              <option value="value_desc">Valuation: High to Low</option>
              <option value="value_asc">Valuation: Low to High</option>
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                showFilters
                  ? 'border-indigo-700 bg-indigo-50 text-indigo-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Refine
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Condition
              </label>
              <select
                value={filters.condition}
                onChange={(e) => setFilters((f) => ({ ...f, condition: e.target.value, page: 1 }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
              >
                <option value="ALL">Any condition</option>
                {Object.entries(CONDITION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Min Valuation (₹)
              </label>
              <input
                type="number"
                min="0"
                value={filters.minValue}
                onChange={(e) => setFilters((f) => ({ ...f, minValue: e.target.value, page: 1 }))}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Max Valuation (₹)
              </label>
              <input
                type="number"
                min="0"
                value={filters.maxValue}
                onChange={(e) => setFilters((f) => ({ ...f, maxValue: e.target.value, page: 1 }))}
                placeholder="100000"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Location
              </label>
              <input
                type="text"
                value={filters.location}
                onChange={(e) => setFilters((f) => ({ ...f, location: e.target.value, page: 1 }))}
                placeholder="e.g. Mumbai"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div className="flex flex-col justify-end gap-2">
              {isAuthenticated && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.excludeMine}
                    onChange={(e) =>
                      setFilters((f) => ({ ...f, excludeMine: e.target.checked, page: 1 }))
                    }
                    className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
                  />
                  Exclude my listings
                </label>
              )}
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between text-xs text-slate-500 tabular-nums">
        <span>
          Displaying <strong>{products.length}</strong> of <strong>{pagination.total}</strong>{' '}
          available listing{pagination.total === 1 ? '' : 's'}
        </span>
      </div>

      {/* Product Grid */}
      <div className="mt-4">
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-76 rounded-xl border border-slate-200 bg-white p-4 animate-pulse"
              >
                <div className="h-40 rounded-lg bg-slate-200" />
                <div className="mt-4 h-4 w-2/3 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-full rounded bg-slate-100" />
                <div className="mt-6 h-4 w-1/3 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="No matching listings found"
            description="Adjust your search criteria or valuation filters to view additional listings."
            actionLabel={isAuthenticated ? 'Publish Listing' : 'Reset Filters'}
            actionTo={isAuthenticated ? '/listings/new' : undefined}
            onAction={isAuthenticated ? undefined : resetFilters}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
            className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="px-3 text-xs font-medium text-slate-600 tabular-nums">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
            className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
