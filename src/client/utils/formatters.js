/**
 * Format a number as USD currency.
 * @param {number} amount
 * @param {boolean} [compact=false] — use compact notation for large numbers
 */
export function formatCurrency(amount, compact = false) {
  if (amount == null || isNaN(amount)) return '$0';
  if (compact && Math.abs(amount) >= 1_000_000) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  }
  if (compact && Math.abs(amount) >= 1_000) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format a duration in hours into a human-readable string.
 * @param {number} hours
 */
export function formatDuration(hours) {
  if (hours == null || isNaN(hours)) return '—';
  if (hours < 1) {
    const mins = Math.round(hours * 60);
    return `${mins} min${mins !== 1 ? 's' : ''}`;
  }
  if (hours < 24) {
    return `${hours.toFixed(1)} hours`;
  }
  const days = hours / 24;
  return `${days.toFixed(1)} days`;
}

/**
 * Format a number as a percentage string.
 * @param {number} value — e.g. 0.42 or 42
 * @param {number} [decimals=1]
 * @param {boolean} [isRaw=false] — if true, value is already 0-100
 */
export function formatPercent(value, decimals = 1, isRaw = true) {
  if (value == null || isNaN(value)) return '—';
  const pct = isRaw ? value : value * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(decimals)}%`;
}

/**
 * Format a number with locale-appropriate separators.
 */
export function formatNumber(value, decimals = 0) {
  if (value == null || isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Format a date string or Date object.
 * @param {string|Date} date
 * @param {'short'|'medium'|'long'} [style='medium']
 */
export function formatDate(date, style = 'medium') {
  if (!date) return '—';
  const d = typeof date === 'string' ? new Date(date) : date;
  const options = {
    short: { month: 'short', day: 'numeric' },
    medium: { month: 'short', day: 'numeric', year: 'numeric' },
    long: { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' },
  };
  return d.toLocaleDateString('en-US', options[style]);
}

/**
 * Return a Tailwind color class based on whether a change is an improvement.
 * @param {number} change — positive means improvement by default
 * @param {boolean} [invertDirection=false] — true when lower is better (e.g. merge time)
 */
export function getChangeColor(change, invertDirection = false) {
  if (change == null || change === 0) return 'text-gray-500';
  const isGood = invertDirection ? change < 0 : change > 0;
  return isGood ? 'text-success-600' : 'text-danger-500';
}

/**
 * Return a Tailwind bg color class for badges.
 */
export function getChangeBgColor(change, invertDirection = false) {
  if (change == null || change === 0) return 'bg-gray-100 text-gray-600';
  const isGood = invertDirection ? change < 0 : change > 0;
  return isGood ? 'bg-success-50 text-success-700' : 'bg-danger-50 text-danger-600';
}

/**
 * Return an arrow character for the given change direction.
 */
export function getChangeIcon(change, invertDirection = false) {
  if (change == null || change === 0) return '→';
  const isGood = invertDirection ? change < 0 : change > 0;
  return isGood ? '↑' : '↓';
}
