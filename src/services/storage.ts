import type { FinanceState } from '../types/finance';
import { buildEmptyFinanceState } from '../utils/sampleData';

const LOCAL_STORAGE_KEY = 'finwise_local_v1';
const LEGACY_KEYS = ['moneytrack_local_v1', 'moneytrack_preview_v1'] as const;

export const LOCAL_OWNER_ID = 'local-user';

export function loadLocalFinanceState(): FinanceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FinanceState;
      if (parsed && typeof parsed === 'object' && parsed.profile && Array.isArray(parsed.transactions)) {
        return normalizeLocalState(parsed);
      }
    }

    // One-time migration from earlier keys so no local entries are lost
    for (const legacyKey of LEGACY_KEYS) {
      const legacyRaw = localStorage.getItem(legacyKey);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as FinanceState;
        if (parsed && typeof parsed === 'object' && parsed.profile && Array.isArray(parsed.transactions)) {
          const migrated = normalizeLocalState(parsed);
          saveLocalFinanceState(migrated);
          return migrated;
        }
      }
    }
  } catch {
    // Fall back to empty ledger if storage is inaccessible or corrupted
  }

  return buildEmptyFinanceState(LOCAL_OWNER_ID, 'Personal Ledger', '');
}

function normalizeLocalState(raw: FinanceState): FinanceState {
  return {
    profile: {
      ownerId: raw.profile.ownerId || LOCAL_OWNER_ID,
      displayName: raw.profile.displayName || 'Personal Ledger',
      email: raw.profile.email || '',
      theme: raw.profile.theme === 'dark' ? 'dark' : 'light',
      emergencyMonthsTarget:
        raw.profile.emergencyMonthsTarget === 3 ||
        raw.profile.emergencyMonthsTarget === 6 ||
        raw.profile.emergencyMonthsTarget === 12
          ? raw.profile.emergencyMonthsTarget
          : 6,
      monthlyEssentialEstimate: Number.isFinite(raw.profile.monthlyEssentialEstimate)
        ? raw.profile.monthlyEssentialEstimate
        : 0,
      customEmergencyTarget: Number.isFinite(raw.profile.customEmergencyTarget)
        ? raw.profile.customEmergencyTarget
        : 0,
      budgetRolloverEnabled: Boolean(raw.profile.budgetRolloverEnabled),
      onboardingCompleted: Boolean(raw.profile.onboardingCompleted),
      lastBackupDate: raw.profile.lastBackupDate,
      lastBackupAt: raw.profile.lastBackupAt,
    },
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    budgets: Array.isArray(raw.budgets) ? raw.budgets : [],
    assets: Array.isArray(raw.assets) ? raw.assets : [],
    loans: Array.isArray(raw.loans) ? raw.loans : [],
    emiPayments: Array.isArray(raw.emiPayments) ? raw.emiPayments : [],
    emergencyEvents: Array.isArray(raw.emergencyEvents) ? raw.emergencyEvents : [],
    goals: Array.isArray(raw.goals) ? raw.goals : [],
    snapshots: Array.isArray(raw.snapshots) ? raw.snapshots : [],
  };
}

export function saveLocalFinanceState(state: FinanceState): boolean {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalFinanceState(): void {
  try {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    for (const legacyKey of LEGACY_KEYS) {
      localStorage.removeItem(legacyKey);
    }
  } catch {
    // ignore storage errors in restricted browsing modes
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      return false;
    }
    const already = await navigator.storage.persisted?.();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
