export const DEADLINE_OPTIONS = [
  { preset: 'NO_LIMIT', label: 'No limit', description: 'Offer never automatically expires (Default)' },
  { preset: '6H', label: '6 hours', description: 'Fast response window' },
  { preset: '12H', label: '12 hours', description: 'Half-day response window' },
  { preset: '24H', label: '24 hours', description: '1 day to respond' },
  { preset: '48H', label: '48 hours', description: '2 days to respond' },
  { preset: '3D', label: '3 days', description: '72 hours to respond' },
  { preset: '7D', label: '7 days', description: '1 week to respond' },
  { preset: 'CUSTOM', label: 'Custom duration', description: 'Specify exact minutes, hours, or days' },
];

export const DEFAULT_DEADLINE_STATE = {
  preset: 'NO_LIMIT',
  customValue: 24,
  customUnit: 'HOURS',
};

export const normalizeDeadlineState = (config) => {
  if (!config || !config.preset) {
    return { ...DEFAULT_DEADLINE_STATE };
  }
  return {
    preset: config.preset,
    customValue: config.customValue || 24,
    customUnit: config.customUnit || 'HOURS',
  };
};

export const buildDeadlinePayload = (state) => {
  if (!state || state.preset === 'NO_LIMIT') {
    return { preset: 'NO_LIMIT' };
  }
  if (state.preset === 'CUSTOM') {
    return {
      preset: 'CUSTOM',
      customValue: Number(state.customValue) || 1,
      customUnit: state.customUnit || 'HOURS',
    };
  }
  return { preset: state.preset };
};

export const formatRemainingTime = (expiresAt) => {
  if (!expiresAt) return 'No time limit';
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  if (minutes > 0) return `${minutes}m ${seconds}s left`;
  return `${seconds}s left`;
};
