import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CreditCard,
  HardDriveDownload,
  LayoutDashboard,
  Menu,
  Moon,
  PieChart,
  ShieldAlert,
  Sun,
  Wallet,
  X,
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

const SIDEBAR_NAV: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Budgets', icon: Wallet },
  { id: 'investments', label: 'Investments', icon: PieChart },
  { id: 'loans', label: 'Loans & EMIs', icon: CreditCard },
  { id: 'emergency', label: 'Emergency Fund', icon: ShieldAlert },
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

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
            className="fixed bottom-4 left-4 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg cursor-pointer max-w-[calc(100vw-6rem)]"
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

  const handleSelectSection = (id: NavSection) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
  };

  const renderSidebarFooter = (closeAfter = false) => (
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
          onClick={() => {
            if (closeAfter) setMobileMenuOpen(false);
            setBackupModalOpen(true);
          }}
          aria-label="Open backup and restore"
          className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <HardDriveDownload className="w-3.5 h-3.5" />
          <span>Backup</span>
        </button>
      </div>
    </div>
  );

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
                onClick={() => handleSelectSection(item.id)}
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

        {renderSidebarFooter(false)}
      </aside>

      {/* Mobile Left Drawer Sidebar */}
      {mobileMenuOpen ? (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex flex-col w-72 max-w-[82vw] h-full bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="px-4 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                MoneyTrack
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {SIDEBAR_NAV.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSection(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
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

            {renderSidebarFooter(true)}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-white/95 dark:bg-[#111827]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="hidden lg:inline text-sm text-slate-400">MoneyTrack</span>
            <span className="hidden lg:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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

        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 py-6 pb-24">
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

      <InitialSetupModal open={setupOpen} onClose={() => setSetupOpen(false)} />
      <BackupModal open={backupModalOpen} onClose={() => setBackupModalOpen(false)} />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          onClick={dismissToast}
          className="fixed bottom-4 left-4 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg cursor-pointer max-w-[calc(100vw-6rem)]"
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
