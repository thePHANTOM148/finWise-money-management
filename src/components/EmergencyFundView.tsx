import { useMemo, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { EmergencyEventRecord } from '../types/finance';
import {
  calculateEmergencyBalance,
  calculateEmergencyCoverage,
  calculateEssentialMonthlyExpenses,
} from '../utils/calculations';
import {
  formatDateDisplay,
  formatINR,
  formatPercent,
  generateId,
  getTodayISO,
  validateNonNegativeAmount,
  validatePositiveAmount,
} from '../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  FormError,
  FormField,
  KpiMetric,
  Modal,
  PrimaryButton,
  SecondaryButton,
  Surface,
  inputClass,
} from './ui';

export function EmergencyFundView() {
  const {
    state,
    selectedYearMonth,
    saveEmergencyEvent,
    deleteEmergencyEvent,
    updateProfile,
  } = useFinance();

  const [modalType, setModalType] = useState<'opening' | 'deposit' | 'withdrawal' | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<EmergencyEventRecord | null>(null);
  const [estimateInput, setEstimateInput] = useState(
    state?.profile.monthlyEssentialEstimate ? String(state.profile.monthlyEssentialEstimate) : ''
  );
  const [customTargetInput, setCustomTargetInput] = useState(
    state?.profile.customEmergencyTarget ? String(state.profile.customEmergencyTarget) : ''
  );

  const computed = useMemo(() => {
    if (!state) return null;
    const balance = calculateEmergencyBalance(state.emergencyEvents);
    const essentialMonthly = calculateEssentialMonthlyExpenses(
      state.transactions,
      selectedYearMonth,
      state.profile.monthlyEssentialEstimate
    );
    const coverage = calculateEmergencyCoverage(
      balance,
      essentialMonthly,
      state.profile.emergencyMonthsTarget,
      state.profile.customEmergencyTarget
    );
    return { balance, essentialMonthly, coverage };
  }, [state, selectedYearMonth]);

  if (!state || !computed) return null;

  const openModal = (type: 'opening' | 'deposit' | 'withdrawal') => {
    setModalType(type);
    setAmount('');
    setDate(getTodayISO());
    setDescription(
      type === 'opening'
        ? 'Existing emergency cash balance'
        : type === 'deposit'
        ? 'Monthly emergency reserve transfer'
        : 'Emergency withdrawal'
    );
    setError('');
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalType) return;
    setError('');
    const amt = validatePositiveAmount(amount, 'Amount');
    if (typeof amt === 'string') return setError(amt);
    if (modalType === 'withdrawal' && amt > computed.balance) {
      return setError('Withdrawal exceeds available emergency fund balance.');
    }
    if (!description.trim()) return setError('Description is required.');

    setSaving(true);
    try {
      await saveEmergencyEvent(
        {
          id: generateId('ef'),
          eventType: modalType,
          amount: amt,
          date,
          description: description.trim().slice(0, 140),
          isSample: false,
        },
        true
      );
      setModalType(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    const est = validateNonNegativeAmount(estimateInput, 'Essential expenses estimate');
    const cust = validateNonNegativeAmount(customTargetInput, 'Custom target');
    if (typeof est === 'string' || typeof cust === 'string') return;
    await updateProfile({
      monthlyEssentialEstimate: est,
      customEmergencyTarget: cust,
    });
  };

  const sortedEvents = [...state.emergencyEvents].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Emergency Fund Tracker
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tracks liquid emergency cash separately — non-liquid investments are never counted here
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SecondaryButton onClick={() => openModal('withdrawal')}>
            <Minus className="w-4 h-4" />
            Withdraw
          </SecondaryButton>
          <SecondaryButton onClick={() => openModal('opening')}>
            Set opening balance
          </SecondaryButton>
          <PrimaryButton onClick={() => openModal('deposit')}>
            <Plus className="w-4 h-4" />
            Add funds
          </PrimaryButton>
        </div>
      </div>

      <Surface className="p-6 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <KpiMetric
            label="Liquid Emergency Cash"
            value={formatINR(computed.balance)}
            meta="Available immediately"
          />
          <KpiMetric
            label="Target Reserve"
            value={formatINR(computed.coverage.targetAmount)}
            meta={
              state.profile.customEmergencyTarget > 0
                ? 'Custom target'
                : `${state.profile.emergencyMonthsTarget} months × ${formatINR(computed.essentialMonthly)}`
            }
          />
          <KpiMetric
            label="Coverage"
            value={`${computed.coverage.coverageMonths.toFixed(1)} mo`}
            tone={
              computed.coverage.coverageMonths >= state.profile.emergencyMonthsTarget
                ? 'positive'
                : computed.coverage.coverageMonths >= 3
                ? 'caution'
                : 'negative'
            }
            meta={`${formatPercent(computed.coverage.progressPercent)} of target`}
          />
          <KpiMetric
            label="Remaining to Save"
            value={formatINR(computed.coverage.shortfall)}
            meta={computed.coverage.shortfall === 0 ? 'Target reached' : 'Still needed'}
            tone={computed.coverage.shortfall === 0 ? 'positive' : 'default'}
          />
        </div>

        <div className="space-y-2 pt-2">
          <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                computed.coverage.coverageMonths >= state.profile.emergencyMonthsTarget
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : 'bg-teal-700 dark:bg-teal-500'
              }`}
              style={{ width: `${computed.coverage.progressPercent}%` }}
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Based on essential monthly expenses of{' '}
            <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
              {formatINR(computed.essentialMonthly)}
            </span>{' '}
            (Food, Rent, Bills, Groceries, Healthcare, Fuel, Family expenses).
          </p>
        </div>
      </Surface>

      {/* Target Configuration */}
      <Surface className="p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Target Horizon &amp; Assumptions
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 mr-2">Coverage target:</span>
          {([3, 6, 12] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => updateProfile({ emergencyMonthsTarget: m, customEmergencyTarget: 0 })}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                state.profile.emergencyMonthsTarget === m && state.profile.customEmergencyTarget === 0
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {m} months
            </button>
          ))}
        </div>

        <form onSubmit={handleSaveTargets} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end pt-2">
          <FormField
            label="Fallback essential expenses (₹/mo)"
            htmlFor="ef-ess"
            hint="Used when no essential transactions exist for the selected month."
          >
            <input id="ef-ess" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={estimateInput} onChange={(e) => setEstimateInput(e.target.value)} />
          </FormField>
          <FormField
            label="Custom fixed target (₹, optional)"
            htmlFor="ef-cust"
            hint="Leave 0 to auto-calculate from essential expenses."
          >
            <input id="ef-cust" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={customTargetInput} onChange={(e) => setCustomTargetInput(e.target.value)} />
          </FormField>
          <div>
            <PrimaryButton type="submit" className="w-full sm:w-auto">
              Save target settings
            </PrimaryButton>
          </div>
        </form>
      </Surface>

      {/* Emergency Fund Activity Ledger */}
      <Surface className="overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Emergency Fund Activity
          </h3>
        </div>
        {sortedEvents.length === 0 ? (
          <EmptyState
            title="No emergency fund entries yet"
            description="Record your existing liquid emergency cash reserve or make your first deposit."
            actionLabel="Add existing balance"
            onAction={() => openModal('opening')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-left">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium text-right">Amount</th>
                  <th className="px-4 py-3 font-medium text-right w-16">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatDateDisplay(ev.date)}
                    </td>
                    <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                      {ev.description}
                      {ev.isSample ? (
                        <span className="ml-2 text-xs text-amber-700 dark:text-amber-400">· Sample</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 capitalize">
                      {ev.eventType === 'opening' ? 'Opening Balance' : ev.eventType}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        ev.eventType === 'withdrawal'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {ev.eventType === 'withdrawal' ? '−' : '+'}
                      {formatINR(ev.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleting(ev)}
                        aria-label={`Delete ${ev.description}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      <Modal
        open={Boolean(modalType)}
        title={
          modalType === 'opening'
            ? 'Set Existing Emergency Fund Balance'
            : modalType === 'deposit'
            ? 'Deposit to Emergency Fund'
            : 'Withdraw from Emergency Fund'
        }
        onClose={() => setModalType(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <FormField label="Amount (₹)" htmlFor="ef-amt">
            <input id="ef-amt" type="number" min="1" step="any" required className={`${inputClass} font-mono tabular-nums`} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </FormField>
          <FormField label="Date" htmlFor="ef-date">
            <input id="ef-date" type="date" required className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
          </FormField>
          <FormField label="Description" htmlFor="ef-desc">
            <input id="ef-desc" type="text" required className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} />
          </FormField>
          <FormError message={error} />
          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save entry'}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setModalType(null)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete emergency fund entry?"
        message={`Remove "${deleting?.description ?? ''}" (${formatINR(deleting?.amount ?? 0)})?`}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteEmergencyEvent(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
