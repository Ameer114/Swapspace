import { getInitials } from '../../utils/formatters';

const SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
  xl: 'h-20 w-20 text-xl',
};

export default function Avatar({ user, size = 'md', className = '' }) {
  const sizeClass = SIZES[size] || SIZES.md;
  const avatarUrl = user?.avatar?.url;

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={user?.name || 'User'}
        className={`${sizeClass} rounded-full object-cover ring-1 ring-slate-200 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-indigo-700 text-white font-semibold flex items-center justify-center ring-1 ring-indigo-800/20 shrink-0 ${className}`}
    >
      {getInitials(user?.name)}
    </div>
  );
}
