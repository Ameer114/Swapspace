import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  Calendar,
  Edit3,
  Loader2,
  MapPin,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import ProposeExchangeModal from '../components/exchange/ProposeExchangeModal';
import {
  CONDITION_LABELS,
  PRODUCT_STATUS_META,
  formatCurrency,
  formatDateTime,
} from '../utils/formatters';

export default function ProductDetailsPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [existingExchange, setExistingExchange] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/products/${id}`);
        setProduct(data.product);
        setExistingExchange(data.existingActiveExchange || null);
        setActiveImageIdx(0);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Listing not found.'));
        navigate('/explore');
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-700" />
      </div>
    );
  }

  if (!product) return null;

  const isOwner = user && String(product.owner?._id) === String(user._id);
  const statusMeta = PRODUCT_STATUS_META[product.status] || PRODUCT_STATUS_META.AVAILABLE;
  const activeImage = product.images?.[activeImageIdx]?.url || product.images?.[0]?.url;

  const handleProposeClick = () => {
    if (!isAuthenticated) {
      toast.info('Please sign in to submit an exchange proposal.');
      navigate('/login', { state: { from: { pathname: `/products/${id}` } } });
      return;
    }
    setModalOpen(true);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition mb-5"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Directory
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            {activeImage ? (
              <img
                src={activeImage}
                alt={product.title}
                className="h-full w-full object-contain bg-slate-100"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No image available
              </div>
            )}
          </div>

          {product.images?.length > 1 && (
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-2.5">
              {product.images.map((img, idx) => (
                <button
                  key={img.publicId || img.url || idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-square overflow-hidden rounded-lg border-2 transition ${
                    activeImageIdx === idx
                      ? 'border-indigo-700 ring-2 ring-indigo-700/15'
                      : 'border-slate-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={img.url} alt={`Thumb ${idx + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Listing Details Panel */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
              <Badge color="indigo">{product.category}</Badge>
              <Badge color="slate">{CONDITION_LABELS[product.condition] || product.condition}</Badge>
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">{product.title}</h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                {product.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {product.location}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Published {formatDateTime(product.createdAt)}
                </span>
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Estimated Valuation
                </p>
                <p className="mt-0.5 text-2xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(product.estimatedValue)}
                </p>
              </div>
              <Tag className="h-5 w-5 text-indigo-700" />
            </div>

            {product.preferredSwapFor && (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-800 flex items-center gap-1.5">
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Preferred Exchange Consideration
                </p>
                <p className="mt-1 text-xs font-medium text-slate-800">{product.preferredSwapFor}</p>
              </div>
            )}

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Description &amp; Specifications
              </h2>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {product.description}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100">
              {isOwner ? (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  {product.status !== 'EXCHANGED' && product.status !== 'RESERVED' ? (
                    <Link
                      to={`/listings/${product._id}/edit`}
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-800 transition"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit Listing
                    </Link>
                  ) : (
                    <div className="w-full rounded-lg bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-medium text-amber-800 text-center">
                      This listing is currently {product.status.toLowerCase()}.
                    </div>
                  )}
                  <Link
                    to="/exchanges"
                    className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    Manage Exchanges
                  </Link>
                </div>
              ) : existingExchange ? (
                <Link
                  to={`/exchanges/${existingExchange._id}`}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-800 transition"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  Open Active Exchange ({existingExchange.status})
                </Link>
              ) : product.status === 'AVAILABLE' ? (
                <button
                  type="button"
                  onClick={handleProposeClick}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-5 py-3 text-sm font-semibold text-white shadow-2xs hover:bg-indigo-800 transition"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  Propose Exchange
                </button>
              ) : (
                <div className="rounded-lg bg-slate-100 border border-slate-200 px-4 py-2.5 text-center text-xs font-semibold text-slate-600">
                  Listing status: {product.status.toLowerCase()} — unavailable for new proposals.
                </div>
              )}
            </div>
          </div>

          {product.owner && (
            <Link
              to={`/users/${product.owner._id}`}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-indigo-300 transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar user={product.owner} size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{product.owner.name}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {product.owner.location && <span>{product.owner.location}</span>}
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {product.owner.completedSwapsCount || 0} completed swaps
                    </span>
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-indigo-700 shrink-0">View profile →</span>
            </Link>
          )}
        </div>
      </div>

      <ProposeExchangeModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        targetProduct={product}
      />
    </div>
  );
}
