export const formatCurrency = (amount) => {
  if (amount === null || amount === undefined || amount === '') return 'Value unlisted';
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'Value unlisted';
  return `₹${num.toLocaleString('en-IN')}`;
};

export const CONDITION_LABELS = {
  NEW: 'Brand New',
  LIKE_NEW: 'Like New',
  GOOD: 'Good',
  FAIR: 'Fair',
  FOR_PARTS: 'For Parts',
};

export const PRODUCT_STATUS_META = {
  AVAILABLE: { label: 'Available', color: 'emerald' },
  RESERVED: { label: 'Reserved', color: 'amber' },
  EXCHANGED: { label: 'Exchanged', color: 'indigo' },
  ARCHIVED: { label: 'Archived', color: 'slate' },
};

export const EXCHANGE_STATUS_META = {
  PENDING: { label: 'Pending Response', color: 'amber' },
  ACCEPTED: { label: 'Accepted (Reserved)', color: 'indigo' },
  REJECTED: { label: 'Rejected', color: 'rose' },
  TIMED_OUT: { label: 'Timed Out', color: 'orange' },
  COMPLETED: { label: 'Completed', color: 'emerald' },
  CANCELLED: { label: 'Cancelled', color: 'slate' },
};

export const OFFER_STATUS_META = {
  PENDING: { label: 'Pending', color: 'amber' },
  ACCEPTED: { label: 'Accepted', color: 'emerald' },
  REJECTED: { label: 'Rejected', color: 'rose' },
  COUNTERED: { label: 'Countered', color: 'violet' },
  TIMED_OUT: { label: 'Timed Out', color: 'orange' },
  CANCELLED: { label: 'Withdrawn', color: 'slate' },
};

export const PRODUCT_CATEGORIES = [
  'Electronics',
  'Laptops & Computers',
  'Phones & Tablets',
  'Audio & Cameras',
  'Gaming',
  'Furniture & Home',
  'Fashion & Accessories',
  'Books & Media',
  'Sports & Outdoors',
  'Vehicles & Mobility',
  'Musical Instruments',
  'Collectibles & Other',
];

export const formatRelativeTime = (dateInput) => {
  if (!dateInput) return '';
  const diffMs = Date.now() - new Date(dateInput).getTime();
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateInput).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const formatDateTime = (dateInput) => {
  if (!dateInput) return '';
  return new Date(dateInput).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const getInitials = (name = '') => {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';
};
