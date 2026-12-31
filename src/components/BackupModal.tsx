import React, { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  computeBackupCounts,
  parseAndValidateBackup,
  type BackupPayload,
} from '../utils/backup';
import { formatDateDisplay } from '../utils/format';
import { ConfirmDialog, FormError, Modal, PrimaryButton, SecondaryButton } from './ui';

function formatBackupTime(iso?: string, dateFallback?: string): string {
  if (iso) {
    const dt = new Date(iso);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    }
  }
  if (dateFallback) return formatDateDisplay(dateFallback);
  return 'Not backed up yet';
}

export function BackupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const {
    state,
    backedUpToday,
    hasAnyData,
    hasSampleData,
    lastBackupDate,
    lastBackupAt,
    storagePersisted,
    exportBackupNow,
    importBackupState,
    loadSampleData,
    removeSampleData,
    clearAllLocalData,
  } = useFinance();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState('');
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const counts = computeBackupCounts(state);

  const handleClose = () => {
    setImportError('');
    setPendingRestore(null);
    onClose();
  };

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
    <>
      <Modal
        open={open}
        title="Backup & local storage"
        subtitle="Your data stays private in this browser with no login or cloud database."
        onClose={handleClose}
        maxWidth="max-w-lg"
      >
        <div className="space-y-5">
          {/* Status summary */}
          <dl className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Daily backup</dt>
              <dd
                className={`mt-1 text-sm font-medium ${
                  backedUpToday
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : hasAnyData
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {backedUpToday
                  ? 'Saved today'
                  : hasAnyData
                  ? 'Due today'
                  : 'No records yet'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Browser storage</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {storagePersisted ? 'Protected' : 'Standard local'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Last backup</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {formatBackupTime(lastBackupAt, lastBackupDate)}
              </dd>
            </div>
          </dl>

          {/* Stored counts */}
          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Currently saved ({counts.total} total)
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums leading-relaxed">
              {counts.transactions} transactions · {counts.assets} assets · {counts.loans} loans ·{' '}
              {counts.emiPayments} EMI entries · {counts.budgets} budgets ·{' '}
              {counts.emergencyEvents} emergency entries · {counts.goals} goals · {counts.snapshots}{' '}
              snapshots
            </p>
          </div>

          {/* Export / Import actions */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <PrimaryButton onClick={exportBackupNow} className="flex-1">
              <Download className="w-4 h-4" />
              <span>Download backup (JSON)</span>
            </PrimaryButton>
            <SecondaryButton onClick={() => fileInputRef.current?.click()} className="flex-1">
              <Upload className="w-4 h-4" />
              <span>Import backup (JSON)</span>
            </SecondaryButton>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            aria-label="Import MoneyTrack backup JSON file"
            className="hidden"
          />

          {importError ? <FormError message={importError} /> : null}

          {pendingRestore ? (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Restore backup from {formatDateDisplay(pendingRestore.exportedDate)}?
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  {pendingRestore.counts.transactions} transactions · {pendingRestore.counts.assets}{' '}
                  assets · {pendingRestore.counts.loans} loans · {pendingRestore.counts.budgets}{' '}
                  budgets
                </p>
                <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-300">
                  This will replace all records currently saved in this browser.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <PrimaryButton
                  onClick={() => {
                    importBackupState(pendingRestore.data);
                    setPendingRestore(null);
                    handleClose();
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

          {/* Plain-language safety note */}
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-3 border-t border-slate-200 dark:border-slate-800">
            Keep your backup file in Google Drive or another safe folder. Clearing browser site
            data, using private/incognito mode, or switching devices will not carry over local
            records automatically. The mandatory daily check unlocks once you download a backup each
            day.
          </p>

          {/* Secondary data controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            {hasSampleData ? (
              <button
                type="button"
                onClick={() => {
                  removeSampleData();
                }}
                className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
              >
                Remove sample data
              </button>
            ) : !hasAnyData ? (
              <button
                type="button"
                onClick={() => {
                  loadSampleData();
                  handleClose();
                }}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Load sample data
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              disabled={!hasAnyData}
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 disabled:opacity-40 hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear all local data</span>
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all local data?"
        message="This permanently removes all transactions, budgets, assets, loans, goals, and snapshots from this browser. Download a backup first if you want to keep a copy."
        confirmLabel="Clear everything"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearAllLocalData();
          setConfirmClearOpen(false);
          handleClose();
        }}
      />
    </>
  );
}
