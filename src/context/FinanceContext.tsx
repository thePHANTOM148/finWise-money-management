import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearLocalFinanceState,
  loadLocalFinanceState,
  LOCAL_OWNER_ID,
  requestPersistentStorage,
  saveLocalFinanceState,
} from '../services/storage';
import type {
  AssetRecord,
  BudgetRecord,
  EmergencyEventRecord,
  EmiPaymentRecord,
  FinanceState,
  GoalRecord,
  LoanRecord,
  NavSection,
  SnapshotRecord,
  TransactionRecord,
  UserProfile,
} from '../types/finance';
import { buildEmptyFinanceState, buildSampleFinanceState } from '../utils/sampleData';
import { generateId, getCurrentYearMonth, getTodayISO } from '../utils/format';
import {
  calculateAssetTotals,
  calculateEmergencyBalance,
  calculateLiabilityTotals,
  calculateMonthlyTotals,
} from '../utils/calculations';
import {
  buildBackupFilename,
  buildBackupPayload,
  hasBackupableData,
  isDailyBackupRequired,
  triggerJsonDownload,
} from '../utils/backup';

interface FinanceContextValue {
  ready: boolean;
  state: FinanceState;
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  selectedYearMonth: string;
  setSelectedYearMonth: (ym: string) => void;
  hasSampleData: boolean;
  hasAnyData: boolean;
  backupRequiredToday: boolean;
  backedUpToday: boolean;
  lastBackupDate: string | undefined;
  lastBackupAt: string | undefined;
  storagePersisted: boolean;
  storageError: string;
  toast: string;
  dismissToast: () => void;
  exportBackupNow: () => void;
  importBackupState: (nextState: FinanceState) => void;
  clearAllLocalData: () => void;
  loadSampleData: () => Promise<void>;
  removeSampleData: () => Promise<void>;
  toggleTheme: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  saveTransaction: (tx: Omit<TransactionRecord, 'ownerId'>, isNew: boolean) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  saveBudget: (budget: Omit<BudgetRecord, 'ownerId'>, isNew: boolean) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  saveAsset: (asset: Omit<AssetRecord, 'ownerId'>, isNew: boolean) => Promise<void>;
  deleteAsset: (id: string) => Promise<void>;
  saveLoan: (loan: Omit<LoanRecord, 'ownerId'>, isNew: boolean) => Promise<void>;
  deleteLoan: (id: string) => Promise<void>;
  recordEmiPayment: (
    payment: Omit<EmiPaymentRecord, 'ownerId'>,
    updatedLoan: LoanRecord
  ) => Promise<void>;
  deleteEmiPayment: (id: string) => Promise<void>;
  saveEmergencyEvent: (ev: Omit<EmergencyEventRecord, 'ownerId'>, isNew: boolean) => Promise<void>;
  deleteEmergencyEvent: (id: string) => Promise<void>;
  saveGoal: (goal: Omit<GoalRecord, 'ownerId'>, isNew: boolean) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  captureCurrentSnapshot: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function initLocalState(): FinanceState {
  return loadLocalFinanceState();
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FinanceState>(() => initLocalState());
  const [ready] = useState(true);
  const [todayISO, setTodayISO] = useState<string>(() => getTodayISO());
  // Gate arms on load when existing data has not been backed up today, and re-arms on day rollover.
  const [backupGateArmed, setBackupGateArmed] = useState<boolean>(() =>
    isDailyBackupRequired(initLocalState(), getTodayISO())
  );
  const [storagePersisted, setStoragePersisted] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedYearMonth, setSelectedYearMonth] = useState<string>(getCurrentYearMonth());
  const [toast, setToast] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('finwise_theme') ?? localStorage.getItem('moneytrack_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return initLocalState().profile.theme;
  });

  const lastCheckedDayRef = useRef<string>(todayISO);
  const stateRef = useRef<FinanceState>(state);
  stateRef.current = state;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3400);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('finwise_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    requestPersistentStorage().then((ok) => {
      setStoragePersisted(ok);
    });
  }, []);

  // Re-check date rollover when user returns to tab or midnight passes
  useEffect(() => {
    const checkDayRollover = () => {
      const nowDay = getTodayISO();
      if (nowDay !== lastCheckedDayRef.current) {
        lastCheckedDayRef.current = nowDay;
        setTodayISO(nowDay);
        if (isDailyBackupRequired(stateRef.current, nowDay)) {
          setBackupGateArmed(true);
        }
      }
    };
    window.addEventListener('focus', checkDayRollover);
    document.addEventListener('visibilitychange', checkDayRollover);
    const timer = window.setInterval(checkDayRollover, 60_000);
    return () => {
      window.removeEventListener('focus', checkDayRollover);
      document.removeEventListener('visibilitychange', checkDayRollover);
      window.clearInterval(timer);
    };
  }, []);

  const commitLocal = useCallback((updater: (prev: FinanceState) => FinanceState) => {
    setState((prev) => {
      const next = updater(prev);
      const saved = saveLocalFinanceState(next);
      if (!saved) {
        setStorageError('Browser storage is full or blocked. Export a JSON backup right away.');
      } else {
        setStorageError('');
      }
      return next;
    });
  }, []);

  const ownerId = state.profile.ownerId || LOCAL_OWNER_ID;

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      commitLocal((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
      if (patch.theme) setTheme(patch.theme);
    },
    [commitLocal]
  );

  const toggleTheme = useCallback(async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    commitLocal((prev) => ({
      ...prev,
      profile: { ...prev.profile, theme: next },
    }));
  }, [theme, commitLocal]);

  const makeCrud = useCallback(
    <T extends { id: string; ownerId: string }>(
      subcollection: keyof Omit<FinanceState, 'profile'>,
      label: string
    ) => ({
      save: async (item: Omit<T, 'ownerId'>, isNew: boolean) => {
        const record = { ...item, ownerId } as T;
        commitLocal((prev) => {
          const list = prev[subcollection] as unknown as T[];
          const nextList = isNew
            ? [record, ...list]
            : list.map((entry) => (entry.id === record.id ? record : entry));
          return { ...prev, [subcollection]: nextList };
        });
        showToast(`${label} ${isNew ? 'added' : 'updated'}`);
      },
      remove: async (id: string) => {
        commitLocal((prev) => {
          const list = prev[subcollection] as unknown as T[];
          return { ...prev, [subcollection]: list.filter((entry) => entry.id !== id) };
        });
        showToast(`${label} deleted`);
      },
    }),
    [ownerId, commitLocal, showToast]
  );

  const txCrud = useMemo(() => makeCrud<TransactionRecord>('transactions', 'Transaction'), [makeCrud]);
  const budgetCrud = useMemo(() => makeCrud<BudgetRecord>('budgets', 'Budget'), [makeCrud]);
  const assetCrud = useMemo(() => makeCrud<AssetRecord>('assets', 'Asset'), [makeCrud]);
  const loanCrud = useMemo(() => makeCrud<LoanRecord>('loans', 'Loan'), [makeCrud]);
  const emiCrud = useMemo(() => makeCrud<EmiPaymentRecord>('emiPayments', 'EMI payment'), [makeCrud]);
  const efCrud = useMemo(
    () => makeCrud<EmergencyEventRecord>('emergencyEvents', 'Emergency fund entry'),
    [makeCrud]
  );
  const goalCrud = useMemo(() => makeCrud<GoalRecord>('goals', 'Goal'), [makeCrud]);

  const recordEmiPayment = useCallback(
    async (payment: Omit<EmiPaymentRecord, 'ownerId'>, updatedLoan: LoanRecord) => {
      const paymentRecord: EmiPaymentRecord = { ...payment, ownerId };
      commitLocal((prev) => ({
        ...prev,
        loans: prev.loans.map((l) => (l.id === updatedLoan.id ? updatedLoan : l)),
        emiPayments: [paymentRecord, ...prev.emiPayments],
      }));
      showToast(payment.paymentType === 'prepayment' ? 'Prepayment recorded' : 'EMI marked as paid');
    },
    [ownerId, commitLocal, showToast]
  );

  const deleteLoan = useCallback(
    async (id: string) => {
      commitLocal((prev) => ({
        ...prev,
        loans: prev.loans.filter((l) => l.id !== id),
        emiPayments: prev.emiPayments.filter((p) => p.loanId !== id),
      }));
      showToast('Loan and linked payment history deleted');
    },
    [commitLocal, showToast]
  );

  const captureCurrentSnapshot = useCallback(async () => {
    const current = stateRef.current;
    const ym = selectedYearMonth;
    const monthly = calculateMonthlyTotals(current.transactions, ym);
    const efBal = calculateEmergencyBalance(current.emergencyEvents);
    const assetTotals = calculateAssetTotals(current.assets, efBal);
    const liab = calculateLiabilityTotals(current.loans);
    const existing = current.snapshots.find((s) => s.yearMonth === ym);
    const snap: SnapshotRecord = {
      id: existing?.id ?? generateId(`sn-${ym}`),
      ownerId,
      yearMonth: ym,
      totalAssets: Math.round(assetTotals.totalAssets),
      totalLiabilities: Math.round(liab.totalOutstanding),
      netWorth: Math.round(assetTotals.totalAssets - liab.totalOutstanding),
      income: Math.round(monthly.income),
      expenses: Math.round(monthly.expenses),
      savings: Math.round(monthly.savings),
      isSample: false,
    };
    commitLocal((prev) => ({
      ...prev,
      snapshots: existing
        ? prev.snapshots.map((s) => (s.id === snap.id ? snap : s))
        : [...prev.snapshots, snap],
    }));
    showToast(`Snapshot saved for ${ym}`);
  }, [selectedYearMonth, ownerId, commitLocal, showToast]);

  const loadSampleData = useCallback(async () => {
    const sample = buildSampleFinanceState(ownerId);
    commitLocal((prev) => ({
      ...prev,
      transactions: [...prev.transactions, ...sample.transactions],
      budgets: [...prev.budgets, ...sample.budgets],
      assets: [...prev.assets, ...sample.assets],
      loans: [...prev.loans, ...sample.loans],
      emiPayments: [...prev.emiPayments, ...sample.emiPayments],
      emergencyEvents: [...prev.emergencyEvents, ...sample.emergencyEvents],
      goals: [...prev.goals, ...sample.goals],
      snapshots: [...prev.snapshots, ...sample.snapshots],
    }));
    showToast('Sample data loaded');
  }, [ownerId, commitLocal, showToast]);

  const removeSampleData = useCallback(async () => {
    commitLocal((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((x) => !x.isSample),
      budgets: prev.budgets.filter((x) => !x.isSample),
      assets: prev.assets.filter((x) => !x.isSample),
      loans: prev.loans.filter((x) => !x.isSample),
      emiPayments: prev.emiPayments.filter((x) => !x.isSample),
      emergencyEvents: prev.emergencyEvents.filter((x) => !x.isSample),
      goals: prev.goals.filter((x) => !x.isSample),
      snapshots: prev.snapshots.filter((x) => !x.isSample),
    }));
    showToast('All sample data removed');
  }, [commitLocal, showToast]);

  const exportBackupNow = useCallback(() => {
    const now = new Date();
    const currentDay = getTodayISO(now);
    const payload = buildBackupPayload(stateRef.current, now);
    const filename = buildBackupFilename(currentDay);
    const jsonText = JSON.stringify(payload, null, 2);
    triggerJsonDownload(filename, jsonText);

    setTodayISO(currentDay);
    lastCheckedDayRef.current = currentDay;
    commitLocal((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        lastBackupDate: currentDay,
        lastBackupAt: payload.exportedAt,
      },
    }));
    setBackupGateArmed(false);
    showToast(`Backup saved (${filename})`);
  }, [commitLocal, showToast]);

  const importBackupState = useCallback(
    (nextState: FinanceState) => {
      const normalized: FinanceState = {
        ...nextState,
        profile: {
          ...nextState.profile,
          ownerId: nextState.profile.ownerId || LOCAL_OWNER_ID,
        },
      };
      const saved = saveLocalFinanceState(normalized);
      if (!saved) {
        setStorageError('Browser storage is full or blocked. Unable to save imported data.');
        return;
      }
      setStorageError('');
      setState(normalized);
      setTheme(normalized.profile.theme);
      const currentDay = getTodayISO();
      setTodayISO(currentDay);
      lastCheckedDayRef.current = currentDay;
      // If the imported backup is older than today, keep the mandatory daily gate active
      setBackupGateArmed(isDailyBackupRequired(normalized, currentDay));
      setActiveSection('dashboard');
      showToast('Backup restored to this browser');
    },
    [showToast]
  );

  const clearAllLocalData = useCallback(() => {
    clearLocalFinanceState();
    const empty = buildEmptyFinanceState(LOCAL_OWNER_ID, 'Personal Ledger', '');
    empty.profile.theme = theme;
    saveLocalFinanceState(empty);
    setState(empty);
    setBackupGateArmed(false);
    setActiveSection('dashboard');
    setStorageError('');
    showToast('All local data cleared');
  }, [theme, showToast]);

  const hasSampleData = useMemo(
    () =>
      state.transactions.some((x) => x.isSample) ||
      state.budgets.some((x) => x.isSample) ||
      state.assets.some((x) => x.isSample) ||
      state.loans.some((x) => x.isSample) ||
      state.emiPayments.some((x) => x.isSample) ||
      state.emergencyEvents.some((x) => x.isSample) ||
      state.goals.some((x) => x.isSample) ||
      state.snapshots.some((x) => x.isSample),
    [state]
  );

  const hasAnyData = useMemo(() => hasBackupableData(state), [state]);
  const backedUpToday = state.profile.lastBackupDate === todayISO;
  const backupRequiredToday = backupGateArmed && isDailyBackupRequired(state, todayISO);

  const value: FinanceContextValue = {
    ready,
    state,
    activeSection,
    setActiveSection,
    selectedYearMonth,
    setSelectedYearMonth,
    hasSampleData,
    hasAnyData,
    backupRequiredToday,
    backedUpToday,
    lastBackupDate: state.profile.lastBackupDate,
    lastBackupAt: state.profile.lastBackupAt,
    storagePersisted,
    storageError,
    toast,
    dismissToast: () => setToast(''),
    exportBackupNow,
    importBackupState,
    clearAllLocalData,
    loadSampleData,
    removeSampleData,
    toggleTheme,
    updateProfile,
    saveTransaction: txCrud.save,
    deleteTransaction: txCrud.remove,
    saveBudget: budgetCrud.save,
    deleteBudget: budgetCrud.remove,
    saveAsset: assetCrud.save,
    deleteAsset: assetCrud.remove,
    saveLoan: loanCrud.save,
    deleteLoan,
    recordEmiPayment,
    deleteEmiPayment: emiCrud.remove,
    saveEmergencyEvent: efCrud.save,
    deleteEmergencyEvent: efCrud.remove,
    saveGoal: goalCrud.save,
    deleteGoal: goalCrud.remove,
    captureCurrentSnapshot,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used within FinanceProvider');
  return ctx;
}
