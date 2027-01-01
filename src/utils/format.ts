const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrCompactFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 1,
});

export function formatINR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return inrFormatter.format(Math.round(safe));
}

export function formatINRCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}₹${inrCompactFormatter.format(abs / 10000000)} Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${inrCompactFormatter.format(abs / 100000)} L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${inrCompactFormatter.format(abs / 1000)}k`;
  }
  return formatINR(value);
}

export function formatPercent(value: number, digits = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(digits)}%`;
}

export function getCurrentYearMonth(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTodayISO(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatYearMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  if (!y || !m) return yearMonth;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function formatDateDisplay(iso: string): string {
  if (!iso || iso.length < 10) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getPreviousYearMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const dt = new Date(y, m - 2, 1);
  return getCurrentYearMonth(dt);
}

export function addMonthsToYearMonth(yearMonth: string, offset: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const dt = new Date(y, m - 1 + offset, 1);
  return getCurrentYearMonth(dt);
}

function clampDay(year: number, monthIndex0: number, day: number): number {
  const lastDay = new Date(year, monthIndex0 + 1, 0).getDate();
  return Math.max(1, Math.min(lastDay, day));
}

export function computeNextDueDate(dueDay: number, fromDate: Date = new Date()): string {
  const safeDue = Math.max(1, Math.min(31, Math.round(dueDay || 1)));
  const y = fromDate.getFullYear();
  const m = fromDate.getMonth();
  const thisMonthDay = clampDay(y, m, safeDue);
  const candidate = new Date(y, m, thisMonthDay);
  const todayMidnight = new Date(y, m, fromDate.getDate());
  if (candidate >= todayMidnight) {
    return getTodayISO(candidate);
  }
  const nextMonth = new Date(y, m + 1, 1);
  return getTodayISO(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), clampDay(nextMonth.getFullYear(), nextMonth.getMonth(), safeDue)));
}

export function advanceDateByMonths(isoDate: string, months: number, preferredDay?: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : getTodayISO();
  const [y, m, d] = base.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const dayToUse = preferredDay && preferredDay >= 1 ? Math.min(31, Math.round(preferredDay)) : d;
  return getTodayISO(
    new Date(target.getFullYear(), target.getMonth(), clampDay(target.getFullYear(), target.getMonth(), dayToUse))
  );
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}-${Date.now()}-${rand}`);
}

export function validatePositiveAmount(raw: string, label = 'Amount'): number | string {
  const num = Number(raw);
  if (!raw.trim() || !Number.isFinite(num) || num <= 0) {
    return `${label} must be greater than zero.`;
  }
  if (num > 100000000000) {
    return `${label} exceeds the maximum supported value.`;
  }
  return Math.round(num * 100) / 100;
}

export function validateNonNegativeAmount(raw: string, label = 'Amount'): number | string {
  if (!raw.trim()) return 0;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    return `${label} cannot be negative.`;
  }
  if (num > 100000000000) {
    return `${label} exceeds the maximum supported value.`;
  }
  return Math.round(num * 100) / 100;
}
