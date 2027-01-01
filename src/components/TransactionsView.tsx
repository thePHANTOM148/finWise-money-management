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
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  ASSET_CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  INVESTMENT_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  type AssetCategory,
  type PaymentMethod,
  type TransactionRecord,
  type TransactionType,
} from '../types/finance';
import { calculateMonthlyTotals, groupExpensesByCategory } from '../utils/calculations';
import {
  formatDateDisplay,
  formatINR,
  formatINRCompact,
  formatYearMonthLabel,
  generateId,
  getTodayISO,
  validatePositiveAmount,
} from '../utils/format';
import {
  ChartTooltip,
  ConfirmDialog,
  EmptyState,
  FormError,
  FormField,
  Modal,
  MonthStepper,
  PrimaryButton,
  SecondaryButton,
  Surface,
  inputClass,
} from './ui';

function mapAssetCategoryToInvestLabel(cat: AssetCategory): string {
  switch (cat) {
    case 'mutual_funds':
    case 'sip':
      return 'Mutual Funds / SIP';
    case 'epf':
      return 'EPF';
    case 'fixed_deposit':
      return 'Fixed Deposit';
    case 'recurring_deposit':
      return 'Recurring Deposit';
    case 'post_office':
      return 'Post Office Scheme';
    case 'bank_savings':
      return 'Bank Savings';
    case 'gold':
      return 'Gold';
    case 'cash':
      return 'Cash Reserve';
    default:
      return 'Other Investment';
  }
}

