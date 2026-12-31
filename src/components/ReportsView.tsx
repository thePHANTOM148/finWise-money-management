import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Camera } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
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
  groupAssetsByCategory,
  groupExpensesByCategory,
} from '../utils/calculations';
import {
  formatINR,
  formatINRCompact,
  formatPercent,
  formatYearMonthLabel,
} from '../utils/format';
import { ChartTooltip, KpiMetric, MonthStepper, PrimaryButton, Surface, YearStepper } from './ui';

export function ReportsView() {
  const { state, selectedYearMonth, setSelectedYearMonth, captureCurrentSnapshot } = useFinance();
  const [scope, setScope] = useState<'monthly' | 'yearly'>('monthly');
  const [capturing, setCapturing] = useState(false);

  const selectedYear = selectedYearMonth.slice(0, 4);

  const report = useMemo(() => {
    if (!state) return null;
    const prefix = scope === 'monthly' ? selectedYearMonth : selectedYear;
    const txInScope = state.transactions.filter((t) => t.date.startsWith(prefix));
    const income = txInScope.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = txInScope.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const recordedInvested = txInScope
      .filter((t) => t.type === 'investment')
      .reduce((s, t) => s + t.amount, 0);
    const savings = income - expenses;
    const savingsRate = income > 0 ? (savings / income) * 100 : 0;

    const paymentsInScope = state.emiPayments.filter((p) => p.paidDate.startsWith(prefix));
    const loanPrincipalPaid = paymentsInScope.reduce((s, p) => s + p.principalPortion, 0);
    const loanInterestPaid = paymentsInScope.reduce((s, p) => s + p.interestPortion, 0);

    const emergencyBalance = calculateEmergencyBalance(state.emergencyEvents);
    const assets = calculateAssetTotals(state.assets, emergencyBalance);
    const liabilities = calculateLiabilityTotals(state.loans);
    const netWorth = calculateNetWorth(assets.totalAssets, liabilities.totalOutstanding);
    const scheduledInvestmentContributions =
      scope === 'monthly' ? assets.monthlyInvestmentCommitments : assets.monthlyInvestmentCommitments * 12;
    const investmentContributions =
      recordedInvested > 0 ? recordedInvested : scheduledInvestmentContributions;

    const monthlyCur = calculateMonthlyTotals(state.transactions, selectedYearMonth);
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
    const emiRatio = calculateEmiToIncomeRatio(liabilities.totalMonthlyEmi, monthlyCur.income);
    const budgetStatuses = calculateBudgetStatuses(
      state.budgets,
      state.transactions,
      selectedYearMonth,
      state.profile.budgetRolloverEnabled
    );
    const insights = buildFinancialHealthInsights({
      income: monthlyCur.income,
      expenses: monthlyCur.expenses,
      savingsRate: monthlyCur.savingsRate,
      emiToIncomeRatio: emiRatio,
      totalMonthlyEmi: liabilities.totalMonthlyEmi,
      emergencyCoverageMonths: emergency.coverageMonths,
      emergencyTargetMonths: state.profile.emergencyMonthsTarget,
      budgetStatuses,
      goals: state.goals,
    });

    const categorySpending = groupExpensesByCategory(state.transactions, prefix);
    const assetMix = groupAssetsByCategory(state.assets);
    if (emergencyBalance > 0) {
      assetMix.push({ category: 'Emergency Fund', value: emergencyBalance });
      assetMix.sort((a, b) => b.value - a.value);
    }

    const netWorthSeries = [...state.snapshots]
      .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth))
      .map((s) => ({
        month: formatYearMonthLabel(s.yearMonth),
        NetWorth: s.netWorth,
        Assets: s.totalAssets,
        Liabilities: s.totalLiabilities,
      }));

    return {
      income,
      expenses,
      savings,
      savingsRate,
      loanPrincipalPaid,
      loanInterestPaid,
      assets,
      liabilities,
      netWorth,
      investmentContributions,
      recordedInvested,
      budgetStatuses,
      insights,
      categorySpending,
      assetMix,
      netWorthSeries,
    };
  }, [state, scope, selectedYearMonth, selectedYear]);

  if (!state || !report) return null;

  const handleSnapshot = async () => {
    setCapturing(true);
    try {
      await captureCurrentSnapshot();
    } finally {
      setCapturing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Financial Reports &amp; Health
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {scope === 'monthly'
              ? `Monthly view for ${formatYearMonthLabel(selectedYearMonth)}`
              : `Yearly summary for ${selectedYear}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['monthly', 'yearly'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setScope(m)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  scope === m
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {m === 'monthly' ? 'Monthly' : 'Yearly'}
              </button>
            ))}
          </div>
          {scope === 'monthly' ? (
            <MonthStepper yearMonth={selectedYearMonth} onChange={setSelectedYearMonth} />
          ) : (
            <YearStepper
              year={Number(selectedYear)}
              onChange={(nextYear) =>
                setSelectedYearMonth(`${nextYear}-${selectedYearMonth.slice(5, 7)}`)
              }
            />
          )}
          <PrimaryButton onClick={handleSnapshot} disabled={capturing}>
            <Camera className="w-4 h-4" />
            Save monthly snapshot
          </PrimaryButton>
        </div>
      </div>

      <Surface className="p-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiMetric label="Income" value={formatINR(report.income)} meta={scope === 'monthly' ? formatYearMonthLabel(selectedYearMonth) : selectedYear} />
        <KpiMetric label="Expenses" value={formatINR(report.expenses)} meta="Excl. loan principal" />
        <KpiMetric
          label="Savings Rate"
          value={report.income > 0 ? formatPercent(report.savingsRate) : '—'}
          tone={report.savingsRate >= 20 ? 'positive' : report.savingsRate >= 0 ? 'caution' : 'negative'}
          meta={`Net ${formatINR(report.savings)}`}
        />
        <KpiMetric label="Current Net Worth" value={formatINR(report.netWorth)} meta={`Liabilities ${formatINR(report.liabilities.totalOutstanding)}`} />
        <KpiMetric
          label={report.recordedInvested > 0 ? 'Invested from Cashflow' : 'Est. Investment Outflow'}
          value={formatINR(report.investmentContributions)}
          meta={report.recordedInvested > 0 ? 'Recorded investment transfers' : 'Based on recurring schedule'}
        />
        <KpiMetric label="Loan Principal Repaid" value={formatINR(report.loanPrincipalPaid)} meta="Reduces liabilities" />
        <KpiMetric label="Loan Interest Paid" value={formatINR(report.loanInterestPaid)} meta="Tracked separately" />
        <KpiMetric label="Total Liabilities" value={formatINR(report.liabilities.totalOutstanding)} meta={`${report.liabilities.activeLoanCount} active loans`} />
      </Surface>

      {/* Net Worth Progression + Asset Allocation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Surface className="lg:col-span-7 p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Net Worth Progression
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Save a monthly snapshot at the end of each month to build your longitudinal trend.
          </p>
          {report.netWorthSeries.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No snapshots saved yet. Click “Save monthly snapshot” to record today’s balance sheet.
            </p>
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={report.netWorthSeries} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v: number) => formatINRCompact(v)} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={68} />
                  <Tooltip content={<ChartTooltip formatter={formatINR} />} />
                  <Line type="monotone" dataKey="NetWorth" stroke="#0F766E" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Assets" stroke="#64748B" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-5 p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Asset Composition
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Current value across included asset classes
          </p>
          {report.assetMix.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Add assets or emergency cash to view allocation.
            </p>
          ) : (
            <div className="space-y-3">
              {report.assetMix.map((item) => {
                const pct = report.assets.totalAssets > 0 ? (item.value / report.assets.totalAssets) * 100 : 0;
                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-700 dark:text-slate-300">{item.category}</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatINR(item.value)} · {formatPercent(pct)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-teal-700 dark:bg-teal-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Surface>
      </div>

      {/* Category spending + Health insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Surface className="lg:col-span-6 p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Category-wise Spending
          </h3>
          {report.categorySpending.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No expense entries in this period.
            </p>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.categorySpending.slice(0, 8)} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(148,163,184,0.22)" />
                  <XAxis type="number" tickFormatter={(v: number) => formatINRCompact(v)} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="category" width={108} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip formatter={formatINR} />} />
                  <Bar dataKey="value" fill="#0F766E" radius={[0, 4, 4, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-6 p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Data-Driven Financial Assessment
          </h3>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {report.insights.map((item) => (
              <li key={item.key} className="py-3 first:pt-0 last:pb-0">
                <div className="flex justify-between gap-3">
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.label}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {item.metric}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.summary}
                </p>
              </li>
            ))}
          </ul>
        </Surface>
      </div>

      {/* Budget Performance Table */}
      <Surface className="overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Budget Performance ({formatYearMonthLabel(selectedYearMonth)})
          </h3>
        </div>
        {report.budgetStatuses.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No monthly budgets set for {formatYearMonthLabel(selectedYearMonth)}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-left">
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium text-right">Budget</th>
                  <th className="px-4 py-3 font-medium text-right">Actual Spent</th>
                  <th className="px-4 py-3 font-medium text-right">Variance</th>
                  <th className="px-4 py-3 font-medium text-right">Consumed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {report.budgetStatuses.map((b) => (
                  <tr key={b.category}>
                    <td className="px-4 py-3 text-slate-900 dark:text-slate-100">{b.category}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">{formatINR(b.effectiveBudget)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">{formatINR(b.spent)}</td>
                    <td className={`px-4 py-3 text-right font-mono tabular-nums ${b.remaining < 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                      {b.remaining < 0 ? `−${formatINR(Math.abs(b.remaining))}` : `+${formatINR(b.remaining)}`}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{formatPercent(b.percentConsumed, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Surface>
    </div>
  );
}
