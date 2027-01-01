import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { EXPENSE_CATEGORIES, type BudgetRecord } from '../types/finance';
import { calculateBudgetStatuses } from '../utils/calculations';
import {
  formatINR,
  formatPercent,
  formatYearMonthLabel,
  generateId,
  validateNonNegativeAmount,
} from '../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  FormError,
  FormField,
  KpiMetric,
  Modal,
  MonthStepper,
  PrimaryButton,
  SecondaryButton,
  Surface,
  inputClass,
} from './ui';

export function BudgetsView() {
  const {
    state,
    selectedYearMonth,
    setSelectedYearMonth,
    saveBudget,
    deleteBudget,
    updateProfile,
  } = useFinance();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetRecord | null>(null);
  const [deleting, setDeleting] = useState<BudgetRecord | null>(null);

  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [rolloverEnabled, setRolloverEnabled] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const statuses = useMemo(() => {
    if (!state) return [];
    return calculateBudgetStatuses(
      state.budgets,
      state.transactions,
      selectedYearMonth,
      state.profile.budgetRolloverEnabled
    );
  }, [state, selectedYearMonth]);

  if (!state) return null;

  const totalAllocated = statuses.reduce((s, r) => s + r.effectiveBudget, 0);
  const totalSpent = statuses.reduce((s, r) => s + r.spent, 0);
  const totalRemaining = totalAllocated - totalSpent;
  const overallPct = totalAllocated > 0 ? (totalSpent / totalAllocated) * 100 : 0;

  const unbudgetedExpenses = state.transactions
    .filter(
      (t) =>
        t.type === 'expense' &&
        t.date.startsWith(selectedYearMonth) &&
        !statuses.some((b) => b.category === t.category)
    )
    .reduce((s, t) => s + t.amount, 0);

  const openAdd = () => {
    const used = new Set(statuses.map((s) => s.category));
    const firstUnused = EXPENSE_CATEGORIES.find((c) => !used.has(c)) ?? EXPENSE_CATEGORIES[0];
    setEditing(null);
    setCategory(firstUnused);
    setAmount('');
    setRolloverEnabled(false);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (record: BudgetRecord) => {
    setEditing(record);
    setCategory(record.category);
    setAmount(String(record.amount));
    setRolloverEnabled(record.rolloverEnabled);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amt = validateNonNegativeAmount(amount, 'Budget amount');
    if (typeof amt === 'string') {
      setError(amt);
      return;
    }
    if (!editing && statuses.some((s) => s.category === category)) {
      setError(`A budget for ${category} already exists in ${formatYearMonthLabel(selectedYearMonth)}.`);
      return;
    }
    setSaving(true);
    try {
      await saveBudget(
        {
          id: editing?.id ?? generateId(`b-${selectedYearMonth}`),
          yearMonth: selectedYearMonth,
          category,
          amount: amt,
          rolloverEnabled,
          isSample: editing?.isSample ?? false,
        },
        !editing
      );
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save budget.');
    } finally {
      setSaving(false);
    }
  };

  const barTone = (level: string) =>
    level === 'exceeded'
      ? 'bg-red-600 dark:bg-red-500'
      : level === 'critical'
      ? 'bg-red-500 dark:bg-red-400'
      : level === 'warning'
      ? 'bg-amber-500 dark:bg-amber-400'
      : 'bg-teal-700 dark:bg-teal-500';

  const statusText = (level: string, pct: number) => {
    if (level === 'exceeded') return `Exceeded (${formatPercent(pct, 0)})`;
    if (level === 'critical') return `90%+ alert (${formatPercent(pct, 0)})`;
    if (level === 'warning') return `75%+ warning (${formatPercent(pct, 0)})`;
    return `Within limit (${formatPercent(pct, 0)})`;
  };

  const statusClass = (level: string) =>
    level === 'exceeded' || level === 'critical'
      ? 'text-red-700 dark:text-red-400'
      : level === 'warning'
      ? 'text-amber-700 dark:text-amber-400'
      : 'text-emerald-700 dark:text-emerald-400';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Monthly Budgets
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {formatYearMonthLabel(selectedYearMonth)} · Visual alerts at 75%, 90%, and over budget
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthStepper yearMonth={selectedYearMonth} onChange={setSelectedYearMonth} />
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={state.profile.budgetRolloverEnabled}
              onChange={(e) => updateProfile({ budgetRolloverEnabled: e.target.checked })}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span>Rollover unused budgets globally</span>
          </label>
          <PrimaryButton onClick={openAdd}>
            <Plus className="w-4 h-4" />
            Set budget
          </PrimaryButton>
        </div>
      </div>

      <Surface className="p-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiMetric label="Total Allocated" value={formatINR(totalAllocated)} meta={`${statuses.length} categories`} />
        <KpiMetric label="Budgeted Spending" value={formatINR(totalSpent)} meta={`${formatPercent(overallPct)} consumed`} />
        <KpiMetric
          label="Remaining Budget"
          value={formatINR(totalRemaining)}
          tone={totalRemaining < 0 ? 'negative' : 'positive'}
          meta={totalRemaining < 0 ? 'Over monthly allocation' : 'Available to spend'}
        />
        <KpiMetric label="Unbudgeted Expenses" value={formatINR(unbudgetedExpenses)} meta="Categories without limits" />
      </Surface>

      <Surface className="p-6">
        {statuses.length === 0 ? (
          <EmptyState
            title={`No budgets set for ${formatYearMonthLabel(selectedYearMonth)}`}
            description="Set monthly spending limits for Food, Shopping, Travel, Entertainment, or any expense category to receive 75%, 90%, and over-budget alerts."
            actionLabel="Set first budget"
            onAction={openAdd}
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {statuses.map((row) => (
              <div key={row.category} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {row.category}
                      {row.rolloverBonus > 0 ? (
                        <span className="ml-2 text-xs font-normal text-teal-700 dark:text-teal-400">
                          · +{formatINR(row.rolloverBonus)} rolled over
                        </span>
                      ) : null}
                      {row.budgetRecord?.isSample ? (
                        <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-400">
                          · Sample
                        </span>
                      ) : null}
                    </p>
                    <p className={`text-xs font-medium mt-0.5 ${statusClass(row.level)}`}>
                      {statusText(row.level, row.percentConsumed)}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        <span className="font-semibold">{formatINR(row.spent)}</span>{' '}
                        <span className="text-slate-500 dark:text-slate-400">
                          of {formatINR(row.effectiveBudget)}
                        </span>
                      </p>
                      <p
                        className={`text-xs font-mono tabular-nums ${
                          row.remaining < 0
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {row.remaining < 0
                          ? `Exceeded by ${formatINR(Math.abs(row.remaining))}`
                          : `${formatINR(row.remaining)} remaining`}
                      </p>
                    </div>

                    {row.budgetRecord ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(row.budgetRecord!)}
                          aria-label={`Edit budget ${row.category}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(row.budgetRecord!)}
                          aria-label={`Delete budget ${row.category}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${barTone(row.level)}`}
                    style={{ width: `${Math.min(100, row.percentConsumed)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Surface>

      <Modal
        open={modalOpen}
        title={editing ? `Edit ${editing.category} Budget` : 'Set Category Budget'}
        subtitle={`Applies to ${formatYearMonthLabel(selectedYearMonth)}`}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Expense category" htmlFor="b-cat">
            <select
              id="b-cat"
              disabled={Boolean(editing)}
              className={inputClass}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Monthly limit (₹)" htmlFor="b-amt">
            <input
              id="b-amt"
              type="number"
              min="0"
              step="any"
              required
              className={`${inputClass} font-mono tabular-nums`}
              placeholder="e.g. 4000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </FormField>
          <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rolloverEnabled}
              onChange={(e) => setRolloverEnabled(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span>
              Enable rollover for this category (adds any unused amount from the previous month’s
              budget).
            </span>
          </label>
          <FormError message={error} />
          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Update budget' : 'Save budget'}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete budget?"
        message={`Remove the ${deleting?.category ?? ''} budget for ${formatYearMonthLabel(selectedYearMonth)}?`}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteBudget(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
