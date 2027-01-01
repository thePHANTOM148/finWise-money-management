import type { FinanceState } from '../types/finance';
import { getTodayISO } from './format';

export const BACKUP_APP_ID = 'FinWise';
const LEGACY_BACKUP_APP_ID = 'MoneyTrack';
export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupCounts {
  transactions: number;
  budgets: number;
  assets: number;
  loans: number;
  emiPayments: number;
  emergencyEvents: number;
  goals: number;
  snapshots: number;
  total: number;
}

export interface BackupPayload {
  app: typeof BACKUP_APP_ID;
  schemaVersion: number;
  exportedAt: string;
  exportedDate: string; // YYYY-MM-DD
  counts: BackupCounts;
  data: FinanceState;
}

export type BackupParseResult =
  | { ok: true; payload: BackupPayload }
  | { ok: false; error: string };

const ARRAY_KEYS: (keyof Omit<FinanceState, 'profile'>)[] = [
  'transactions',
  'budgets',
  'assets',
  'loans',
  'emiPayments',
  'emergencyEvents',
  'goals',
  'snapshots',
];

export function computeBackupCounts(state: FinanceState): BackupCounts {
  const transactions = state.transactions.length;
  const budgets = state.budgets.length;
  const assets = state.assets.length;
  const loans = state.loans.length;
  const emiPayments = state.emiPayments.length;
  const emergencyEvents = state.emergencyEvents.length;
  const goals = state.goals.length;
  const snapshots = state.snapshots.length;
  return {
    transactions,
    budgets,
    assets,
    loans,
    emiPayments,
    emergencyEvents,
    goals,
    snapshots,
    total:
      transactions +
      budgets +
      assets +
      loans +
      emiPayments +
      emergencyEvents +
      goals +
      snapshots,
  };
}

export function hasBackupableData(state: FinanceState | null): boolean {
  if (!state) return false;
  return computeBackupCounts(state).total > 0;
}

export function isDailyBackupRequired(
  state: FinanceState | null,
  todayISO: string = getTodayISO()
): boolean {
  if (!state || !hasBackupableData(state)) return false;
  return state.profile.lastBackupDate !== todayISO;
}

export function buildBackupFilename(dateISO: string = getTodayISO()): string {
  return `finwise-backup-${dateISO}.json`;
}

