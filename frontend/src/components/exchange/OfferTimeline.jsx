import { ArrowRight, Banknote, Clock, Package } from 'lucide-react';
import Badge from '../common/Badge';
import Avatar from '../common/Avatar';
import CountdownBadge from '../common/CountdownBadge';
import { OFFER_STATUS_META, formatCurrency, formatDateTime } from '../../utils/formatters';

export default function OfferTimeline({ offers = [], exchange }) {
  if (!offers || offers.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Offer Audit Trail ({offers.length} {offers.length === 1 ? 'Version' : 'Versions'})
        </h3>
      </div>

      <div className="space-y-3">
        {[...offers].reverse().map((offer) => {
          const statusMeta = OFFER_STATUS_META[offer.status] || OFFER_STATUS_META.PENDING;
          const isCurrent = exchange?.currentOffer?._id === offer._id;

          return (
            <div
              key={offer._id}
              className={`rounded-xl border p-4 transition ${
                isCurrent && offer.status === 'PENDING'
                  ? 'border-indigo-300 bg-indigo-50/30 shadow-2xs'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Avatar user={offer.proposedBy} size="sm" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        Offer v{offer.version}
                      </span>
                      <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
                      {isCurrent && (
                        <span className="text-[11px] font-semibold text-indigo-700">Current</span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Issued by <strong className="text-slate-700">{offer.proposedBy?.name}</strong>{' '}
                      • {formatDateTime(offer.createdAt)}
                    </p>
                  </div>
                </div>

                <CountdownBadge
                  expiresAt={offer.expiresAt}
                  status={offer.status}
                  deadlineLabel={offer.deadlineConfig?.label}
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs border border-slate-200/80">
                {offer.offeredProduct ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                    <Package className="h-3.5 w-3.5 text-indigo-700" />
                    {offer.offeredProduct.title}
                    <span className="text-[11px] font-normal text-slate-500 tabular-nums">
                      ({formatCurrency(offer.offeredProduct.estimatedValue)})
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <Banknote className="h-3.5 w-3.5 text-emerald-700" />
                    Cash-only proposal
                  </span>
                )}

                {offer.cashAmount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 tabular-nums">
                    + {formatCurrency(offer.cashAmount)}{' '}
                    {offer.cashDirection === 'RECIPIENT_TO_INITIATOR'
                      ? `(from ${exchange?.recipient?.name})`
                      : `(from ${exchange?.initiator?.name})`}
                  </span>
                )}

                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />

                <span className="font-semibold text-slate-800">
                  {offer.requestedProduct?.title || exchange?.targetProduct?.title}
                </span>
              </div>

              {offer.note && (
                <p className="mt-2.5 text-xs text-slate-600 bg-slate-50/70 rounded-md px-3 py-2 border border-slate-100">
                  &ldquo;{offer.note}&rdquo;
                </p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Policy: <strong>{offer.deadlineConfig?.label || 'No limit'}</strong>
                </span>
                {offer.expiresAt && (
                  <span>
                    {offer.status === 'TIMED_OUT' ? 'Expired:' : 'Deadline:'}{' '}
                    {formatDateTime(offer.expiresAt)}
                  </span>
                )}
                {offer.respondedAt && (
                  <span>Responded: {formatDateTime(offer.respondedAt)}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
