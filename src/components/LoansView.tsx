import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { LOAN_TYPE_LABELS, type LoanRecord, type LoanType } from '../types/finance';
import {
  calculateLiabilityTotals,
  getLoanDueStatus,
  simulateAmortization,
  splitEmiPayment,
} from '../utils/calculations';
import {
  advanceDateByMonths,
  computeNextDueDate,
  formatDateDisplay,
  formatINR,
  formatINRCompact,
  formatPercent,
  formatYearMonthLabel,
  generateId,
  getCurrentYearMonth,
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
  KpiMetric,
  Modal,
  PrimaryButton,
  SecondaryButton,
  Surface,
  inputClass,
} from './ui';

export function LoansView() {
  const {
    state,
    saveLoan,
    deleteLoan,
    recordEmiPayment,
    deleteEmiPayment,
    saveAsset,
    saveTransaction,
    deleteTransaction,
  } = useFinance();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LoanRecord | null>(null);
  const [deleting, setDeleting] = useState<LoanRecord | null>(null);

  const [payingLoan, setPayingLoan] = useState<LoanRecord | null>(null);
  const [payType, setPayType] = useState<'emi' | 'prepayment'>('emi');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payNotes, setPayNotes] = useState('');
  const [deductFromBank, setDeductFromBank] = useState(true);
  const [selectedBankId, setSelectedBankId] = useState('');
  const [payErr, setPayErr] = useState('');

  // Simulator controls
  const [simLoanId, setSimLoanId] = useState('');
  const [extraMonthly, setExtraMonthly] = useState('2000');
  const [oneTimePrepay, setOneTimePrepay] = useState('0');

  // Form fields
  const [name, setName] = useState('');
  const [loanType, setLoanType] = useState<LoanType>('two_wheeler');
  const [originalAmount, setOriginalAmount] = useState('');
  const [outstandingPrincipal, setOutstandingPrincipal] = useState('');
  const [interestRate, setInterestRate] = useState('');
  const [monthlyEmi, setMonthlyEmi] = useState('');
  const [startDate, setStartDate] = useState('');
  const [totalTenure, setTotalTenure] = useState('36');
  const [remainingTenure, setRemainingTenure] = useState('36');
  const [emiDueDay, setEmiDueDay] = useState('5');
  const [nextPaymentDate, setNextPaymentDate] = useState('');
  const [lenderName, setLenderName] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const bankAccounts = useMemo(
    () => state.assets.filter((a) => a.category === 'bank_savings'),
    [state]
  );

  const activeLoans = useMemo(
    () => state?.loans.filter((l) => l.status === 'active' && l.outstandingPrincipal > 0) ?? [],
    [state]
  );

  const selectedSimLoan =
    activeLoans.find((l) => l.id === simLoanId) ?? activeLoans[0] ?? null;

  const simulation = useMemo(() => {
    if (!selectedSimLoan) return null;
    const baseYM = getCurrentYearMonth();
    const extra = Math.max(0, Number(extraMonthly) || 0);
    const lump = Math.max(0, Number(oneTimePrepay) || 0);
    const baseline = simulateAmortization(
      selectedSimLoan.outstandingPrincipal,
      selectedSimLoan.interestRate,
      selectedSimLoan.monthlyEmi,
      0,
      0,
      baseYM
    );
    const accelerated = simulateAmortization(
      selectedSimLoan.outstandingPrincipal,
      selectedSimLoan.interestRate,
      selectedSimLoan.monthlyEmi,
      extra,
      lump,
      baseYM
    );
    const maxLen = Math.max(baseline.schedule.length, accelerated.schedule.length);
    const chartData = Array.from({ length: Math.min(maxLen, 60) }, (_, i) => {
      const b = baseline.schedule[i];
      const a = accelerated.schedule[i];
      const month = b?.month ?? a?.month ?? i + 1;
      return {
        label: `M${month}`,
        Baseline: b?.balance ?? 0,
        Accelerated: a?.balance ?? 0,
      };
    });
    return {
      baseline,
      accelerated,
      monthsSaved: Math.max(0, baseline.months - accelerated.months),
      interestSaved: Math.max(0, baseline.totalInterest - accelerated.totalInterest),
      chartData,
    };
  }, [selectedSimLoan, extraMonthly, oneTimePrepay]);

  if (!state) return null;

  const totals = calculateLiabilityTotals(state.loans);
  const todayDay = new Date().getDate();
  const currentYM = getCurrentYearMonth();

  const openAdd = () => {
    setEditing(null);
    setName('');
    setLoanType('two_wheeler');
    setOriginalAmount('');
    setOutstandingPrincipal('');
    setInterestRate('');
    setMonthlyEmi('');
    setStartDate(getTodayISO());
    setTotalTenure('36');
    setRemainingTenure('36');
    setEmiDueDay('5');
    setNextPaymentDate(computeNextDueDate(5));
    setLenderName('');
    setNotes('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (l: LoanRecord) => {
    setEditing(l);
    setName(l.name);
    setLoanType(l.loanType);
    setOriginalAmount(String(l.originalAmount));
    setOutstandingPrincipal(String(l.outstandingPrincipal));
    setInterestRate(String(l.interestRate));
    setMonthlyEmi(String(l.monthlyEmi));
    setStartDate(l.startDate);
    setTotalTenure(String(l.totalTenureMonths));
    setRemainingTenure(String(l.remainingTenureMonths));
    setEmiDueDay(String(l.emiDueDay));
    setNextPaymentDate(l.nextPaymentDate || computeNextDueDate(l.emiDueDay));
    setLenderName(l.lenderName);
    setNotes(l.notes);
    setError('');
    setModalOpen(true);
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Loan name is required.');
    const orig = validatePositiveAmount(originalAmount, 'Original loan amount');
    if (typeof orig === 'string') return setError(orig);
    const out = validateNonNegativeAmount(outstandingPrincipal, 'Outstanding principal');
    if (typeof out === 'string') return setError(out);
    const rate = validateNonNegativeAmount(interestRate, 'Interest rate');
    if (typeof rate === 'string') return setError(rate);
    if (rate > 100) return setError('Interest rate must be between 0% and 100%.');
    const emi = validateNonNegativeAmount(monthlyEmi, 'Monthly EMI');
    if (typeof emi === 'string') return setError(emi);
    const tMonths = Math.max(1, Math.min(600, Math.round(Number(totalTenure) || 0)));
    const rMonths = Math.max(0, Math.min(600, Math.round(Number(remainingTenure) || 0)));
    const due = Math.max(1, Math.min(31, Math.round(Number(emiDueDay) || 1)));

    const resolvedNextDate =
      out === 0
        ? ''
        : /^\d{4}-\d{2}-\d{2}$/.test(nextPaymentDate)
        ? nextPaymentDate
        : computeNextDueDate(due);

    setSaving(true);
    try {
      await saveLoan(
        {
          id: editing?.id ?? generateId('loan'),
          name: name.trim().slice(0, 120),
          loanType,
          originalAmount: orig,
          outstandingPrincipal: out,
          interestRate: rate,
          monthlyEmi: emi,
          startDate,
          totalTenureMonths: tMonths,
          remainingTenureMonths: rMonths,
          emiDueDay: due,
          nextPaymentDate: resolvedNextDate,
          lenderName: lenderName.trim().slice(0, 120),
          status: out === 0 ? 'closed' : 'active',
          notes: notes.trim().slice(0, 400),
          isSample: editing?.isSample ?? false,
        },
        !editing
      );
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save loan.');
    } finally {
      setSaving(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingLoan) return;
    setPayErr('');
    const amt = validatePositiveAmount(payAmount, 'Payment amount');
    if (typeof amt === 'string') return setPayErr(amt);
    const split = splitEmiPayment(payingLoan.outstandingPrincipal, payingLoan.interestRate, amt, payType);
    const isClosed = split.newOutstanding <= 0.5;

    let nextRemaining = payingLoan.remainingTenureMonths;
    if (isClosed) {
      nextRemaining = 0;
    } else if (payType === 'emi') {
      nextRemaining = Math.max(0, payingLoan.remainingTenureMonths - 1);
    } else {
      const recalc = simulateAmortization(
        split.newOutstanding,
        payingLoan.interestRate,
        payingLoan.monthlyEmi,
        0,
        0,
        payDate.slice(0, 7)
      );
      if (!recalc.cannotAmortize && recalc.months > 0) {
        nextRemaining = Math.min(payingLoan.remainingTenureMonths, recalc.months);
      }
    }

    const baseDueDate =
      payingLoan.nextPaymentDate && /^\d{4}-\d{2}-\d{2}$/.test(payingLoan.nextPaymentDate)
        ? payingLoan.nextPaymentDate
        : computeNextDueDate(payingLoan.emiDueDay);

    const updatedNextPaymentDate = isClosed
      ? ''
      : payType === 'emi'
      ? advanceDateByMonths(baseDueDate, 1, payingLoan.emiDueDay)
      : baseDueDate;

    const updatedLoan: LoanRecord = {
      ...payingLoan,
      outstandingPrincipal: isClosed ? 0 : split.newOutstanding,
      remainingTenureMonths: nextRemaining,
      nextPaymentDate: updatedNextPaymentDate,
      status: isClosed ? 'closed' : 'active',
    };

    const chosenBank =
      deductFromBank && bankAccounts.length > 0
        ? bankAccounts.find((b) => b.id === selectedBankId) ?? bankAccounts[0]
        : null;

    let createdTxId = '';
    if (chosenBank) {
      createdTxId = generateId('tx');
      await saveTransaction(
        {
          id: createdTxId,
          type: 'loan_emi',
          amount: amt,
          category: payType === 'prepayment' ? 'Loan Prepayment' : 'Loan EMI',
          date: payDate,
          description: `${payingLoan.name} ${payType === 'prepayment' ? 'Prepayment' : 'EMI'}`.slice(0, 140),
          paymentMethod: 'bank_transfer',
          notes: payNotes.trim().slice(0, 400),
          linkedBankId: chosenBank.id,
          linkedLoanId: payingLoan.id,
          isSample: payingLoan.isSample,
        },
        true
      );
      await saveAsset(
        {
          ...chosenBank,
          currentValue: Math.max(0, Math.round((chosenBank.currentValue - amt) * 100) / 100),
        },
        false
      );
    }

    await recordEmiPayment(
      {
        id: generateId('emi'),
        loanId: payingLoan.id,
        amount: amt,
        principalPortion: split.principalPortion,
        interestPortion: split.interestPortion,
        paidDate: payDate,
        yearMonth: payDate.slice(0, 7),
        paymentType: payType,
        notes: payNotes.trim().slice(0, 240),
        ...(chosenBank ? { linkedBankId: chosenBank.id } : {}),
        ...(createdTxId ? { linkedTransactionId: createdTxId } : {}),
        isSample: payingLoan.isSample,
      },
      updatedLoan
    );
    setPayingLoan(null);
  };

  const handleDeletePayment = async (p: typeof state.emiPayments[number]) => {
    const loan = state.loans.find((l) => l.id === p.loanId);
    if (loan) {
      const restoredPrincipal = Math.min(
        loan.originalAmount || loan.outstandingPrincipal + p.principalPortion,
        Math.round((loan.outstandingPrincipal + p.principalPortion) * 100) / 100
      );
      const restoredRemaining =
        p.paymentType === 'emi'
          ? Math.min(loan.totalTenureMonths || 600, loan.remainingTenureMonths + 1)
          : loan.remainingTenureMonths;
      const restoredNextDate =
        p.paymentType === 'emi' && loan.nextPaymentDate
          ? advanceDateByMonths(loan.nextPaymentDate, -1, loan.emiDueDay)
          : loan.nextPaymentDate || computeNextDueDate(loan.emiDueDay);

      await saveLoan(
        {
          ...loan,
          outstandingPrincipal: restoredPrincipal,
          remainingTenureMonths: restoredRemaining,
          nextPaymentDate: restoredNextDate,
          status: restoredPrincipal > 0 ? 'active' : 'closed',
        },
        false
      );
    }

    if (p.linkedBankId) {
      const bank = state.assets.find((a) => a.id === p.linkedBankId);
      if (bank) {
        await saveAsset(
          {
            ...bank,
            currentValue: Math.round((bank.currentValue + p.amount) * 100) / 100,
          },
          false
        );
      }
    }

    if (p.linkedTransactionId) {
      const txExists = state.transactions.some((t) => t.id === p.linkedTransactionId);
      if (txExists) {
        await deleteTransaction(p.linkedTransactionId);
      }
    }

    await deleteEmiPayment(p.id);
  };

  const sortedPayments = [...state.emiPayments].sort((a, b) => b.paidDate.localeCompare(a.paidDate));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Loans &amp; EMI Tracker
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track existing loans, principal vs interest splits, overdue EMIs, and repayment simulation
          </p>
        </div>
        <PrimaryButton onClick={openAdd}>
          <Plus className="w-4 h-4" />
          Add loan
        </PrimaryButton>
      </div>

      <Surface className="p-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiMetric label="Total Outstanding Principal" value={formatINR(totals.totalOutstanding)} meta={`${totals.activeLoanCount} active loan${totals.activeLoanCount === 1 ? '' : 's'}`} />
        <KpiMetric label="Monthly EMI Commitments" value={formatINR(totals.totalMonthlyEmi)} meta="Combined monthly outflow" />
        <KpiMetric label="Repayment Progress" value={formatPercent(totals.repaymentProgress)} meta={`Original ${formatINR(totals.totalOriginal)}`} tone="positive" />
        <KpiMetric label="Payments Logged" value={String(state.emiPayments.length)} meta="Across all loans" />
      </Surface>

      {/* Loan list */}
      <Surface className="p-6">
        {state.loans.length === 0 ? (
          <EmptyState
            title="No loans recorded"
            description="Add existing two-wheeler, personal, home, or education loans to track remaining principal, upcoming due dates, and interest reduction."
            actionLabel="Add first loan"
            onAction={openAdd}
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.loans.map((loan) => {
              const todayISO = getTodayISO();
              const dueStatus = getLoanDueStatus(loan, state.emiPayments, currentYM, todayDay, todayISO);
              const nextDueDisplay =
                loan.status === 'active' && loan.outstandingPrincipal > 0
                  ? loan.nextPaymentDate || computeNextDueDate(loan.emiDueDay)
                  : '';
              const repaidPct =
                loan.originalAmount > 0
                  ? Math.min(100, ((loan.originalAmount - loan.outstandingPrincipal) / loan.originalAmount) * 100)
                  : 0;
              const est = simulateAmortization(
                loan.outstandingPrincipal,
                loan.interestRate,
                loan.monthlyEmi,
                0,
                0,
                currentYM
              );

              const statusColor =
                dueStatus === 'overdue'
                  ? 'text-red-700 dark:text-red-400'
                  : dueStatus === 'paid' || dueStatus === 'closed'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400';

              const statusLabel =
                dueStatus === 'overdue'
                  ? `Overdue (${formatDateDisplay(nextDueDisplay)})`
                  : dueStatus === 'paid'
                  ? `Paid this month · Next ${formatDateDisplay(nextDueDisplay)}`
                  : dueStatus === 'closed'
                  ? 'Closed'
                  : `Next payment ${formatDateDisplay(nextDueDisplay)}`;

              return (
                <div key={loan.id} className="py-5 first:pt-1 last:pb-1 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {loan.name}
                        {loan.isSample ? (
                          <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-400">
                            · Sample
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {LOAN_TYPE_LABELS[loan.loanType]}
                        {loan.lenderName ? ` · ${loan.lenderName}` : ''} · {loan.interestRate}% p.a. ·{' '}
                        <span className={`font-medium ${statusColor}`}>{statusLabel}</span>
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                        EMI {formatINR(loan.monthlyEmi)} ·{' '}
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {loan.remainingTenureMonths} of {loan.totalTenureMonths} EMIs left
                        </span>
                        {loan.status === 'active' && !est.cannotAmortize
                          ? ` · Est. closure ${formatYearMonthLabel(est.closureYearMonth)}`
                          : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-left lg:text-right mr-2">
                        <p className="text-xs text-slate-500 dark:text-slate-400">Outstanding</p>
                        <p className="text-lg font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(loan.outstandingPrincipal)}
                        </p>
                      </div>
                      {loan.status === 'active' && loan.outstandingPrincipal > 0 ? (
                        <SecondaryButton
                          onClick={() => {
                            setPayingLoan(loan);
                            setPayType('emi');
                            setPayAmount(String(loan.monthlyEmi));
                            setPayDate(getTodayISO());
                            setPayNotes('');
                            setDeductFromBank(bankAccounts.length > 0);
                            setSelectedBankId(bankAccounts[0]?.id ?? '');
                            setPayErr('');
                          }}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Mark EMI paid
                        </SecondaryButton>
                      ) : null}
                      {loan.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => openEdit(loan)}
                          aria-label={`Edit loan ${loan.name}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setDeleting(loan)}
                        aria-label={`Delete loan ${loan.name}`}
                        className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-teal-700 dark:bg-teal-500 rounded-full"
                        style={{ width: `${repaidPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatPercent(repaidPct)} principal repaid ({formatINR(Math.max(0, loan.originalAmount - loan.outstandingPrincipal))} of {formatINR(loan.originalAmount)})
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Surface>

      {/* Loan Repayment Simulator */}
      {selectedSimLoan && simulation ? (
        <Surface className="p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Repayment &amp; Prepayment Simulator
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Standard reducing-balance amortization assuming constant interest rate and no prepayment penalty.
              </p>
            </div>
            <select
              aria-label="Select loan to simulate"
              value={selectedSimLoan.id}
              onChange={(e) => setSimLoanId(e.target.value)}
              className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-800 dark:text-slate-100"
            >
              {activeLoans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({formatINR(l.outstandingPrincipal)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <FormField label="Extra monthly payment (₹)" htmlFor="sim-extra">
              <input id="sim-extra" type="number" min="0" step="500" className={`${inputClass} font-mono tabular-nums`} value={extraMonthly} onChange={(e) => setExtraMonthly(e.target.value)} />
            </FormField>
            <FormField label="One-time lump prepayment (₹)" htmlFor="sim-lump">
              <input id="sim-lump" type="number" min="0" step="1000" className={`${inputClass} font-mono tabular-nums`} value={oneTimePrepay} onChange={(e) => setOneTimePrepay(e.target.value)} />
            </FormField>
            <div className="flex flex-col justify-center px-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Interest Saved</p>
              <p className="text-xl font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                {formatINR(simulation.interestSaved)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Base {formatINR(simulation.baseline.totalInterest)} → {formatINR(simulation.accelerated.totalInterest)}
              </p>
            </div>
            <div className="flex flex-col justify-center px-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Time Saved</p>
              <p className="text-xl font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400 mt-0.5">
                {simulation.monthsSaved} months
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Closes {formatYearMonthLabel(simulation.accelerated.closureYearMonth)}
              </p>
            </div>
          </div>

          {simulation.baseline.cannotAmortize ? (
            <FormError message="Current monthly EMI is less than monthly interest accrued — loan balance cannot amortize without raising payment." />
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={simulation.chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v: number) => formatINRCompact(v)} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={68} />
                  <Tooltip content={<ChartTooltip formatter={formatINR} />} />
                  <Area type="monotone" dataKey="Baseline" stroke="#94A3B8" fill="#94A3B8" fillOpacity={0.14} strokeWidth={2} />
                  <Area type="monotone" dataKey="Accelerated" stroke="#0F766E" fill="#0F766E" fillOpacity={0.2} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>
      ) : null}

      {/* Payment history */}
      <Surface className="overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            EMI &amp; Prepayment History
          </h3>
        </div>
        {sortedPayments.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No EMI payments logged yet. Use “Mark EMI paid” on any active loan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-left">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Loan · Type</th>
                  <th className="px-4 py-3 font-medium text-right">Principal</th>
                  <th className="px-4 py-3 font-medium text-right">Interest</th>
                  <th className="px-4 py-3 font-medium text-right">Total Paid</th>
                  <th className="px-4 py-3 font-medium text-right w-16">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedPayments.map((p) => {
                  const loan = state.loans.find((l) => l.id === p.loanId);
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatDateDisplay(p.paidDate)}
                      </td>
                      <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                        {loan?.name ?? 'Loan'} · <span className="text-xs text-slate-500">{p.paymentType === 'prepayment' ? 'Prepayment' : 'EMI'}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatINR(p.principalPortion)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {formatINR(p.interestPortion)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                        {formatINR(p.amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeletePayment(p)}
                          aria-label={`Delete payment ${p.id}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      {/* Add/Edit Loan Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit Loan' : 'Add Loan'}
        subtitle="Enter existing loan balances accurately to track remaining tenure and amortization."
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveLoan} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Loan name" htmlFor="l-name">
              <input id="l-name" type="text" required className={inputClass} placeholder="e.g. Two-Wheeler Loan" value={name} onChange={(e) => setName(e.target.value)} />
            </FormField>
            <FormField label="Loan type" htmlFor="l-type">
              <select id="l-type" className={inputClass} value={loanType} onChange={(e) => setLoanType(e.target.value as LoanType)}>
                {Object.entries(LOAN_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Original loan amount (₹)" htmlFor="l-orig">
              <input id="l-orig" type="number" min="1" step="any" required className={`${inputClass} font-mono tabular-nums`} value={originalAmount} onChange={(e) => setOriginalAmount(e.target.value)} />
            </FormField>
            <FormField label="Current outstanding principal (₹)" htmlFor="l-out">
              <input id="l-out" type="number" min="0" step="any" required className={`${inputClass} font-mono tabular-nums`} value={outstandingPrincipal} onChange={(e) => setOutstandingPrincipal(e.target.value)} />
            </FormField>
            <FormField label="Annual interest rate (%)" htmlFor="l-rate">
              <input id="l-rate" type="number" min="0" max="100" step="any" required className={`${inputClass} font-mono tabular-nums`} value={interestRate} onChange={(e) => setInterestRate(e.target.value)} />
            </FormField>
            <FormField label="Monthly EMI (₹)" htmlFor="l-emi">
              <input id="l-emi" type="number" min="0" step="any" required className={`${inputClass} font-mono tabular-nums`} value={monthlyEmi} onChange={(e) => setMonthlyEmi(e.target.value)} />
            </FormField>
            <FormField label="Total tenure (months)" htmlFor="l-tot">
              <input id="l-tot" type="number" min="1" max="600" className={`${inputClass} font-mono tabular-nums`} value={totalTenure} onChange={(e) => setTotalTenure(e.target.value)} />
            </FormField>
            <FormField label="Remaining tenure (months)" htmlFor="l-rem">
              <input id="l-rem" type="number" min="0" max="600" className={`${inputClass} font-mono tabular-nums`} value={remainingTenure} onChange={(e) => setRemainingTenure(e.target.value)} />
            </FormField>
            <FormField label="EMI due day of month (1–31)" htmlFor="l-due">
              <input
                id="l-due"
                type="number"
                min="1"
                max="31"
                className={`${inputClass} font-mono tabular-nums`}
                value={emiDueDay}
                onChange={(e) => {
                  const val = e.target.value;
                  setEmiDueDay(val);
                  if (!editing && Number(val) >= 1 && Number(val) <= 31) {
                    setNextPaymentDate(computeNextDueDate(Number(val)));
                  }
                }}
              />
            </FormField>
            <FormField label="Next EMI payment date" htmlFor="l-next">
              <input
                id="l-next"
                type="date"
                required
                className={inputClass}
                value={nextPaymentDate}
                onChange={(e) => setNextPaymentDate(e.target.value)}
              />
            </FormField>
            <FormField label="Lender name" htmlFor="l-lender">
              <input id="l-lender" type="text" className={inputClass} placeholder="e.g. HDFC Bank, SBI" value={lenderName} onChange={(e) => setLenderName(e.target.value)} />
            </FormField>
            <FormField label="Loan start date" htmlFor="l-start">
              <input id="l-start" type="date" className={inputClass} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </FormField>
          </div>
          <FormField label="Notes (optional)" htmlFor="l-notes">
            <textarea id="l-notes" rows={2} className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FormField>
          <FormError message={error} />
          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Update loan' : 'Save loan'}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      {/* Mark EMI Paid / Prepayment Modal */}
      <Modal
        open={Boolean(payingLoan)}
        title={`Record Payment — ${payingLoan?.name ?? ''}`}
        subtitle="Automatically splits principal reduction vs interest charge on reducing balance."
        onClose={() => setPayingLoan(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handlePaySubmit} className="space-y-4">
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-full">
            {(['emi', 'prepayment'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPayType(t)}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                  payType === t
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t === 'emi' ? 'Regular EMI' : 'Principal Prepayment'}
              </button>
            ))}
          </div>
          <FormField label="Payment amount (₹)" htmlFor="pay-amt">
            <input id="pay-amt" type="number" min="1" step="any" required className={`${inputClass} font-mono tabular-nums`} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
          </FormField>
          <FormField label="Payment date" htmlFor="pay-date">
            <input id="pay-date" type="date" required className={inputClass} value={payDate} onChange={(e) => setPayDate(e.target.value)} />
          </FormField>
          {payingLoan && Number(payAmount) > 0 ? (() => {
            const preview = splitEmiPayment(payingLoan.outstandingPrincipal, payingLoan.interestRate, Number(payAmount), payType);
            const willClose = preview.newOutstanding <= 0.5;
            let previewRemaining = payingLoan.remainingTenureMonths;
            if (willClose) {
              previewRemaining = 0;
            } else if (payType === 'emi') {
              previewRemaining = Math.max(0, payingLoan.remainingTenureMonths - 1);
            } else {
              const est = simulateAmortization(
                preview.newOutstanding,
                payingLoan.interestRate,
                payingLoan.monthlyEmi,
                0,
                0,
                payDate.slice(0, 7)
              );
              if (!est.cannotAmortize && est.months > 0) {
                previewRemaining = Math.min(payingLoan.remainingTenureMonths, est.months);
              }
            }
            const curNextDue =
              payingLoan.nextPaymentDate && /^\d{4}-\d{2}-\d{2}$/.test(payingLoan.nextPaymentDate)
                ? payingLoan.nextPaymentDate
                : computeNextDueDate(payingLoan.emiDueDay);
            const nextDueAfter = willClose
              ? ''
              : payType === 'emi'
              ? advanceDateByMonths(curNextDue, 1, payingLoan.emiDueDay)
              : curNextDue;
            return (
              <div className="text-xs rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-3 space-y-1 font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">Principal reduction</span>
                  <span className="text-emerald-700 dark:text-emerald-400">{formatINR(preview.principalPortion)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Interest portion</span>
                  <span className="text-slate-700 dark:text-slate-300">{formatINR(preview.interestPortion)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500">New balance</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{formatINR(willClose ? 0 : preview.newOutstanding)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">EMIs remaining</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {payingLoan.remainingTenureMonths} → {previewRemaining}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Next payment</span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {willClose ? 'Loan closed' : formatDateDisplay(nextDueAfter)}
                  </span>
                </div>
              </div>
            );
          })() : null}

          {bankAccounts.length > 0 ? (() => {
            const activeBank =
              bankAccounts.find((b) => b.id === selectedBankId) ?? bankAccounts[0];
            const parsedPayAmt = Number(payAmount);
            const hasValidPayAmt = Number.isFinite(parsedPayAmt) && parsedPayAmt > 0;
            return (
              <div className="space-y-2.5 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70">
                <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deductFromBank}
                    onChange={(e) => setDeductFromBank(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>
                    Deduct from{' '}
                    <strong className="font-medium text-slate-900 dark:text-slate-100">
                      {activeBank.name}
                    </strong>{' '}
                    balance ({formatINR(activeBank.currentValue)}) &amp; record in Cashflow
                  </span>
                </label>
                {deductFromBank && bankAccounts.length > 1 ? (
                  <select
                    aria-label="Bank account to deduct EMI from"
                    className={inputClass}
                    value={activeBank.id}
                    onChange={(e) => setSelectedBankId(e.target.value)}
                  >
                    {bankAccounts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({formatINR(b.currentValue)})
                      </option>
                    ))}
                  </select>
                ) : null}
                {deductFromBank && hasValidPayAmt ? (
                  <p
                    className={`text-xs font-mono tabular-nums ${
                      parsedPayAmt > activeBank.currentValue
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Bank balance: {formatINR(activeBank.currentValue)} →{' '}
                    {formatINR(Math.max(0, activeBank.currentValue - parsedPayAmt))}
                    {parsedPayAmt > activeBank.currentValue ? ' (exceeds current balance)' : ''}
                  </p>
                ) : null}
              </div>
            );
          })() : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Add a Bank Account inside Transactions (Cashflow) to deduct EMI payments automatically.
            </p>
          )}

          <FormField label="Notes (optional)" htmlFor="pay-notes">
            <input id="pay-notes" type="text" className={inputClass} value={payNotes} onChange={(e) => setPayNotes(e.target.value)} />
          </FormField>
          <FormError message={payErr} />
          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit">Confirm payment</PrimaryButton>
            <SecondaryButton type="button" onClick={() => setPayingLoan(null)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete loan?"
        message={`This will delete "${deleting?.name ?? ''}" and its linked EMI payment history.`}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteLoan(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
