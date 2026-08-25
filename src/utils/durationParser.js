const DURATION_REGEX = /^(\d+)\s*([mhd])$/i;

const UNIT_MULTIPLIERS_MS = {
  m: 60 * 1000,          // minutes in ms
  h: 60 * 60 * 1000,     // hours in ms
  d: 24 * 60 * 60 * 1000 // days in ms
};

const UNIT_NAMES = {
  m: 'minute',
  h: 'hour',
  d: 'day'
};

/**
 * Parses duration string like '10m', '1h', '2d'.
 * Returns { ms, seconds, humanReadable } or null if invalid.
 */
export function parseDuration(durationStr) {
  if (!durationStr || typeof durationStr !== 'string') {
    return null;
  }

  const match = durationStr.trim().match(DURATION_REGEX);
  if (!match) {
    return null;
  }

  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();

  if (isNaN(value) || value <= 0) {
    return null;
  }

  const ms = value * UNIT_MULTIPLIERS_MS[unit];
  const seconds = Math.floor(ms / 1000);
  const unitName = UNIT_NAMES[unit];
  const plural = value > 1 ? 's' : '';
  const humanReadable = `${value} ${unitName}${plural}`;

  return { ms, seconds, humanReadable };
}
