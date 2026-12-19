import { Clock, Infinity as InfinityIcon } from 'lucide-react';
import { DEADLINE_OPTIONS } from '../../utils/deadlines';

export default function DeadlineSelector({
  value,
  onChange,
  label = 'Response Deadline Policy',
  helperText = 'Specify the response window granted to the receiving party before automatic expiration.',
}) {
  const current = value || { preset: 'NO_LIMIT', customValue: 24, customUnit: 'HOURS' };

  const handlePresetClick = (preset) => {
    onChange({
      ...current,
      preset,
      customValue: current.customValue || 24,
      customUnit: current.customUnit || 'HOURS',
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 text-indigo-700" />
          {label}
        </label>
        <span className="text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md tabular-nums">
          {current.preset === 'NO_LIMIT'
            ? 'No limit'
            : current.preset === 'CUSTOM'
            ? `Custom (${current.customValue || 1} ${String(current.customUnit || 'HOURS').toLowerCase()})`
            : DEADLINE_OPTIONS.find((o) => o.preset === current.preset)?.label}
        </span>
      </div>

      {helperText && <p className="text-xs text-slate-500">{helperText}</p>}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {DEADLINE_OPTIONS.map((option) => {
          const active = current.preset === option.preset;
          return (
            <button
              key={option.preset}
              type="button"
              onClick={() => handlePresetClick(option.preset)}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'border-indigo-700 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {option.preset === 'NO_LIMIT' && <InfinityIcon className="h-3.5 w-3.5" />}
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      {current.preset === 'CUSTOM' && (
        <div className="mt-2 flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/40 p-2.5">
          <span className="text-xs font-semibold text-slate-700 shrink-0">Duration:</span>
          <input
            type="number"
            min="1"
            max="2160"
            value={current.customValue ?? ''}
            onChange={(e) =>
              onChange({
                ...current,
                preset: 'CUSTOM',
                customValue: e.target.value,
              })
            }
            className="w-24 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            placeholder="24"
          />
          <select
            value={current.customUnit || 'HOURS'}
            onChange={(e) =>
              onChange({
                ...current,
                preset: 'CUSTOM',
                customUnit: e.target.value,
              })
            }
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
            <option value="MINUTES">Minutes</option>
            <option value="HOURS">Hours</option>
            <option value="DAYS">Days</option>
          </select>
        </div>
      )}
    </div>
  );
}
