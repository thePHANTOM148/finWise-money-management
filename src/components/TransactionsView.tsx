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
import { Landmark, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  ASSET_CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  INVESTMENT_CATEGORIES,
  LOAN_EMI_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  type AssetCategory,
  type AssetRecord,
  type PaymentMethod,
  type TransactionRecord,
  type TransactionType,
} from '../types/finance';
import {
  calculateEmergencyBalance,
  calculateMonthlyTotals,
  groupExpensesByCategory,
} from '../utils/calculations';
import {
  formatDateDisplay,
  formatINR,
  formatINRCompact,
  formatYearMonthLabel,
  generateId,
  getTodayISO,
  validateNonNegativeAmount,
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

const EMERGENCY_FUND_TARGET = '__emergency_fund__';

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
    deleteAsset,
    saveEmergencyEvent,
    deleteEmergencyEvent,
  } = useFinance();

  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('month'); // 'month' | 'all' | 'YYYY'
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionRecord | null>(null);
  const [deleting, setDeleting] = useState<TransactionRecord | null>(null);
  const [revertAssetOnDelete, setRevertAssetOnDelete] = useState(true);
  const [revertBankOnDelete, setRevertBankOnDelete] = useState(true);
  const [revertEmergencyOnDelete, setRevertEmergencyOnDelete] = useState(true);

  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(getTodayISO());
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [notes, setNotes] = useState('');
  const [linkedAssetId, setLinkedAssetId] = useState('');
  const [applyToAsset, setApplyToAsset] = useState(true);
  const [linkedBankId, setLinkedBankId] = useState('');
  const [applyToBank, setApplyToBank] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Bank account management modals
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<AssetRecord | null>(null);
  const [bankName, setBankName] = useState('');
  const [bankInstitution, setBankInstitution] = useState('');
  const [bankBalance, setBankBalance] = useState('');
  const [bankNotes, setBankNotes] = useState('');
  const [bankError, setBankError] = useState('');
  const [bankSaving, setBankSaving] = useState(false);

  const [quickBank, setQuickBank] = useState<AssetRecord | null>(null);
  const [quickBalanceVal, setQuickBalanceVal] = useState('');
  const [quickError, setQuickError] = useState('');
  const [deletingBankAccount, setDeletingBankAccount] = useState<AssetRecord | null>(null);

  const availableYears = useMemo(() => {
    const years = new Set<string>([selectedYearMonth.slice(0, 4)]);
    state?.transactions.forEach((t) => years.add(t.date.slice(0, 4)));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [state, selectedYearMonth]);

  const bankAccounts = useMemo(
    () => (state?.assets ?? []).filter((a) => a.category === 'bank_savings'),
    [state]
  );

  const totalBankBalance = useMemo(
    () => bankAccounts.reduce((s, a) => s + a.currentValue, 0),
    [bankAccounts]
  );

  const emergencyBalance = useMemo(
    () => calculateEmergencyBalance(state?.emergencyEvents ?? []),
    [state]
  );

  const investableAssets = useMemo(
    () =>
      (state?.assets ?? []).filter(
        (a) =>
          a.category !== 'bank_savings' &&
          !(a.category === 'lic_policy' && !a.isInvestmentComponentKnown)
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
    if (!state) return { income: 0, expenses: 0, invested: 0, loanEmi: 0, savings: 0, savingsRate: 0 };
    if (yearFilter === 'month') {
      return calculateMonthlyTotals(state.transactions, selectedYearMonth);
    }
    const income = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const invested = filtered.filter((t) => t.type === 'investment').reduce((s, t) => s + t.amount, 0);
    const loanEmi = filtered.filter((t) => t.type === 'loan_emi').reduce((s, t) => s + t.amount, 0);
    const savings = income - expenses;
    return {
      income,
      expenses,
      invested,
      loanEmi,
      savings,
      savingsRate: income > 0 ? (savings / income) * 100 : 0,
    };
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
    setLinkedBankId(bankAccounts[0]?.id ?? '');
    setApplyToBank(true);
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
    setLinkedBankId(tx.linkedBankId ?? '');
    setApplyToBank(false);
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
        : nextType === 'loan_emi'
        ? LOAN_EMI_CATEGORIES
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
    if (assetId === EMERGENCY_FUND_TARGET) {
      setCategory('Emergency Fund');
      if (!editing) {
        setDescription('Transfer to Emergency Fund');
      }
      return;
    }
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
      const isEmergencyTransfer =
        !editing && txType === 'investment' && linkedAssetId === EMERGENCY_FUND_TARGET;
      const assetLink =
        txType === 'investment' && linkedAssetId !== EMERGENCY_FUND_TARGET ? linkedAssetId : '';
      const bankLink = editing
        ? editing.linkedBankId ?? ''
        : paymentMethod !== 'cash' && applyToBank && linkedBankId
        ? linkedBankId
        : '';

      let emergencyEventId = editing?.linkedEmergencyEventId ?? '';
      if (isEmergencyTransfer && applyToAsset) {
        emergencyEventId = generateId('ef');
        await saveEmergencyEvent(
          {
            id: emergencyEventId,
            eventType: 'deposit',
            amount: amt,
            date,
            description: description.trim().slice(0, 140),
            isSample: false,
          },
          true
        );
      }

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
          linkedAssetId: assetLink,
          linkedBankId: bankLink,
          ...(emergencyEventId ? { linkedEmergencyEventId: emergencyEventId } : {}),
          ...(editing?.linkedLoanId ? { linkedLoanId: editing.linkedLoanId } : {}),
          isSample: editing?.isSample ?? false,
        },
        !editing
      );

      // Keep the linked investment asset's balance in sync when adding a new investment transfer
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

      // Keep the linked bank account balance in sync when adding a new non-cash transaction
      if (!editing && bankLink) {
        const bank = state.assets.find((a) => a.id === bankLink);
        if (bank) {
          const delta = txType === 'income' ? amt : -amt;
          const nextBal = Math.max(0, Math.round((bank.currentValue + delta) * 100) / 100);
          await saveAsset(
            {
              ...bank,
              currentValue: nextBal,
              totalInvested: nextBal,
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
    if (deleting.linkedBankId && revertBankOnDelete) {
      const bank = state.assets.find((a) => a.id === deleting.linkedBankId);
      if (bank) {
        const reverseDelta = deleting.type === 'income' ? -deleting.amount : deleting.amount;
        const nextBal = Math.max(0, Math.round((bank.currentValue + reverseDelta) * 100) / 100);
        await saveAsset(
          {
            ...bank,
            currentValue: nextBal,
            totalInvested: nextBal,
          },
          false
        );
      }
    }
    if (deleting.linkedEmergencyEventId && revertEmergencyOnDelete) {
      const exists = state.emergencyEvents.some((e) => e.id === deleting.linkedEmergencyEventId);
      if (exists) {
        await deleteEmergencyEvent(deleting.linkedEmergencyEventId);
      }
    }
    await deleteTransaction(deleting.id);
    setDeleting(null);
  };

  const openAddBank = () => {
    setEditingBank(null);
    setBankName('');
    setBankInstitution('');
    setBankBalance('');
    setBankNotes('');
    setBankError('');
    setBankModalOpen(true);
  };

  const openEditBank = (acc: AssetRecord) => {
    setEditingBank(acc);
    setBankName(acc.name);
    setBankInstitution(acc.institution);
    setBankBalance(String(acc.currentValue));
    setBankNotes(acc.notes);
    setBankError('');
    setBankModalOpen(true);
  };

  const handleBankSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBankError('');
    if (!bankName.trim()) {
      setBankError('Account name is required.');
      return;
    }
    const bal = validateNonNegativeAmount(bankBalance, 'Current balance');
    if (typeof bal === 'string') {
      setBankError(bal);
      return;
    }
    setBankSaving(true);
    try {
      await saveAsset(
        {
          id: editingBank?.id ?? generateId('bank'),
          name: bankName.trim().slice(0, 100),
          category: 'bank_savings',
          initialAmount: editingBank?.initialAmount ?? bal,
          totalInvested: bal,
          currentValue: bal,
          monthlyContribution: 0,
          contributionFrequency: 'none',
          startDate: editingBank?.startDate ?? getTodayISO(),
          maturityDate: '',
          expectedMaturityValue: 0,
          institution: bankInstitution.trim().slice(0, 100),
          notes: bankNotes.trim().slice(0, 400),
          employeeContribution: 0,
          employerContribution: 0,
          sipDate: 5,
          folioRef: editingBank?.folioRef ?? '',
          policyDurationYears: 0,
          premiumPaymentTermYears: 0,
          premiumsPaid: 0,
          totalPremiums: 0,
          nextPremiumDueDate: '',
          linkedAssetId: '',
          isInvestmentComponentKnown: true,
          isSample: editingBank?.isSample ?? false,
        },
        !editingBank
      );
      setBankModalOpen(false);
    } catch (err) {
      setBankError(err instanceof Error ? err.message : 'Unable to save bank account.');
    } finally {
      setBankSaving(false);
    }
  };

  const handleQuickBalanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickBank) return;
    setQuickError('');
    const bal = validateNonNegativeAmount(quickBalanceVal, 'Balance');
    if (typeof bal === 'string') {
      setQuickError(bal);
      return;
    }
    await saveAsset(
      {
        ...quickBank,
        currentValue: bal,
        totalInvested: bal,
      },
      false
    );
    setQuickBank(null);
  };

  const handleDeleteBankConfirm = async () => {
    if (!deletingBankAccount) return;
    await deleteAsset(deletingBankAccount.id);
    setDeletingBankAccount(null);
  };

  const allCategories = [
    ...INCOME_CATEGORIES,
    ...EXPENSE_CATEGORIES,
    ...INVESTMENT_CATEGORIES,
    ...LOAN_EMI_CATEGORIES,
  ];
  const deletingAsset =
    deleting?.type === 'investment' && deleting.linkedAssetId
      ? state.assets.find((a) => a.id === deleting.linkedAssetId)
      : null;
  const deletingBank =
    deleting?.linkedBankId
      ? state.assets.find((a) => a.id === deleting.linkedBankId)
      : null;
  const deletingEmergencyEvent =
    deleting?.linkedEmergencyEventId
      ? state.emergencyEvents.find((e) => e.id === deleting.linkedEmergencyEventId)
      : null;
  const selectedBankForForm =
    bankAccounts.find((b) => b.id === linkedBankId) ?? bankAccounts[0] ?? null;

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
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-2">
          <div className="w-fit">
            <MonthStepper
              yearMonth={selectedYearMonth}
              onChange={(next) => {
                setSelectedYearMonth(next);
                setYearFilter('month');
              }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 w-full sm:w-auto sm:flex sm:items-center">
            <button
              type="button"
              onClick={() => openAdd('income')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white shadow-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">Income</span>
              <span className="hidden sm:inline">Add income</span>
            </button>
            <button
              type="button"
              onClick={() => openAdd('investment')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Invest</span>
            </button>
            <button
              type="button"
              onClick={() => openAdd('expense')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500 text-white shadow-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">Expense</span>
              <span className="hidden sm:inline">Add expense</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bank Balance card */}
      <Surface className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-400 shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Bank Balance
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {bankAccounts.length === 0
                  ? 'Add a bank account to track available cash and auto-sync entries & EMIs'
                  : `${bankAccounts.length} account${bankAccounts.length === 1 ? '' : 's'} · tracked separately from Investments`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total available
              </p>
              <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(totalBankBalance)}
              </p>
            </div>
            <SecondaryButton onClick={openAddBank}>
              <Plus className="w-4 h-4" />
              Add bank account
            </SecondaryButton>
          </div>
        </div>

        {bankAccounts.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 pt-4">
            No bank accounts added yet. Once added, income adds to your balance while expenses, investments, and loan EMIs deduct from it.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
            {bankAccounts.map((acc) => (
              <div
                key={acc.id}
                className="py-3 first:pt-3 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {acc.name}
                    {acc.isSample ? (
                      <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-400">
                        · Sample
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {acc.institution || 'Bank account'}
                    {acc.notes ? ` · ${acc.notes}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
                  <span className="text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {formatINR(acc.currentValue)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickBank(acc);
                      setQuickBalanceVal(String(acc.currentValue));
                      setQuickError('');
                    }}
                    className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    Update balance
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditBank(acc)}
                    aria-label={`Edit ${acc.name}`}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingBankAccount(acc)}
                    aria-label={`Delete ${acc.name}`}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Surface>

      {/* Summary bar + breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Surface className="lg:col-span-5 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-4 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-sm text-slate-600 dark:text-slate-400">Income</span>
              <span className="text-xl font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {formatINR(monthlySummary.income)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-sm text-slate-600 dark:text-slate-400">Expenses</span>
              <span className="text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(monthlySummary.expenses)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-sm text-slate-600 dark:text-slate-400">Invested / Reserve</span>
              <span className="text-xl font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                {formatINR(monthlySummary.invested)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-sm text-slate-600 dark:text-slate-400">Loan EMIs</span>
              <span className="text-xl font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                {formatINR(monthlySummary.loanEmi)}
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
            Investments and loan EMIs are tracked separately from everyday consumption expenses.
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
            <div className="inline-flex flex-wrap p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
              {(['all', 'income', 'expense', 'investment', 'loan_emi'] as const).map((t) => (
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
                    : t === 'investment'
                    ? 'Invested'
                    : 'Loan EMIs'}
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
                  const linkedBank = tx.linkedBankId
                    ? state.assets.find((a) => a.id === tx.linkedBankId)
                    : null;
                  const linkedLoan = tx.linkedLoanId
                    ? state.loans.find((l) => l.id === tx.linkedLoanId)
                    : null;
                  const subtitleParts: string[] = [];
                  if (linked) subtitleParts.push(`Asset: ${linked.name}`);
                  if (tx.linkedEmergencyEventId || tx.category === 'Emergency Fund') {
                    subtitleParts.push('Emergency Fund');
                  }
                  if (linkedLoan) subtitleParts.push(`Loan: ${linkedLoan.name}`);
                  if (linkedBank) subtitleParts.push(`Bank: ${linkedBank.name}`);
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
                        {subtitleParts.length > 0 ? (
                          <p
                            className={`text-xs ${
                              tx.type === 'loan_emi'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-teal-700 dark:text-teal-400'
                            }`}
                          >
                            {subtitleParts.join(' · ')}
                          </p>
                        ) : tx.notes ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">
                            {tx.notes}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {tx.type === 'investment'
                          ? 'Invest · '
                          : tx.type === 'loan_emi'
                          ? 'EMI · '
                          : ''}
                        {tx.category} · {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : tx.type === 'investment'
                            ? 'text-teal-700 dark:text-teal-400'
                            : tx.type === 'loan_emi'
                            ? 'text-amber-700 dark:text-amber-400'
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
                              setRevertBankOnDelete(true);
                              setRevertEmergencyOnDelete(true);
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
            ? linkedAssetId === EMERGENCY_FUND_TARGET
              ? 'Move to Emergency Fund'
              : 'Invest / Move Funds'
            : txType === 'income'
            ? 'Add Income'
            : 'Add Expense'
        }
        subtitle={
          txType === 'investment'
            ? linkedAssetId === EMERGENCY_FUND_TARGET
              ? 'Transfers funds from your bank balance into your Emergency Fund without counting it as an expense.'
              : 'Records the contribution in Cashflow without counting it as an expense, and updates your asset or Emergency Fund.'
            : txType === 'loan_emi'
            ? 'Loan EMI entry recorded from Loans & EMIs. To adjust principal or EMI count, manage it in Loans & EMIs.'
            : undefined
        }
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {txType !== 'loan_emi' ? (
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
          ) : null}

          {txType === 'investment' ? (
            <div className="space-y-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="tx-asset"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Destination (Asset or Emergency Fund)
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
                <option value={EMERGENCY_FUND_TARGET}>
                  Emergency Fund ({formatINR(emergencyBalance)})
                </option>
                {investableAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {ASSET_CATEGORY_LABELS[a.category]} ({formatINR(a.currentValue)})
                  </option>
                ))}
                <option value="">No specific target (track in Cashflow only)</option>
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
                    {linkedAssetId === EMERGENCY_FUND_TARGET
                      ? 'Also add this amount as a deposit inside Emergency Fund.'
                      : "Also add this amount to the asset's Total Invested and Current Value (uncheck if your balance already includes it)."}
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
                  : txType === 'loan_emi'
                  ? LOAN_EMI_CATEGORIES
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

          {!editing && paymentMethod !== 'cash' && selectedBankForForm ? (
            <div className="space-y-2.5 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70">
              <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyToBank}
                  onChange={(e) => setApplyToBank(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>
                  {txType === 'income' ? 'Add to' : 'Deduct from'}{' '}
                  <strong className="font-medium text-slate-900 dark:text-slate-100">
                    {selectedBankForForm.name}
                  </strong>{' '}
                  balance ({formatINR(selectedBankForForm.currentValue)})
                </span>
              </label>
              {applyToBank && bankAccounts.length > 1 ? (
                <select
                  aria-label="Bank account"
                  className={inputClass}
                  value={linkedBankId}
                  onChange={(e) => setLinkedBankId(e.target.value)}
                >
                  {bankAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({formatINR(acc.currentValue)})
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
          ) : null}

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

      {deletingAsset || deletingBank || deletingEmergencyEvent ? (
        <Modal
          open={Boolean(deleting)}
          title={
            deleting?.type === 'investment'
              ? deletingEmergencyEvent
                ? 'Delete emergency fund transfer?'
                : 'Delete investment entry?'
              : deleting?.type === 'loan_emi'
              ? 'Delete loan EMI entry?'
              : 'Delete transaction?'
          }
          onClose={() => setDeleting(null)}
          maxWidth="max-w-sm"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              This will permanently remove &ldquo;{deleting?.description ?? ''}&rdquo; (
              {formatINR(deleting?.amount ?? 0)}).
            </p>
            {deletingAsset ? (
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
            ) : null}
            {deletingEmergencyEvent ? (
              <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={revertEmergencyOnDelete}
                  onChange={(e) => setRevertEmergencyOnDelete(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-teal-700"
                />
                <span>
                  Also remove {formatINR(deleting?.amount ?? 0)} from Emergency Fund balance.
                </span>
              </label>
            ) : null}
            {deletingBank ? (
              <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={revertBankOnDelete}
                  onChange={(e) => setRevertBankOnDelete(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-teal-700"
                />
                <span>
                  {deleting?.type === 'income'
                    ? `Also subtract ${formatINR(deleting.amount)} from ${deletingBank.name} balance.`
                    : `Also add ${formatINR(deleting?.amount ?? 0)} back to ${deletingBank.name} balance.`}
                </span>
              </label>
            ) : null}
            {deleting?.type === 'loan_emi' ? (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                To also restore the loan&apos;s remaining EMI count and balance, delete the payment inside Loans &amp; EMIs instead.
              </p>
            ) : null}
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

      {/* Add / Edit Bank Account Modal */}
      <Modal
        open={bankModalOpen}
        title={editingBank ? 'Edit Bank Account' : 'Add Bank Account'}
        subtitle="Track your available bank cash inside Cashflow instead of Investments."
        onClose={() => setBankModalOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleBankSubmit} className="space-y-4">
          <FormField label="Account name" htmlFor="bank-name">
            <input
              id="bank-name"
              type="text"
              required
              className={inputClass}
              placeholder="e.g. HDFC Savings Account"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
            />
          </FormField>
          <FormField label="Bank / Institution" htmlFor="bank-inst">
            <input
              id="bank-inst"
              type="text"
              className={inputClass}
              placeholder="e.g. HDFC Bank, SBI, ICICI"
              value={bankInstitution}
              onChange={(e) => setBankInstitution(e.target.value)}
            />
          </FormField>
          <FormField label="Current balance (₹)" htmlFor="bank-balance">
            <input
              id="bank-balance"
              type="number"
              min="0"
              step="any"
              required
              className={`${inputClass} font-mono tabular-nums`}
              placeholder="e.g. 68000"
              value={bankBalance}
              onChange={(e) => setBankBalance(e.target.value)}
            />
          </FormField>
          <FormField label="Notes (optional)" htmlFor="bank-notes">
            <textarea
              id="bank-notes"
              rows={2}
              className={inputClass}
              placeholder="e.g. Salary & daily UPI account"
              value={bankNotes}
              onChange={(e) => setBankNotes(e.target.value)}
            />
          </FormField>
          <FormError message={bankError} />
          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit" disabled={bankSaving}>
              {bankSaving
                ? 'Saving…'
                : editingBank
                ? 'Update account'
                : 'Save account'}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setBankModalOpen(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      {/* Quick Update Bank Balance Modal */}
      <Modal
        open={Boolean(quickBank)}
        title="Update Bank Balance"
        subtitle={
          quickBank
            ? `${quickBank.name} · currently ${formatINR(quickBank.currentValue)}`
            : undefined
        }
        onClose={() => setQuickBank(null)}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleQuickBalanceSubmit} className="space-y-4">
          <FormField label="New balance (₹)" htmlFor="quick-bank-balance">
            <input
              id="quick-bank-balance"
              type="number"
              min="0"
              step="any"
              required
              className={`${inputClass} font-mono tabular-nums`}
              value={quickBalanceVal}
              onChange={(e) => setQuickBalanceVal(e.target.value)}
            />
          </FormField>
          <FormError message={quickError} />
          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit">Save balance</PrimaryButton>
            <SecondaryButton type="button" onClick={() => setQuickBank(null)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingBankAccount)}
        title="Delete bank account?"
        message={`This will remove "${deletingBankAccount?.name ?? ''}" (${formatINR(deletingBankAccount?.currentValue ?? 0)}) from your Bank Balance and Net Worth.`}
        onCancel={() => setDeletingBankAccount(null)}
        onConfirm={handleDeleteBankConfirm}
      />
    </div>
  );
}
