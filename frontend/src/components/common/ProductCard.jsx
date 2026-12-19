import { Link } from 'react-router-dom';
import { MapPin, ArrowLeftRight } from 'lucide-react';
import Badge from './Badge';
import Avatar from './Avatar';
import { CONDITION_LABELS, PRODUCT_STATUS_META, formatCurrency } from '../../utils/formatters';

export default function ProductCard({ product }) {
  const coverImage = product.images?.[0]?.url;
  const statusMeta = PRODUCT_STATUS_META[product.status] || PRODUCT_STATUS_META.AVAILABLE;

  return (
    <Link
      to={`/products/${product._id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs transition duration-150 hover:border-indigo-300 hover:shadow-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 border-b border-slate-100">
        {coverImage ? (
          <img
            src={coverImage}
            alt={product.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-slate-400 text-xs font-medium">
            No image available
          </div>
        )}

        <div className="absolute top-2.5 left-2.5">
          <Badge color={statusMeta.color} className="shadow-2xs">
            {statusMeta.label}
          </Badge>
        </div>

        <div className="absolute top-2.5 right-2.5">
          <span className="rounded-md bg-slate-900/80 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
            {CONDITION_LABELS[product.condition] || product.condition}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="font-semibold uppercase tracking-wider text-indigo-700 truncate">
            {product.category}
          </span>
          {product.location && (
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
              {product.location}
            </span>
          )}
        </div>

        <h3 className="mt-1.5 text-sm font-bold text-slate-900 line-clamp-1 group-hover:text-indigo-700 transition-colors">
          {product.title}
        </h3>

        <p className="mt-1 text-xs text-slate-500 line-clamp-2 flex-1 leading-relaxed">
          {product.description}
        </p>

        {product.preferredSwapFor && (
          <div className="mt-3 flex items-center gap-1.5 rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 border border-slate-200/80">
            <ArrowLeftRight className="h-3 w-3 text-indigo-600 shrink-0" />
            <span className="truncate">
              <strong className="font-semibold text-slate-700">Seeking:</strong> {product.preferredSwapFor}
            </span>
          </div>
        )}

        <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
              Est. Valuation
            </p>
            <p className="text-sm font-bold text-slate-900 tabular-nums">
              {formatCurrency(product.estimatedValue)}
            </p>
          </div>

          {product.owner && (
            <div className="flex items-center gap-2 min-w-0">
              <Avatar user={product.owner} size="xs" />
              <span className="text-xs font-medium text-slate-700 truncate max-w-[110px]">
                {product.owner.name}
              </span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
