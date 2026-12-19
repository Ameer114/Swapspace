import { ApiError } from './apiError.js';

export const DEADLINE_PRESETS = {
  NO_LIMIT: { key: 'NO_LIMIT', label: 'No limit', minutes: null },
  '6H': { key: '6H', label: '6 hours', minutes: 6 * 60 },
  '12H': { key: '12H', label: '12 hours', minutes: 12 * 60 },
  '24H': { key: '24H', label: '24 hours', minutes: 24 * 60 },
  '48H': { key: '48H', label: '48 hours', minutes: 48 * 60 },
  '3D': { key: '3D', label: '3 days', minutes: 3 * 24 * 60 },
  '7D': { key: '7D', label: '7 days', minutes: 7 * 24 * 60 },
  CUSTOM: { key: 'CUSTOM', label: 'Custom duration', minutes: null },
};

export const VALID_DEADLINE_KEYS = Object.keys(DEADLINE_PRESETS);

/**
 * Normalizes and validates deadline configuration.
 * Default is always NO_LIMIT.
 */
export const resolveDeadlineConfig = (input = {}, fallbackConfig = null) => {
  const preset = input?.preset || fallbackConfig?.preset || 'NO_LIMIT';

  if (!VALID_DEADLINE_KEYS.includes(preset)) {
    throw new ApiError(400, `Invalid response deadline preset: ${preset}`, 'INVALID_DEADLINE');
  }

  if (preset === 'NO_LIMIT') {
    return {
      preset: 'NO_LIMIT',
      durationMinutes: null,
      customValue: null,
      customUnit: null,
      label: 'No limit',
      expiresAt: null,
    };
  }

  if (preset === 'CUSTOM') {
    let durationMinutes = input?.durationMinutes ?? fallbackConfig?.durationMinutes ?? null;
    let customValue = input?.customValue ?? fallbackConfig?.customValue ?? null;
    let customUnit = input?.customUnit ?? fallbackConfig?.customUnit ?? 'HOURS';

    if (customValue !== null && customValue !== undefined && customValue !== '') {
      const numericVal = Number(customValue);
      if (!Number.isFinite(numericVal) || numericVal <= 0) {
        throw new ApiError(400, 'Custom duration value must be a positive number.', 'INVALID_DEADLINE');
      }
      const unit = String(customUnit || 'HOURS').toUpperCase();
      if (!['MINUTES', 'HOURS', 'DAYS'].includes(unit)) {
        throw new ApiError(400, 'Custom duration unit must be MINUTES, HOURS, or DAYS.', 'INVALID_DEADLINE');
      }
      const multiplier = unit === 'DAYS' ? 24 * 60 : unit === 'HOURS' ? 60 : 1;
      durationMinutes = Math.round(numericVal * multiplier);
      customValue = numericVal;
      customUnit = unit;
    } else if (durationMinutes !== null && durationMinutes !== undefined) {
      const numericMin = Number(durationMinutes);
      if (!Number.isFinite(numericMin) || numericMin < 1) {
        throw new ApiError(400, 'Custom duration must be at least 1 minute.', 'INVALID_DEADLINE');
      }
      durationMinutes = Math.round(numericMin);
      customValue = durationMinutes;
      customUnit = 'MINUTES';
    } else {
      throw new ApiError(400, 'Custom duration requires a duration value.', 'INVALID_DEADLINE');
    }

    // Cap at 90 days to prevent unrealistic timestamps
    if (durationMinutes < 1 || durationMinutes > 90 * 24 * 60) {
      throw new ApiError(
        400,
        'Custom duration must be between 1 minute and 90 days.',
        'INVALID_DEADLINE'
      );
    }

    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);
    const unitLabel =
      customUnit === 'DAYS'
        ? `${customValue} day${customValue === 1 ? '' : 's'}`
        : customUnit === 'HOURS'
        ? `${customValue} hour${customValue === 1 ? '' : 's'}`
        : `${customValue} minute${customValue === 1 ? '' : 's'}`;

    return {
      preset: 'CUSTOM',
      durationMinutes,
      customValue,
      customUnit,
      label: `Custom (${unitLabel})`,
      expiresAt,
    };
  }

  const presetMeta = DEADLINE_PRESETS[preset];
  const expiresAt = new Date(Date.now() + presetMeta.minutes * 60 * 1000);
  return {
    preset,
    durationMinutes: presetMeta.minutes,
    customValue: null,
    customUnit: null,
    label: presetMeta.label,
    expiresAt,
  };
};