export function TransactionsView() {
  const {
    state,
    selectedYearMonth,
    setSelectedYearMonth,
    setActiveSection,
    saveTransaction,
    deleteTransaction,
    saveAsset,
  } = useFinance();

  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('month'); // 'month' | 'all' | 'YYYY'
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionRecord | null>(null);
  const [deleting, setDeleting] = useState<TransactionRecord | null>(null);
  const [revertAssetOnDelete, setRevertAssetOnDelete] = useState(true);

  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(getTodayISO());
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [notes, setNotes] = useState('');
  const [linkedAssetId, setLinkedAssetId] = useState('');
  const [applyToAsset, setApplyToAsset] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const availableYears = useMemo(() => {
    const years = new Set<string>([selectedYearMonth.slice(0, 4)]);
    state?.transactions.forEach((t) => years.add(t.date.slice(0, 4)));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [state, selectedYearMonth]);

  const investableAssets = useMemo(
    () =>
      (state?.assets ?? []).filter(
        (a) => !(a.category === 'lic_policy' && !a.isInvestmentComponentKnown)
      ),
    [state]
  );

  const filtered = useMemo(() => {
    if (!state) return [];
    const q = searchQuery.trim().toLowerCase();
    return state.transactions
      .filter((tx) => {
        if (yearFilter === 'month' && !tx.date.startsWith(selectedYearMonth)) return false;
        if (yearFilter !== 'month' && yearFilter !== 'all' && !tx.date.startsWith(yearFilter))
          return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (
          q &&
          !tx.description.toLowerCase().includes(q) &&
          !tx.category.toLowerCase().includes(q) &&
          !tx.notes.toLowerCase().includes(q)
        )
          return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state, yearFilter, selectedYearMonth, typeFilter, categoryFilter, searchQuery]);

  const monthlySummary = useMemo(() => {
    if (!state) return { income: 0, expenses: 0, invested: 0, savings: 0, savingsRate: 0 };
    if (yearFilter === 'month') {
      return calculateMonthlyTotals(state.transactions, selectedYearMonth);
    }
    const income = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const invested = filtered.filter((t) => t.type === 'investment').reduce((s, t) => s + t.amount, 0);
    const savings = income - expenses;
    return { income, expenses, invested, savings, savingsRate: income > 0 ? (savings / income) * 100 : 0 };
  }, [state, filtered, yearFilter, selectedYearMonth]);

  const breakdownData = useMemo(() => {
    if (!state) return [];
    const scope = yearFilter === 'month' ? selectedYearMonth : yearFilter === 'all' ? '' : yearFilter;
    return groupExpensesByCategory(state.transactions, scope).slice(0, 8);
  }, [state, yearFilter, selectedYearMonth]);

  if (!state) return null;

  const openAdd = (defaultType: TransactionType = 'expense') => {
    setEditing(null);
    setTxType(defaultType);
    const firstAsset = investableAssets[0];
    if (defaultType === 'investment' && firstAsset) {
      setLinkedAssetId(firstAsset.id);
      setCategory(mapAssetCategoryToInvestLabel(firstAsset.category));
      setDescription(`Contribution to ${firstAsset.name}`.slice(0, 140));
      setApplyToAsset(true);
    } else {
      setLinkedAssetId('');
      setCategory(
        defaultType === 'income'
          ? INCOME_CATEGORIES[0]
          : defaultType === 'investment'
          ? INVESTMENT_CATEGORIES[0]
          : EXPENSE_CATEGORIES[0]
      );
      setDescription('');
      setApplyToAsset(true);
    }
    setAmount('');
    setDate(
      selectedYearMonth === getTodayISO().slice(0, 7)
        ? getTodayISO()
        : `${selectedYearMonth}-01`
    );
    setPaymentMethod(defaultType === 'investment' ? 'bank_transfer' : 'upi');
    setNotes('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (tx: TransactionRecord) => {
    setEditing(tx);
    setTxType(tx.type);
    setCategory(tx.category);
    setAmount(String(tx.amount));
    setDate(tx.date);
    setDescription(tx.description);
    setPaymentMethod(tx.paymentMethod);
    setNotes(tx.notes);
    setLinkedAssetId(tx.linkedAssetId ?? '');
    setApplyToAsset(false);
    setError('');
    setModalOpen(true);
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setTxType(nextType);
    const options: readonly string[] =
      nextType === 'income'
        ? INCOME_CATEGORIES
        : nextType === 'investment'
        ? INVESTMENT_CATEGORIES
        : EXPENSE_CATEGORIES;
    if (nextType === 'investment') {
      const firstAsset = investableAssets[0];
      if (!linkedAssetId && firstAsset) {
        setLinkedAssetId(firstAsset.id);
        setCategory(mapAssetCategoryToInvestLabel(firstAsset.category));
        if (!description.trim()) {
          setDescription(`Contribution to ${firstAsset.name}`.slice(0, 140));
        }
      } else if (!options.includes(category)) {
        setCategory(options[0]);
      }
      if (!editing) setApplyToAsset(true);
    } else {
      if (!options.includes(category)) setCategory(options[0]);
    }
  };

  const handleSelectAsset = (assetId: string) => {
    setLinkedAssetId(assetId);
    const chosen = investableAssets.find((a) => a.id === assetId);
    if (chosen) {
      setCategory(mapAssetCategoryToInvestLabel(chosen.category));
      if (!editing) {
        setDescription(`Contribution to ${chosen.name}`.slice(0, 140));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amt = validatePositiveAmount(amount, 'Amount');
    if (typeof amt === 'string') {
      setError(amt);
      return;
    }
    if (!description.trim()) {
      setError('Description is required.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Please pick a valid date.');
      return;
    }
    setSaving(true);
    try {
      const assetLink = txType === 'investment' ? linkedAssetId : '';
      await saveTransaction(
        {
          id: editing?.id ?? generateId('tx'),
          type: txType,
          amount: amt,
          category,
          date,
          description: description.trim().slice(0, 140),
          paymentMethod,
          notes: notes.trim().slice(0, 400),
          ...(assetLink ? { linkedAssetId: assetLink } : { linkedAssetId: '' }),
          isSample: editing?.isSample ?? false,
        },
        !editing
      );

      // Keep the linked asset's balance in sync when adding a new investment transfer
      if (!editing && txType === 'investment' && applyToAsset && assetLink) {
        const target = state.assets.find((a) => a.id === assetLink);
        if (target) {
          await saveAsset(
            {
              ...target,
              totalInvested: Math.round((target.totalInvested + amt) * 100) / 100,
              currentValue: Math.round((target.currentValue + amt) * 100) / 100,
            },
            false
          );
        }
      }

      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    if (
      deleting.type === 'investment' &&
      deleting.linkedAssetId &&
      revertAssetOnDelete
    ) {
      const target = state.assets.find((a) => a.id === deleting.linkedAssetId);
      if (target) {
        await saveAsset(
          {
            ...target,
            totalInvested: Math.max(0, Math.round((target.totalInvested - deleting.amount) * 100) / 100),
            currentValue: Math.max(0, Math.round((target.currentValue - deleting.amount) * 100) / 100),
          },
          false
        );
      }
    }
    await deleteTransaction(deleting.id);
    setDeleting(null);
  };

  const allCategories = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES, ...INVESTMENT_CATEGORIES];
  const deletingAsset =
    deleting?.type === 'investment' && deleting.linkedAssetId
      ? state.assets.find((a) => a.id === deleting.linkedAssetId)
      : null;

  return (
    <div className="space-y-6">
      {/* Header action strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Cashflow Ledger
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {yearFilter === 'month'
              ? `Showing ${formatYearMonthLabel(selectedYearMonth)}`
              : yearFilter === 'all'
              ? 'Showing all recorded dates'
              : `Showing year ${yearFilter}`}{' '}
            · {filtered.length} entr{filtered.length === 1 ? 'y' : 'ies'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthStepper
            yearMonth={selectedYearMonth}
            onChange={(next) => {
              setSelectedYearMonth(next);
              setYearFilter('month');
            }}
          />
          <SecondaryButton onClick={() => openAdd('income')}>
            <Plus className="w-4 h-4" />
            Add income
          </SecondaryButton>
          <SecondaryButton onClick={() => openAdd('investment')}>
            <Plus className="w-4 h-4" />
            Invest in asset
          </SecondaryButton>
          <PrimaryButton onClick={() => openAdd('expense')}>
            <Plus className="w-4 h-4" />
            Add expense
          </PrimaryButton>
        </div>
      </div>

      {/* Summary bar + breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Surface className="lg:col-span-5 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3.5">
            <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-sm text-slate-600 dark:text-slate-400">Income</span>
              <span className="text-xl font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {formatINR(monthlySummary.income)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-sm text-slate-600 dark:text-slate-400">Expenses</span>
              <span className="text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(monthlySummary.expenses)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-sm text-slate-600 dark:text-slate-400">Invested in assets</span>
              <span className="text-xl font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                {formatINR(monthlySummary.invested)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Net cash surplus
              </span>
              <span
                className={`text-xl font-mono tabular-nums font-semibold ${
                  monthlySummary.savings >= 0
                    ? 'text-slate-900 dark:text-slate-100'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {formatINR(monthlySummary.savings)}
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Investments transfer money into your assets and are never counted as consumption expenses.
          </p>
        </Surface>

        <Surface className="lg:col-span-7 p-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Expense Breakdown by Category
          </h3>
          {breakdownData.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-10 text-center">
              No expenses recorded in this period yet.
            </p>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdownData} layout="vertical" margin={{ left: 10, right: 16, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(148,163,184,0.22)" />
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) => formatINRCompact(v)}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={108}
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltip formatter={formatINR} />} />
                  <Bar dataKey="value" fill="#0F766E" radius={[0, 4, 4, 0]} maxBarSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>
      </div>

      {/* Filters + Ledger table */}
      <Surface className="overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
              {(['all', 'income', 'expense', 'investment'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    typeFilter === t
                      ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {t === 'all'
                    ? 'All'
                    : t === 'income'
                    ? 'Income'
                    : t === 'expense'
                    ? 'Expenses'
                    : 'Invested'}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by period"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="min-h-[36px] px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200"
            >
              <option value="month">{formatYearMonthLabel(selectedYearMonth)}</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Full year {y}
                </option>
              ))}
              <option value="all">All dates</option>
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-[36px] px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200"
            >
              <option value="all">All categories</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search transactions"
              placeholder="Search description or notes…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[36px] pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching transactions"
            description="Record income, an expense, or an investment transfer to one of your assets."
            actionLabel="Add expense"
            onAction={() => openAdd('expense')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-left">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Category · Method</th>
                  <th className="px-4 py-3 font-medium text-right">Amount</th>
                  <th className="px-4 py-3 font-medium text-right w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((tx) => {
                  const linked = tx.linkedAssetId
                    ? state.assets.find((a) => a.id === tx.linkedAssetId)
                    : null;
                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap font-mono tabular-nums">
                        {formatDateDisplay(tx.date)}
                      </td>
                      <td className="px-4 py-3 min-w-[180px]">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {tx.description}
                          {tx.isSample ? (
                            <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-400">
                              · Sample
                            </span>
                          ) : null}
                        </p>
                        {linked ? (
                          <p className="text-xs text-teal-700 dark:text-teal-400">
                            Asset: {linked.name}
                          </p>
                        ) : tx.notes ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">
                            {tx.notes}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {tx.type === 'investment' ? 'Invest · ' : ''}
                        {tx.category} · {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : tx.type === 'investment'
                            ? 'text-teal-700 dark:text-teal-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : tx.type === 'investment' ? '→ ' : '−'}
                        {formatINR(tx.amount)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(tx)}
                            aria-label={`Edit ${tx.description}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRevertAssetOnDelete(true);
                              setDeleting(tx);
                            }}
                            aria-label={`Delete ${tx.description}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      <Modal
        open={modalOpen}
        title={
          editing
            ? 'Edit Transaction'
            : txType === 'investment'
            ? 'Invest in Asset'
            : txType === 'income'
            ? 'Add Income'
            : 'Add Expense'
        }
        subtitle={
          txType === 'investment'
            ? 'Records the contribution in Cashflow without counting it as an expense, and optionally updates your asset balance.'
            : undefined
        }
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-full">
            {(['expense', 'income', 'investment'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                  txType === t
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t === 'expense' ? 'Expense' : t === 'income' ? 'Income' : 'Invest'}
              </button>
            ))}
          </div>

          {txType === 'investment' ? (
            <div className="space-y-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="tx-asset"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Target asset
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    setActiveSection('investments');
                  }}
                  className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
                >
                  + Create new asset
                </button>
              </div>
              <select
                id="tx-asset"
                className={inputClass}
                value={linkedAssetId}
                onChange={(e) => handleSelectAsset(e.target.value)}
              >
                <option value="">No specific asset (track in Cashflow only)</option>
                {investableAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {ASSET_CATEGORY_LABELS[a.category]} ({formatINR(a.currentValue)})
                  </option>
                ))}
              </select>
              {!editing && linkedAssetId ? (
                <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyToAsset}
                    onChange={(e) => setApplyToAsset(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>
                    Also add this amount to the asset&apos;s Total Invested and Current Value (uncheck if your balance already includes it).
                  </span>
                </label>
              ) : null}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Amount (₹)" htmlFor="tx-amount">
              <input
                id="tx-amount"
                type="number"
                min="0.01"
                step="any"
                required
                className={`${inputClass} font-mono tabular-nums`}
                placeholder={txType === 'investment' ? 'e.g. 10000' : 'e.g. 1250'}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </FormField>
            <FormField label="Date" htmlFor="tx-date">
              <input
                id="tx-date"
                type="date"
                required
                className={inputClass}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </FormField>
            <FormField label="Category" htmlFor="tx-category">
              <select
                id="tx-category"
                className={inputClass}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {(txType === 'income'
                  ? INCOME_CATEGORIES
                  : txType === 'investment'
                  ? INVESTMENT_CATEGORIES
                  : EXPENSE_CATEGORIES
                ).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Payment method" htmlFor="tx-method">
              <select
                id="tx-method"
                className={inputClass}
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Description" htmlFor="tx-desc">
            <input
              id="tx-desc"
              type="text"
              required
              className={inputClass}
              placeholder={
                txType === 'income'
                  ? 'e.g. Monthly Salary'
                  : txType === 'investment'
                  ? 'e.g. Monthly Nifty 50 SIP'
                  : 'e.g. Dinner with friends'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>

          <FormField label="Notes (optional)" htmlFor="tx-notes">
            <textarea
              id="tx-notes"
              rows={2}
              className={inputClass}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>

          <FormError message={error} />

          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit" disabled={saving}>
              {saving
                ? 'Saving…'
                : editing
                ? 'Update transaction'
                : txType === 'investment'
                ? 'Save investment'
                : 'Save transaction'}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      {deletingAsset ? (
        <Modal
          open={Boolean(deleting)}
          title="Delete investment entry?"
          onClose={() => setDeleting(null)}
          maxWidth="max-w-sm"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              This will permanently remove &ldquo;{deleting?.description ?? ''}&rdquo; (
              {formatINR(deleting?.amount ?? 0)}).
            </p>
            <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={revertAssetOnDelete}
                onChange={(e) => setRevertAssetOnDelete(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-teal-700"
              />
              <span>
                Also subtract {formatINR(deleting?.amount ?? 0)} from {deletingAsset.name}&apos;s
                Invested &amp; Current Value.
              </span>
            </label>
            <div className="flex justify-start gap-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
              >
                Delete
              </button>
              <SecondaryButton onClick={() => setDeleting(null)}>Cancel</SecondaryButton>
            </div>
          </div>
        </Modal>
      ) : (
        <ConfirmDialog
          open={Boolean(deleting)}
          title="Delete transaction?"
          message={`This will permanently remove "${deleting?.description ?? ''}" (${formatINR(deleting?.amount ?? 0)}).`}
          onCancel={() => setDeleting(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
