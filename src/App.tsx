import { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  HardDriveDownload,
  LayoutDashboard,
  Moon,
  PieChart,
  ShieldAlert,
  Sun,
  Wallet,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DailyBackupGate } from './components/DailyBackupGate';
import { BackupModal } from './components/BackupModal';
import { InitialSetupModal } from './components/InitialSetupModal';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { InvestmentsView } from './components/InvestmentsView';
import { LoansView } from './components/LoansView';
import { EmergencyFundView } from './components/EmergencyFundView';
import { ReportsView } from './components/ReportsView';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import type { NavSection } from './types/finance';
import { addMonthsToYearMonth, formatYearMonthLabel } from './utils/format';

const SIDEBAR_NAV: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Budgets', icon: Wallet },
  { id: 'investments', label: 'Investments', icon: PieChart },
  { id: 'loans', label: 'Loans & EMIs', icon: CreditCard },
  { id: 'emergency', label: 'Emergency Fund', icon: ShieldAlert },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

const MOBILE_NAV: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'transactions', label: 'Cashflow', icon: ArrowLeftRight },
  { id: 'investments', label: 'Assets', icon: PieChart },
  { id: 'loans', label: 'Loans', icon: CreditCard },
  { id: 'emergency', label: 'Reserve', icon: ShieldAlert },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  transactions: 'Transactions',
  budgets: 'Budgets',
  investments: 'Investments',
  loans: 'Loans & EMIs',
  emergency: 'Emergency Fund',
  reports: 'Reports',
};

function MoneyTrackShell() {
  const {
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
    storageError,
    toggleTheme,
    removeSampleData,
    toast,
    dismissToast,
  } = useFinance();

  const [setupOpen, setSetupOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#0B1120] text-slate-600 dark:text-slate-400 text-sm">
        Loading MoneyTrack…
      </div>
    );
  }

  // Mandatory daily backup gate: blocks workspace until today's JSON backup is downloaded
  if (backupRequiredToday) {
    return (
      <>
        <DailyBackupGate />
        {toast ? (
          <div
            role="status"
            aria-live="polite"
            onClick={dismissToast}
            className="fixed bottom-6 right-4 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg cursor-pointer"
          >
            {toast}
          </div>
        ) : null}
      </>
    );
  }

  const backupStatusText = backedUpToday
    ? 'Backed up today'
    : hasAnyData
    ? 'Backup due today'
    : 'Stored locally';

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-100 dark:border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            MoneyTrack
          </span>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {SIDEBAR_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="px-3 py-1">
            <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
              {state.profile.displayName}
            </p>
            <p
              className={`text-[11px] truncate ${
                backedUpToday
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : hasAnyData
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {backupStatusText}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Sun className="w-3.5 h-3.5 hidden dark:block" />
              <Moon className="w-3.5 h-3.5 block dark:hidden" />
              <span className="dark:hidden">Dark</span>
              <span className="hidden dark:inline">Light</span>
            </button>
            <button
              type="button"
              onClick={() => setBackupModalOpen(true)}
              aria-label="Open backup and restore"
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <HardDriveDownload className="w-3.5 h-3.5" />
              <span>Backup</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-white/95 dark:bg-[#111827]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="lg:hidden font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0">
              MoneyTrack
            </span>
            <span className="hidden lg:inline text-sm text-slate-400">MoneyTrack</span>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <h1 className="hidden sm:block text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0F172A]">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setSelectedYearMonth(addMonthsToYearMonth(selectedYearMonth, -1))}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-l-lg"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 text-xs font-medium font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                {formatYearMonthLabel(selectedYearMonth)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setSelectedYearMonth(addMonthsToYearMonth(selectedYearMonth, 1))}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-r-lg"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setBackupModalOpen(true)}
              aria-label="Backup and restore"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              <HardDriveDownload className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              <Sun className="w-4 h-4 hidden dark:block" />
              <Moon className="w-4 h-4 block dark:hidden" />
            </button>
          </div>
        </header>

        {/* Mobile Budgets shortcut strip only when inside Transactions/Budgets */}
        {activeSection === 'transactions' || activeSection === 'budgets' ? (
          <div className="lg:hidden px-4 pt-3 flex items-center gap-2">
            <div className="inline-flex p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveSection('transactions')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  activeSection === 'transactions'
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Transactions
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('budgets')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  activeSection === 'budgets'
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Budgets
              </button>
            </div>
          </div>
        ) : null}

        {/* Storage quota warning if browser blocks writes */}
        {storageError ? (
          <div className="px-4 sm:px-6 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-900 dark:text-red-200">
              <span>{storageError}</span>
              <button
                type="button"
                onClick={() => setBackupModalOpen(true)}
                className="font-semibold underline hover:no-underline whitespace-nowrap"
              >
                Open backup
              </button>
            </div>
          </div>
        ) : null}

        {/* Sample data separation notice */}
        {hasSampleData ? (
          <div className="px-4 sm:px-6 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200">
              <span>Sample records are currently loaded and separated from your real entries.</span>
              <button
                type="button"
                onClick={removeSampleData}
                className="font-semibold underline hover:no-underline whitespace-nowrap"
              >
                Remove sample data
              </button>
            </div>
          </div>
        ) : null}

        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 py-6">
          {activeSection === 'dashboard' ? (
            <DashboardView onOpenSetup={() => setSetupOpen(true)} />
          ) : null}
          {activeSection === 'transactions' ? <TransactionsView /> : null}
          {activeSection === 'budgets' ? <BudgetsView /> : null}
          {activeSection === 'investments' ? <InvestmentsView /> : null}
          {activeSection === 'loans' ? <LoansView /> : null}
          {activeSection === 'emergency' ? <EmergencyFundView /> : null}
          {activeSection === 'reports' ? <ReportsView /> : null}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white dark:bg-[#111827] border-t border-slate-200 dark:border-slate-800 grid grid-cols-6"
      >
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active =
            activeSection === item.id ||
            (item.id === 'transactions' && activeSection === 'budgets');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-medium transition-colors ${
                active
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <InitialSetupModal open={setupOpen} onClose={() => setSetupOpen(false)} />
      <BackupModal open={backupModalOpen} onClose={() => setBackupModalOpen(false)} />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          onClick={dismissToast}
          className="fixed bottom-20 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg cursor-pointer"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceProvider>
        <MoneyTrackShell />
      </FinanceProvider>
    </ErrorBoundary>
  );
}
