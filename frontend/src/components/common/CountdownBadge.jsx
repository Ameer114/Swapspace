import { useEffect, useState } from 'react';
import { Clock, Infinity as InfinityIcon } from 'lucide-react';
import { formatRemainingTime } from '../../utils/deadlines';

export default function CountdownBadge({ expiresAt, status, deadlineLabel }) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!expiresAt || status !== 'PENDING') return;
    const msLeft = new Date(expiresAt).getTime() - Date.now();
    if (msLeft <= 0) return;
    const interval = setInterval(() => setTick((t) => t + 1), msLeft < 3600 * 1000 ? 1000 : 15000);
    return () => clearInterval(interval);
  }, [expiresAt, status]);

  if (!expiresAt) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
        <InfinityIcon className="h-3 w-3 text-slate-500" />
        {deadlineLabel || 'No limit'}
      </span>
    );
  }

  const remaining = formatRemainingTime(expiresAt);
  const isExpired = remaining === 'Expired' || status === 'TIMED_OUT';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
        isExpired
          ? 'bg-orange-50 text-orange-800 border-orange-200'
          : 'bg-indigo-50 text-indigo-800 border-indigo-200'
      }`}
    >
      <Clock className="h-3 w-3" />
      {status === 'PENDING' ? remaining : deadlineLabel || 'Timed deadline'}
    </span>
  );
}
