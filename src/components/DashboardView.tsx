import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { GoalRecord } from '../types/finance';
import {
  buildFinancialHealthInsights,
  calculateAssetTotals,
  calculateBudgetStatuses,
  calculateEmergencyBalance,
  calculateEmergencyCoverage,
  calculateEmiToIncomeRatio,
  calculateEssentialMonthlyExpenses,
  calculateLiabilityTotals,
  calculateMonthlyTotals,
  calculateNetWorth,
} from '../utils/calculations';
import {
  addMonthsToYearMonth,
  formatDateDisplay,
  formatINR,
  formatINRCompact,
  formatPercent,
  formatYearMonthLabel,
  generateId,
  validateNonNegativeAmount,
  validatePositiveAmount,
} from '../utils/format';
import {
  ChartTooltip,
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

export function DashboardView({ onOpenSetup }: { onOpenSetup: () => void }) {
  const {
    state,
    selectedYearMonth,
    setActiveSection,
    saveGoal,
    deleteGoal,
    loadSampleData,
    hasSampleData,
  } = useFinance();

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalRecord | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<GoalRecord | null>(null);

  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [goalDate, setGoalDate] = useState('');
  const [goalMonthly, setGoalMonthly] = useState('');
  const [goalNotes, setGoalNotes] = useState('');
  const [goalError, setGoalError] = useState('');
  const [goalSaving, setGoalSaving] = useState(false);

  const computed = useMemo(() => {
    if (!state) return null;
    const monthly = calculateMonthlyTotals(state.transactions, selectedYearMonth);
    const emergencyBalance = calculateEmergencyBalance(state.emergencyEvents);
    const assets = calculateAssetTotals(state.assets, emergencyBalance);
    const liabilities = calculateLiabilityTotals(state.loans);
    const netWorth = calculateNetWorth(assets.totalAssets, liabilities.totalOutstanding);
    const essentialExpenses = calculateEssentialMonthlyExpenses(
      state.transactions,
      selectedYearMonth,
      state.profile.monthlyEssentialEstimate
    );
    const emergency = calculateEmergencyCoverage(
      emergencyBalance,
      essentialExpenses,
      state.profile.emergencyMonthsTarget,
      state.profile.customEmergencyTarget
    );
    const emiRatio = calculateEmiToIncomeRatio(liabilities.totalMonthlyEmi, monthly.income);
    const budgetStatuses = calculateBudgetStatuses(
      state.budgets,
      state.transactions,
      selectedYearMonth,
      state.profile.budgetRolloverEnabled
    );
    const insights = buildFinancialHealthInsights({
      income: monthly.income,
      expenses: monthly.expenses,
      savingsRate: monthly.savingsRate,
      emiToIncomeRatio: emiRatio,
      totalMonthlyEmi: liabilities.totalMonthlyEmi,
      emergencyCoverageMonths: emergency.coverageMonths,
      emergencyTargetMonths: state.profile.emergencyMonthsTarget,
      budgetStatuses,
      goals: state.goals,
    });

    const cashflowSeries = [-5, -4, -3, -2, -1, 0].map((offset) => {
      const ym = addMonthsToYearMonth(selectedYearMonth, offset);
      const totals = calculateMonthlyTotals(state.transactions, ym);
      const snap = state.snapshots.find((s) => s.yearMonth === ym);
      const useTx = totals.income > 0 || totals.expenses > 0;
      return {
        month: formatYearMonthLabel(ym).split(' ')[0],
        Income: useTx ? totals.income : snap?.income ?? 0,
        Expenses: useTx ? totals.expenses : snap?.expenses ?? 0,
      };
    });

    const recurringCommitments = assets.monthlyRecurringTotal + liabilities.totalMonthlyEmi;

    return {
      monthly,
      emergencyBalance,
      assets,
      liabilities,
      netWorth,
      emergency,
      emiRatio,
      insights,
      cashflowSeries,
      recurringCommitments,
    };
  }, [state, selectedYearMonth]);

  if (!state || !computed) return null;

  const isEmpty =
    state.transactions.length === 0 &&
    state.assets.length === 0 &&
    state.loans.length === 0 &&
    state.emergencyEvents.length === 0;

  const openNewGoal = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('');
    setGoalDate('');
    setGoalMonthly('');
    setGoalNotes('');
    setGoalError('');
    setGoalModalOpen(true);
  };

  const openEditGoal = (g: GoalRecord) => {
    setEditingGoal(g);
    setGoalName(g.name);
    setGoalTarget(String(g.targetAmount));
    setGoalCurrent(String(g.currentAmount));
    setGoalDate(g.targetDate);
    setGoalMonthly(String(g.monthlyTarget || ''));
    setGoalNotes(g.notes);
    setGoalError('');
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setGoalError('');
    if (!goalName.trim()) {
      setGoalError('Goal name is required.');
      return;
    }
    const targetVal = validatePositiveAmount(goalTarget, 'Target amount');
    if (typeof targetVal === 'string') {
      setGoalError(targetVal);
      return;
    }
    const currentVal = validateNonNegativeAmount(goalCurrent, 'Current saved');
    if (typeof currentVal === 'string') {
      setGoalError(currentVal);
      return;
    }
    const monthlyVal = validateNonNegativeAmount(goalMonthly, 'Monthly target');
    if (typeof monthlyVal === 'string') {
      setGoalError(monthlyVal);
      return;
    }
    setGoalSaving(true);
    try {
      await saveGoal(
        {
          id: editingGoal?.id ?? generateId('goal'),
          name: goalName.trim().slice(0, 100),
          targetAmount: targetVal,
          currentAmount: currentVal,
          targetDate: goalDate,
          monthlyTarget: monthlyVal,
          notes: goalNotes.trim().slice(0, 300),
          isSample: editingGoal?.isSample ?? false,
        },
        !editingGoal
      );
      setGoalModalOpen(false);
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Could not save goal.');
    } finally {
      setGoalSaving(false);
    }
  };

  const statusTone = (s: string) =>
    s === 'healthy'
      ? 'text-emerald-700 dark:text-emerald-400'
      : s === 'caution'
      ? 'text-amber-700 dark:text-amber-400'
      : s === 'alert'
      ? 'text-red-700 dark:text-red-400'
      : 'text-slate-600 dark:text-slate-400';

  const statusLabel = (s: string) =>
    s === 'healthy' ? 'Healthy' : s === 'caution' ? 'Needs attention' : s === 'alert' ? 'Action needed' : 'Pending data';

  return (
    <div className="space-y-6">
      {isEmpty ? (
        <Surface className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Start with your real balances
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Your private ledger is currently empty. Run the guided setup to add existing bank
              savings, EPF, mutual funds, emergency cash, and income — or load clearly marked sample
              records to explore every screen first.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <PrimaryButton onClick={onOpenSetup}>Enter existing balances</PrimaryButton>
            {!hasSampleData ? (
              <SecondaryButton onClick={loadSampleData}>Load sample data</SecondaryButton>
            ) : null}
          </div>
        </Surface>
      ) : null}

      {/* Focal anchor: Net Worth + Balance Sheet Summary */}
      <Surface className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Net Worth · Total Assets minus Total Liabilities
            </p>
            <p
              data-testid="net-worth-value"
              className={`mt-2 text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight ${
                computed.netWorth >= 0
                  ? 'text-slate-900 dark:text-slate-100'
                  : 'text-red-700 dark:text-red-400'
              }`}
            >
              {formatINR(computed.netWorth)}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {formatINR(computed.assets.totalInvestmentsValue)} inv + {formatINR(computed.assets.totalBankBalance)} bank + {formatINR(computed.emergencyBalance)} reserve − {formatINR(computed.liabilities.totalOutstanding)} loans
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
            <SecondaryButton onClick={onOpenSetup} className="px-3 text-xs sm:text-sm sm:px-4">
              Starting balances
            </SecondaryButton>
            <PrimaryButton onClick={() => setActiveSection('transactions')} className="px-3 text-xs sm:text-sm sm:px-4">
              <Plus className="w-4 h-4" />
              Log transaction
            </PrimaryButton>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5 pt-6">
          <KpiMetric
            label={`Income (${formatYearMonthLabel(selectedYearMonth)})`}
            value={formatINR(computed.monthly.income)}
            meta="Salary, freelance & other"
          />
          <KpiMetric
            label="Monthly Expenses"
            value={formatINR(computed.monthly.expenses)}
            meta="Across all categories"
          />
          <KpiMetric
            label="Monthly Savings"
            value={formatINR(computed.monthly.savings)}
            tone={computed.monthly.savings >= 0 ? 'positive' : 'negative'}
            meta={
              computed.monthly.income > 0
                ? `${formatPercent(computed.monthly.savingsRate)} savings rate`
                : 'Log income for rate'
            }
          />
          <KpiMetric
            label="Investments"
            value={formatINR(computed.assets.totalInvestmentsValue)}
            meta={`Bank ${formatINRCompact(computed.assets.totalBankBalance)} · excl. reserve`}
          />
          <KpiMetric
            label="Outstanding Loans"
            value={formatINR(computed.liabilities.totalOutstanding)}
            meta={`${computed.liabilities.activeLoanCount} active loan${computed.liabilities.activeLoanCount === 1 ? '' : 's'}`}
          />
          <KpiMetric
            label="Monthly EMI"
            value={formatINR(computed.liabilities.totalMonthlyEmi)}
            meta={
              computed.monthly.income > 0
                ? `${formatPercent(computed.emiRatio)} of monthly income`
                : 'No income logged'
            }
            tone={computed.emiRatio > 40 ? 'negative' : computed.emiRatio > 30 ? 'caution' : 'default'}
          />
          <KpiMetric
            label="Recurring Commitments"
            value={formatINR(computed.recurringCommitments)}
            meta={`SIP/inv ${formatINRCompact(computed.assets.monthlyRecurringTotal)} + EMI ${formatINRCompact(computed.liabilities.totalMonthlyEmi)}`}
          />
          <KpiMetric
            label="Emergency Fund"
            value={formatINR(computed.emergencyBalance)}
            meta={`${computed.emergency.coverageMonths.toFixed(1)} mo of essential spend`}
            tone={
              computed.emergency.coverageMonths >= state.profile.emergencyMonthsTarget
                ? 'positive'
                : computed.emergency.coverageMonths >= 3
                ? 'caution'
                : 'default'
            }
          />
        </div>
      </Surface>

      {/* Cashflow chart + Transparent Financial Health Assessment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Surface className="lg:col-span-7 p-6 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Income vs Expenses
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                6-month trend ending {formatYearMonthLabel(selectedYearMonth)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('reports')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
            >
              Full report <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[260px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={computed.cashflowSeries} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v: number) => formatINRCompact(v)}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip content={<ChartTooltip formatter={formatINR} />} />
                <Bar dataKey="Income" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Bar dataKey="Expenses" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Surface>

        <Surface className="lg:col-span-5 p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Financial Health Check
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Plain-language evaluation derived directly from your recorded data
            </p>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {computed.insights.map((item) => (
              <li key={item.key} className="py-3 first:pt-1 last:pb-0 space-y-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.label}
                  </span>
                  <span className={`text-xs font-medium whitespace-nowrap ${statusTone(item.status)}`}>
                    {statusLabel(item.status)} · <span className="font-mono tabular-nums">{item.metric}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.summary}
                </p>
              </li>
            ))}
          </ul>
        </Surface>
      </div>

      {/* Financial Goals section */}
      <Surface className="p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Financial Goals
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Track target corpus, current progress, and monthly contribution pace
            </p>
          </div>
          <PrimaryButton onClick={openNewGoal}>
            <Plus className="w-4 h-4" />
            Add goal
          </PrimaryButton>
        </div>

        {state.goals.length === 0 ? (
          <EmptyState
            title="No financial goals yet"
            description="Create a goal for a home down payment, vacation, vehicle, or milestone to monitor progress alongside your net worth."
            actionLabel="Add first goal"
            onAction={openNewGoal}
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.goals.map((goal) => {
              const pct = goal.targetAmount > 0 ? Math.min(100, (goal.currentAmount / goal.targetAmount) * 100) : 0;
              const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
              return (
                <div key={goal.id} className="py-4 first:pt-2 last:pb-1 space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {goal.name}
                        {goal.isSample ? (
                          <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-400">
                            · Sample
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Target {formatDateDisplay(goal.targetDate)}
                        {goal.monthlyTarget > 0 ? ` · ${formatINR(goal.monthlyTarget)}/mo plan` : ''}
                        {goal.notes ? ` · ${goal.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                          {formatINR(goal.currentAmount)} / {formatINR(goal.targetAmount)}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {formatPercent(pct)} funded · {formatINR(remaining)} left
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditGoal(goal)}
                        aria-label={`Edit goal ${goal.name}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingGoal(goal)}
                        aria-label={`Delete goal ${goal.name}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-teal-700 dark:bg-teal-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Surface>

      <Modal
        open={goalModalOpen}
        title={editingGoal ? 'Edit Goal' : 'Add Financial Goal'}
        onClose={() => setGoalModalOpen(false)}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <FormField label="Goal name" htmlFor="goal-name">
            <input
              id="goal-name"
              type="text"
              className={inputClass}
              placeholder="e.g. Home Down Payment"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Target amount (₹)" htmlFor="goal-target">
              <input
                id="goal-target"
                type="number"
                min="1"
                step="any"
                className={`${inputClass} font-mono tabular-nums`}
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
              />
            </FormField>
            <FormField label="Current allocated (₹)" htmlFor="goal-current">
              <input
                id="goal-current"
                type="number"
                min="0"
                step="any"
                className={`${inputClass} font-mono tabular-nums`}
                value={goalCurrent}
                onChange={(e) => setGoalCurrent(e.target.value)}
              />
            </FormField>
            <FormField label="Target date" htmlFor="goal-date">
              <input
                id="goal-date"
                type="date"
                className={inputClass}
                value={goalDate}
                onChange={(e) => setGoalDate(e.target.value)}
              />
            </FormField>
            <FormField label="Planned monthly saving (₹)" htmlFor="goal-monthly">
              <input
                id="goal-monthly"
                type="number"
                min="0"
                step="any"
                className={`${inputClass} font-mono tabular-nums`}
                value={goalMonthly}
                onChange={(e) => setGoalMonthly(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Notes (optional)" htmlFor="goal-notes">
            <textarea
              id="goal-notes"
              rows={2}
              className={inputClass}
              value={goalNotes}
              onChange={(e) => setGoalNotes(e.target.value)}
            />
          </FormField>
          <FormError message={goalError} />
          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit" disabled={goalSaving}>
              {goalSaving ? 'Saving…' : editingGoal ? 'Update goal' : 'Save goal'}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setGoalModalOpen(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingGoal)}
        title="Delete goal?"
        message={`This will permanently remove "${deletingGoal?.name ?? ''}".`}
        onCancel={() => setDeletingGoal(null)}
        onConfirm={async () => {
          if (!deletingGoal) return;
          await deleteGoal(deletingGoal.id);
          setDeletingGoal(null);
        }}
      />
    </div>
  );
}
