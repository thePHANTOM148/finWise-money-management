import React, { useRef, useState } from 'react';
import { Download, Moon, ShieldCheck, Sun, Upload } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  computeBackupCounts,
  parseAndValidateBackup,
  type BackupPayload,
} from '../utils/backup';
import { formatDateDisplay, getTodayISO } from '../utils/format';
import { FormError, PrimaryButton, SecondaryButton, Surface } from './ui';

function formatBackupTimestamp(iso?: string): string {
  if (!iso) return 'Not backed up yet';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return formatDateDisplay(iso);
  return dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function DailyBackupGate() {
  const {
    state,
    lastBackupDate,
    lastBackupAt,
    exportBackupNow,
    importBackupState,
    toggleTheme,
  } = useFinance();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState('');
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);

  const counts = computeBackupCounts(state);
  const todayISO = getTodayISO();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    setPendingRestore(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setImportError('Backup file is too large (maximum 10 MB).');
      return;
    }
    try {
      const text = await file.text();
      const result = parseAndValidateBackup(text);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      setPendingRestore(result.payload);
    } catch {
      setImportError('Unable to read the selected file.');
    }
  };

  return (
    <div
      className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col"
      role="main"
      aria-label="Daily backup required"
    >
      <div className="flex items-center justify-between px-6 py-4">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
          MoneyTrack
        </span>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <Sun className="w-3.5 h-3.5 hidden dark:block" />
          <Moon className="w-3.5 h-3.5 block dark:hidden" />
          <span className="dark:hidden">Dark</span>
          <span className="hidden dark:inline">Light</span>
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <Surface className="w-full max-w-lg p-6 sm:p-8 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>

          <h1 className="mt-4 font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Daily backup required
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Your data stays only inside this browser. Download today&apos;s backup file to unlock
            MoneyTrack and keep a safe copy before you continue.
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-4 py-4 border-y border-slate-200 dark:border-slate-800">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Today</dt>
              <dd className="mt-1 text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {formatDateDisplay(todayISO)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Stored records</dt>
              <dd className="mt-1 text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {counts.total} {counts.total === 1 ? 'record' : 'records'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Last backup</dt>
              <dd className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">
                {lastBackupAt
                  ? formatBackupTimestamp(lastBackupAt)
                  : lastBackupDate
                  ? formatDateDisplay(lastBackupDate)
                  : 'Not backed up yet'}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <PrimaryButton onClick={exportBackupNow} className="flex-1">
              <Download className="w-4 h-4" />
              <span>Download today&apos;s backup</span>
            </PrimaryButton>
            <SecondaryButton onClick={() => fileInputRef.current?.click()} className="sm:w-auto">
              <Upload className="w-4 h-4" />
              <span>Restore backup</span>
            </SecondaryButton>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            aria-label="Restore MoneyTrack backup JSON file"
            className="hidden"
          />

          {importError ? (
            <div className="mt-4">
              <FormError message={importError} />
            </div>
          ) : null}

          {pendingRestore ? (
            <div className="mt-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Ready to restore backup from {formatDateDisplay(pendingRestore.exportedDate)}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  {pendingRestore.counts.transactions} transactions · {pendingRestore.counts.assets}{' '}
                  assets · {pendingRestore.counts.loans} loans · {pendingRestore.counts.budgets}{' '}
                  budgets
                </p>
                <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-300">
                  Restoring replaces all records currently saved in this browser.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <PrimaryButton
                  onClick={() => {
                    importBackupState(pendingRestore.data);
                    setPendingRestore(null);
                  }}
                  className="text-xs min-h-[34px] px-3 py-1.5"
                >
                  Confirm restore
                </PrimaryButton>
                <SecondaryButton
                  onClick={() => setPendingRestore(null)}
                  className="text-xs min-h-[34px] px-3 py-1.5"
                >
                  Cancel
                </SecondaryButton>
              </div>
            </div>
          ) : null}

          <p className="mt-5 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Save the downloaded JSON file in Google Drive, iCloud, or another folder so you can
            restore your history if browser data is ever cleared or you switch devices.
          </p>
        </Surface>
      </div>
    </div>
  );
}
