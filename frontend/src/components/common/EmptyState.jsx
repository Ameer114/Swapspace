import { Link } from 'react-router-dom';

export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-2xs">
      {Icon && (
        <div className="mx-auto mb-3.5 flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-indigo-700">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
      {description && <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 leading-relaxed">{description}</p>}
      {(actionLabel && (actionTo || onAction)) && (
        <div className="mt-5">
          {actionTo ? (
            <Link
              to={actionTo}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-800 transition"
            >
              {actionLabel}
            </Link>
          ) : (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-800 transition"
            >
              {actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