export function buildBackupPayload(
  state: FinanceState,
  now: Date = new Date()
): BackupPayload {
  const exportedDate = getTodayISO(now);
  const exportedAt = now.toISOString();
  const nextState: FinanceState = {
    ...state,
    profile: {
      ...state.profile,
      lastBackupDate: exportedDate,
      lastBackupAt: exportedAt,
    },
  };
  return {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    exportedDate,
    counts: computeBackupCounts(nextState),
    data: nextState,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasValidId(item: unknown): item is { id: string } {
  return isObject(item) && typeof item.id === 'string' && item.id.trim().length > 0;
}

export function parseAndValidateBackup(rawJson: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' };
  }

  if (!isObject(parsed)) {
    return { ok: false, error: 'Backup file format is invalid.' };
  }

  if (parsed.app !== BACKUP_APP_ID && parsed.app !== LEGACY_BACKUP_APP_ID) {
    return {
      ok: false,
      error: 'This file does not appear to be a FinWise backup.',
    };
  }

  if (typeof parsed.schemaVersion !== 'number' || parsed.schemaVersion > BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: 'This backup version is not supported by this app.',
    };
  }

  if (!isObject(parsed.data)) {
    return { ok: false, error: 'Backup file is missing its financial data section.' };
  }

  const data = parsed.data;
  if (!isObject(data.profile)) {
    return { ok: false, error: 'Backup file is missing profile settings.' };
  }

  for (const key of ARRAY_KEYS) {
    const arr = data[key];
    if (!Array.isArray(arr)) {
      return { ok: false, error: `Backup file is missing a valid "${key}" list.` };
    }
    for (const item of arr) {
      if (!hasValidId(item)) {
        return { ok: false, error: `Backup contains an invalid record inside "${key}".` };
      }
    }
  }

  for (const tx of data.transactions as Record<string, unknown>[]) {
    if (
      (tx.type !== 'income' &&
        tx.type !== 'expense' &&
        tx.type !== 'investment' &&
        tx.type !== 'loan_emi') ||
      typeof tx.amount !== 'number' ||
      !Number.isFinite(tx.amount) ||
      tx.amount < 0 ||
      typeof tx.date !== 'string'
    ) {
      return { ok: false, error: 'Backup contains an invalid transaction entry.' };
    }
  }

  for (const asset of data.assets as Record<string, unknown>[]) {
    if (
      typeof asset.name !== 'string' ||
      typeof asset.currentValue !== 'number' ||
      !Number.isFinite(asset.currentValue)
    ) {
      return { ok: false, error: 'Backup contains an invalid asset entry.' };
    }
  }

  for (const loan of data.loans as Record<string, unknown>[]) {
    if (
      typeof loan.name !== 'string' ||
      typeof loan.outstandingPrincipal !== 'number' ||
      !Number.isFinite(loan.outstandingPrincipal)
    ) {
      return { ok: false, error: 'Backup contains an invalid loan entry.' };
    }
  }

  const p = data.profile;
  const exportedDate =
    typeof parsed.exportedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.exportedDate)
      ? parsed.exportedDate
      : typeof p.lastBackupDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.lastBackupDate)
      ? p.lastBackupDate
      : '';
  const exportedAt =
    typeof parsed.exportedAt === 'string'
      ? parsed.exportedAt
      : typeof p.lastBackupAt === 'string'
      ? p.lastBackupAt
      : '';

  const sanitizedState: FinanceState = {
    profile: {
      ownerId: typeof p.ownerId === 'string' && p.ownerId ? p.ownerId : 'local-user',
      displayName:
        typeof p.displayName === 'string' && p.displayName.trim()
          ? p.displayName.trim().slice(0, 100)
          : 'My Ledger',
      email: typeof p.email === 'string' ? p.email.slice(0, 254) : '',
      theme: p.theme === 'dark' ? 'dark' : 'light',
      emergencyMonthsTarget:
        p.emergencyMonthsTarget === 3 ||
        p.emergencyMonthsTarget === 6 ||
        p.emergencyMonthsTarget === 12
          ? p.emergencyMonthsTarget
          : 6,
      monthlyEssentialEstimate:
        typeof p.monthlyEssentialEstimate === 'number' && Number.isFinite(p.monthlyEssentialEstimate)
          ? Math.max(0, p.monthlyEssentialEstimate)
          : 0,
      customEmergencyTarget:
        typeof p.customEmergencyTarget === 'number' && Number.isFinite(p.customEmergencyTarget)
          ? Math.max(0, p.customEmergencyTarget)
          : 0,
      budgetRolloverEnabled: Boolean(p.budgetRolloverEnabled),
      onboardingCompleted: Boolean(p.onboardingCompleted),
      lastBackupDate: exportedDate || undefined,
      lastBackupAt: exportedAt || undefined,
    },
    transactions: data.transactions as FinanceState['transactions'],
    budgets: data.budgets as FinanceState['budgets'],
    assets: data.assets as FinanceState['assets'],
    loans: data.loans as FinanceState['loans'],
    emiPayments: data.emiPayments as FinanceState['emiPayments'],
    emergencyEvents: data.emergencyEvents as FinanceState['emergencyEvents'],
    goals: data.goals as FinanceState['goals'],
    snapshots: data.snapshots as FinanceState['snapshots'],
  };

  return {
    ok: true,
    payload: {
      app: BACKUP_APP_ID,
      schemaVersion: parsed.schemaVersion,
      exportedAt: exportedAt || new Date().toISOString(),
      exportedDate: exportedDate || getTodayISO(),
      counts: computeBackupCounts(sanitizedState),
      data: sanitizedState,
    },
  };
}

export function triggerJsonDownload(filename: string, jsonText: string): void {
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
