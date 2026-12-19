const COLOR_CLASSES = {
  indigo: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  violet: 'bg-violet-50 text-violet-800 border-violet-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  orange: 'bg-orange-50 text-orange-800 border-orange-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function Badge({ children, color = 'slate', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-tight ${
        COLOR_CLASSES[color] || COLOR_CLASSES.slate
      } ${className}`}
    >
      {children}
    </span>
  );
}
