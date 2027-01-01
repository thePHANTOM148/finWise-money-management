import { useMemo, useState } from 'react';
import { Pencil, Plus, PlusCircle, RefreshCw, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  ASSET_CATEGORY_LABELS,
  CONTRIBUTION_FREQUENCY_LABELS,
  PAYMENT_METHOD_LABELS,
  POLICY_CATEGORIES,
  type AssetCategory,
  type AssetRecord,
  type ContributionFrequency,
  type PaymentMethod,
} from '../types/finance';
import { calculateAssetGain, calculateAssetTotals, calculateEmergencyBalance } from '../utils/calculations';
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

export function InvestmentsView() {
  const { state, saveAsset, deleteAsset, saveTransaction } = useFinance();

  const [categoryFilter, setCategoryFilter] = useState<'all' | AssetCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AssetRecord | null>(null);
  const [deleting, setDeleting] = useState<AssetRecord | null>(null);
  const [updatingBalance, setUpdatingBalance] = useState<AssetRecord | null>(null);
  const [quickValue, setQuickValue] = useState('');
  const [quickInvested, setQuickInvested] = useState('');
  const [quickErr, setQuickErr] = useState('');

  // Quick Add Money / Top-up modal state
  const [toppingUp, setToppingUp] = useState<AssetRecord | null>(null);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [topUpDate, setTopUpDate] = useState(getTodayISO());
  const [topUpMethod, setTopUpMethod] = useState<PaymentMethod>('bank_transfer');
  const [topUpNotes, setTopUpNotes] = useState('');
  const [logInCashflow, setLogInCashflow] = useState(true);
  const [deductFromBank, setDeductFromBank] = useState(true);
  const [selectedBankId, setSelectedBankId] = useState('');
  const [topUpErr, setTopUpErr] = useState('');
  const [topUpSaving, setTopUpSaving] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetCategory>('mutual_funds');
  const [initialAmount, setInitialAmount] = useState('');
  const [totalInvested, setTotalInvested] = useState('');
  const [currentValue, setCurrentValue] = useState('');
  const [monthlyContribution, setMonthlyContribution] = useState('');
  const [contributionFrequency, setContributionFrequency] = useState<ContributionFrequency>('monthly');
  const [startDate, setStartDate] = useState('');
  const [maturityDate, setMaturityDate] = useState('');
  const [expectedMaturityValue, setExpectedMaturityValue] = useState('');
  const [institution, setInstitution] = useState('');
  const [notes, setNotes] = useState('');
  const [employeeContribution, setEmployeeContribution] = useState('');
  const [employerContribution, setEmployerContribution] = useState('');
  const [sipDate, setSipDate] = useState('');
  const [folioRef, setFolioRef] = useState('');
  const [policyDurationYears, setPolicyDurationYears] = useState('');
  const [premiumPaymentTermYears, setPremiumPaymentTermYears] = useState('');
  const [premiumsPaid, setPremiumsPaid] = useState('');
  const [totalPremiums, setTotalPremiums] = useState('');
  const [nextPremiumDueDate, setNextPremiumDueDate] = useState('');
  const [linkedAssetId, setLinkedAssetId] = useState('');
  const [isInvestmentComponentKnown, setIsInvestmentComponentKnown] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => {
    if (!state) return null;
    const efBal = calculateEmergencyBalance(state.emergencyEvents);
    return calculateAssetTotals(state.assets, efBal);
  }, [state]);

  if (!state || !summary) return null;

  const bankAccounts = state.assets.filter((a) => a.category === 'bank_savings');
  const activeBank =
    bankAccounts.find((b) => b.id === selectedBankId) ?? bankAccounts[0] ?? null;
  const parsedTopUpAmount = Number(topUpAmount);
  const hasValidTopUpAmount = Number.isFinite(parsedTopUpAmount) && parsedTopUpAmount > 0;
  const investmentAssets = state.assets.filter((a) => a.category !== 'bank_savings');

  const filteredAssets = investmentAssets
    .filter((a) => categoryFilter === 'all' || a.category === categoryFilter)
    .sort((a, b) => b.currentValue - a.currentValue);

  const mutualFundsOptions = investmentAssets.filter(
    (a) => a.category === 'mutual_funds' && a.id !== editing?.id
  );

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCategory('mutual_funds');
    setInitialAmount('');
    setTotalInvested('');
    setCurrentValue('');
    setMonthlyContribution('');
    setContributionFrequency('monthly');
    setStartDate(getTodayISO());
    setMaturityDate('');
    setExpectedMaturityValue('');
    setInstitution('');
    setNotes('');
    setEmployeeContribution('');
    setEmployerContribution('');
    setSipDate('5');
    setFolioRef('');
    setPolicyDurationYears('');
    setPremiumPaymentTermYears('');
    setPremiumsPaid('');
    setTotalPremiums('');
    setNextPremiumDueDate('');
    setLinkedAssetId('');
    setIsInvestmentComponentKnown(true);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (a: AssetRecord) => {
    setEditing(a);
    setName(a.name);
    setCategory(a.category);
    setInitialAmount(a.initialAmount ? String(a.initialAmount) : '');
    setTotalInvested(a.totalInvested ? String(a.totalInvested) : '');
    setCurrentValue(a.currentValue ? String(a.currentValue) : '');
    setMonthlyContribution(a.monthlyContribution ? String(a.monthlyContribution) : '');
    setContributionFrequency(a.contributionFrequency);
    setStartDate(a.startDate);
    setMaturityDate(a.maturityDate);
    setExpectedMaturityValue(a.expectedMaturityValue ? String(a.expectedMaturityValue) : '');
    setInstitution(a.institution);
    setNotes(a.notes);
    setEmployeeContribution(a.employeeContribution ? String(a.employeeContribution) : '');
    setEmployerContribution(a.employerContribution ? String(a.employerContribution) : '');
    setSipDate(a.sipDate ? String(a.sipDate) : '');
    setFolioRef(a.folioRef);
    setPolicyDurationYears(a.policyDurationYears ? String(a.policyDurationYears) : '');
    setPremiumPaymentTermYears(a.premiumPaymentTermYears ? String(a.premiumPaymentTermYears) : '');
    setPremiumsPaid(a.premiumsPaid ? String(a.premiumsPaid) : '');
    setTotalPremiums(a.totalPremiums ? String(a.totalPremiums) : '');
    setNextPremiumDueDate(a.nextPremiumDueDate);
    setLinkedAssetId(a.linkedAssetId);
    setIsInvestmentComponentKnown(a.isInvestmentComponentKnown);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Investment or asset name is required.');
      return;
    }
    const nums = [
      validateNonNegativeAmount(initialAmount, 'Initial amount'),
      validateNonNegativeAmount(totalInvested, 'Total invested'),
      validateNonNegativeAmount(currentValue, 'Current value'),
      validateNonNegativeAmount(monthlyContribution, 'Contribution amount'),
      validateNonNegativeAmount(expectedMaturityValue, 'Expected maturity value'),
      validateNonNegativeAmount(employeeContribution, 'Employee contribution'),
      validateNonNegativeAmount(employerContribution, 'Employer contribution'),
      validateNonNegativeAmount(policyDurationYears, 'Policy duration'),
      validateNonNegativeAmount(premiumPaymentTermYears, 'Premium payment term'),
      validateNonNegativeAmount(premiumsPaid, 'Premiums paid'),
      validateNonNegativeAmount(totalPremiums, 'Total premiums'),
    ];
    const firstErr = nums.find((v) => typeof v === 'string');
    if (typeof firstErr === 'string') {
      setError(firstErr);
      return;
    }
    const [
      initAmt,
      totInv,
      curVal,
      monCon,
      expMat,
      empCon,
      emprCon,
      polDur,
      premTerm,
      premPaid,
      totPrem,
    ] = nums as number[];

    const parsedSipDay = sipDate ? Math.min(31, Math.max(0, Math.round(Number(sipDate) || 0))) : 0;

    setSaving(true);
    try {
      await saveAsset(
        {
          id: editing?.id ?? generateId('asset'),
          name: name.trim().slice(0, 120),
          category,
          initialAmount: initAmt,
          totalInvested: totInv,
          currentValue: curVal,
          monthlyContribution: monCon,
          contributionFrequency,
          startDate,
          maturityDate,
          expectedMaturityValue: expMat,
          institution: institution.trim().slice(0, 120),
          notes: notes.trim().slice(0, 500),
          employeeContribution: empCon,
          employerContribution: emprCon,
          sipDate: parsedSipDay,
          folioRef: folioRef.trim().slice(0, 60),
          policyDurationYears: polDur,
          premiumPaymentTermYears: premTerm,
          premiumsPaid: premPaid,
          totalPremiums: totPrem,
          nextPremiumDueDate,
          linkedAssetId: category === 'sip' ? linkedAssetId : '',
          isInvestmentComponentKnown:
            category === 'lic_policy' ? isInvestmentComponentKnown : true,
          isSample: editing?.isSample ?? false,
        },
        !editing
      );
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save asset.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updatingBalance) return;
    setQuickErr('');
    const cv = validateNonNegativeAmount(quickValue, 'Current value');
    const ti = validateNonNegativeAmount(quickInvested, 'Total invested');
    if (typeof cv === 'string') return setQuickErr(cv);
    if (typeof ti === 'string') return setQuickErr(ti);
    await saveAsset({ ...updatingBalance, currentValue: cv, totalInvested: ti }, false);
    setUpdatingBalance(null);
  };

  const handleTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toppingUp) return;
    setTopUpErr('');
    const amt = validatePositiveAmount(topUpAmount, 'Amount');
    if (typeof amt === 'string') return setTopUpErr(amt);
    setTopUpSaving(true);
    try {
      const bankToUse =
        deductFromBank && topUpMethod !== 'cash' && activeBank ? activeBank : null;

      await saveAsset(
        {
          ...toppingUp,
          totalInvested: Math.round((toppingUp.totalInvested + amt) * 100) / 100,
          currentValue: Math.round((toppingUp.currentValue + amt) * 100) / 100,
        },
        false
      );

      if (bankToUse) {
        const nextBankBal = Math.max(0, Math.round((bankToUse.currentValue - amt) * 100) / 100);
        await saveAsset(
          {
            ...bankToUse,
            currentValue: nextBankBal,
            totalInvested: nextBankBal,
          },
          false
        );
      }

      if (logInCashflow) {
        const catMap: Record<AssetCategory, string> = {
          mutual_funds: 'Mutual Funds / SIP',
          sip: 'Mutual Funds / SIP',
          epf: 'EPF',
          fixed_deposit: 'Fixed Deposit',
          recurring_deposit: 'Recurring Deposit',
          post_office: 'Post Office Scheme',
          lic_policy: 'Other Investment',
          bank_savings: 'Bank Savings',
          cash: 'Cash Reserve',
          gold: 'Gold',
          other: 'Other Investment',
        };
        await saveTransaction(
          {
            id: generateId('tx'),
            type: 'investment',
            amount: amt,
            category: catMap[toppingUp.category],
            date: topUpDate,
            description: `Contribution to ${toppingUp.name}`.slice(0, 140),
            paymentMethod: topUpMethod,
            notes: topUpNotes.trim().slice(0, 400),
            linkedAssetId: toppingUp.id,
            ...(bankToUse ? { linkedBankId: bankToUse.id } : {}),
            isSample: toppingUp.isSample,
          },
          true
        );
      }
      setToppingUp(null);
    } catch (err) {
      setTopUpErr(err instanceof Error ? err.message : 'Unable to add funds to asset.');
    } finally {
      setTopUpSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Investments &amp; Existing Assets
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track existing balances separately from ongoing monthly contributions and insurance policies
          </p>
        </div>
        <PrimaryButton onClick={openAdd}>
          <Plus className="w-4 h-4" />
          Add asset or policy
        </PrimaryButton>
      </div>

      <Surface className="p-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiMetric
          label="Portfolio Current Value"
          value={formatINR(summary.totalInvestmentsValue)}
          meta="Excl. bank, SIPs & unvalued LIC"
        />
        <KpiMetric
          label="Total Invested Principal"
          value={formatINR(summary.totalInvestedPrincipal)}
          meta="Tracked separately from SIPs"
        />
        <KpiMetric
          label="Unrealised Gain / Loss"
          value={`${summary.totalGain >= 0 ? '+' : ''}${formatINR(summary.totalGain)}`}
          tone={summary.totalGain > 0 ? 'positive' : summary.totalGain < 0 ? 'negative' : 'default'}
          meta={
            summary.totalInvestedPrincipal > 0
              ? formatPercent((summary.totalGain / summary.totalInvestedPrincipal) * 100)
              : '—'
          }
        />
        <KpiMetric
          label="Monthly Recurring Outflow"
          value={formatINR(summary.monthlyRecurringTotal)}
          meta={`Inv. ${formatINR(summary.monthlyInvestmentCommitments)} · Ins. ${formatINR(summary.monthlyInsuranceCommitments)}`}
        />
      </Surface>

      <Surface className="overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <select
            aria-label="Filter assets by type"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | AssetCategory)}
            className="min-h-[36px] px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200"
          >
            <option value="all">All asset types ({investmentAssets.length})</option>
            {Object.entries(ASSET_CATEGORY_LABELS)
              .filter(([k]) => k !== 'bank_savings')
              .map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
          </select>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Bank balance is tracked in Transactions (Cashflow) and Emergency Fund in its dedicated section.
          </p>
        </div>

        {filteredAssets.length === 0 ? (
          <EmptyState
            title="No investments or assets recorded"
            description="Add your existing EPF, mutual funds, FDs, RDs, Post Office schemes, LIC policies, cash, or gold. Bank balance is managed in Transactions."
            actionLabel="Add first asset"
            onAction={openAdd}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-left">
                  <th className="px-4 py-3 font-medium">Asset · Category</th>
                  <th className="px-4 py-3 font-medium text-right">Total Invested</th>
                  <th className="px-4 py-3 font-medium text-right">Current Value</th>
                  <th className="px-4 py-3 font-medium text-right">Gain / Loss</th>
                  <th className="px-4 py-3 font-medium text-right">Contribution</th>
                  <th className="px-4 py-3 font-medium text-right w-32">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAssets.map((a) => {
                  const gain = calculateAssetGain(a);
                  const isLinked = a.category === 'sip' && a.linkedAssetId.trim().length > 0;
                  const isLicExcl = a.category === 'lic_policy' && !a.isInvestmentComponentKnown;
                  const remainingPremiums = Math.max(0, a.totalPremiums - a.premiumsPaid);

                  return (
                    <tr
                      key={a.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3 min-w-[220px]">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {a.name}
                          {a.isSample ? (
                            <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-400">
                              · Sample
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {ASSET_CATEGORY_LABELS[a.category]}
                          {a.institution ? ` · ${a.institution}` : ''}
                          {a.folioRef ? ` · Folio ${a.folioRef}` : ''}
                          {isLinked ? ' · Linked SIP (excluded from total)' : ''}
                          {isLicExcl ? ' · Insurance only (excluded from net worth)' : ''}
                        </p>
                        {POLICY_CATEGORIES.has(a.category) && (a.totalPremiums > 0 || a.nextPremiumDueDate) ? (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {a.totalPremiums > 0 ? `${a.premiumsPaid}/${a.totalPremiums} premiums paid (${remainingPremiums} left)` : ''}
                            {a.nextPremiumDueDate ? ` · Next due ${formatDateDisplay(a.nextPremiumDueDate)}` : ''}
                            {a.maturityDate ? ` · Matures ${formatDateDisplay(a.maturityDate)}` : ''}
                          </p>
                        ) : null}
                        {a.category === 'epf' && (a.employeeContribution > 0 || a.employerContribution > 0) ? (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Employee {formatINR(a.employeeContribution)} · Employer {formatINR(a.employerContribution)} / mo
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatINR(a.totalInvested)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {isLicExcl ? '—' : formatINR(a.currentValue)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap text-xs">
                        {!gain.applicable || isLicExcl ? (
                          <span className="text-slate-400">N/A</span>
                        ) : (
                          <span
                            className={
                              gain.gain >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }
                          >
                            {gain.gain >= 0 ? '+' : ''}
                            {formatINR(gain.gain)}
                            {gain.gainPercent !== null ? ` (${formatPercent(gain.gainPercent)})` : ''}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {a.monthlyContribution > 0 && a.contributionFrequency !== 'none'
                          ? `${formatINR(a.monthlyContribution)} · ${CONTRIBUTION_FREQUENCY_LABELS[a.contributionFrequency]}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {!isLicExcl ? (
                            <button
                              type="button"
                              onClick={() => {
                                setToppingUp(a);
                                setTopUpAmount(a.monthlyContribution > 0 ? String(a.monthlyContribution) : '');
                                setTopUpDate(getTodayISO());
                                setTopUpMethod('bank_transfer');
                                setTopUpNotes('');
                                setLogInCashflow(true);
                                setDeductFromBank(bankAccounts.length > 0);
                                setSelectedBankId(bankAccounts[0]?.id ?? '');
                                setTopUpErr('');
                              }}
                              aria-label={`Add money to ${a.name}`}
                              title="Add money / Top up"
                              className="p-1.5 rounded-lg text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/40"
                            >
                              <PlusCircle className="w-4 h-4" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              setUpdatingBalance(a);
                              setQuickValue(String(a.currentValue));
                              setQuickInvested(String(a.totalInvested));
                              setQuickErr('');
                            }}
                            aria-label={`Update value for ${a.name}`}
                            title="Quick update balance"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-50 dark:text-slate-400 dark:hover:text-teal-400 dark:hover:bg-teal-950/40"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            aria-label={`Edit ${a.name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(a)}
                            aria-label={`Delete ${a.name}`}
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

      {/* Full Add/Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit Investment / Asset' : 'Add Investment / Existing Asset'}
        subtitle="Enter existing balances accurately. Monthly contributions are tracked separately."
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Investment / Asset name" htmlFor="a-name">
              <input id="a-name" type="text" required className={inputClass} placeholder="e.g. Parag Parikh Flexi Cap" value={name} onChange={(e) => setName(e.target.value)} />
            </FormField>
            <FormField label="Asset type" htmlFor="a-cat">
              <select id="a-cat" className={inputClass} value={category} onChange={(e) => {
                const next = e.target.value as AssetCategory;
                setCategory(next);
                if (next === 'lic_policy' && !editing) setIsInvestmentComponentKnown(false);
                else if (next !== 'lic_policy') setIsInvestmentComponentKnown(true);
              }}>
                {Object.entries(ASSET_CATEGORY_LABELS)
                  .filter(([k]) => k !== 'bank_savings')
                  .map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
              </select>
            </FormField>
            <FormField label="Initial investment amount (₹)" htmlFor="a-init">
              <input id="a-init" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={initialAmount} onChange={(e) => setInitialAmount(e.target.value)} />
            </FormField>
            <FormField label="Total invested so far (₹)" htmlFor="a-tot">
              <input id="a-tot" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={totalInvested} onChange={(e) => setTotalInvested(e.target.value)} />
            </FormField>
            <FormField label="Current value / balance (₹)" htmlFor="a-cur">
              <input id="a-cur" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} />
            </FormField>
            <FormField label="Institution / provider" htmlFor="a-inst">
              <input id="a-inst" type="text" className={inputClass} placeholder="e.g. EPFO, HDFC, UTI, LIC" value={institution} onChange={(e) => setInstitution(e.target.value)} />
            </FormField>
            <FormField label={POLICY_CATEGORIES.has(category) ? 'Premium amount (₹)' : 'Recurring contribution (₹)'} htmlFor="a-con">
              <input id="a-con" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={monthlyContribution} onChange={(e) => setMonthlyContribution(e.target.value)} />
            </FormField>
            <FormField label="Contribution frequency" htmlFor="a-freq">
              <select id="a-freq" className={inputClass} value={contributionFrequency} onChange={(e) => setContributionFrequency(e.target.value as ContributionFrequency)}>
                {Object.entries(CONTRIBUTION_FREQUENCY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Start date" htmlFor="a-start">
              <input id="a-start" type="date" className={inputClass} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </FormField>
            <FormField label="Maturity date (optional)" htmlFor="a-mat">
              <input id="a-mat" type="date" className={inputClass} value={maturityDate} onChange={(e) => setMaturityDate(e.target.value)} />
            </FormField>
            <FormField label="Expected maturity value (₹)" htmlFor="a-expmat">
              <input id="a-expmat" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={expectedMaturityValue} onChange={(e) => setExpectedMaturityValue(e.target.value)} />
            </FormField>
          </div>

          {category === 'epf' ? (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Employee monthly contribution (₹)" htmlFor="a-emp">
                <input id="a-emp" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={employeeContribution} onChange={(e) => setEmployeeContribution(e.target.value)} />
              </FormField>
              <FormField label="Employer monthly contribution (₹)" htmlFor="a-empr">
                <input id="a-empr" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={employerContribution} onChange={(e) => setEmployerContribution(e.target.value)} />
              </FormField>
            </div>
          ) : null}

          {category === 'mutual_funds' || category === 'sip' ? (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="SIP debit day of month (1–31)" htmlFor="a-sipdate">
                <input id="a-sipdate" type="number" min="0" max="31" className={`${inputClass} font-mono tabular-nums`} value={sipDate} onChange={(e) => setSipDate(e.target.value)} />
              </FormField>
              <FormField label="Folio reference (optional)" htmlFor="a-folio">
                <input id="a-folio" type="text" className={inputClass} value={folioRef} onChange={(e) => setFolioRef(e.target.value)} />
              </FormField>
              {category === 'sip' ? (
                <FormField label="Link to existing Mutual Fund (prevents double-counting)" htmlFor="a-link">
                  <select id="a-link" className={inputClass} value={linkedAssetId} onChange={(e) => setLinkedAssetId(e.target.value)}>
                    <option value="">Standalone SIP (count value in net worth)</option>
                    {mutualFundsOptions.map((mf) => (
                      <option key={mf.id} value={mf.id}>
                        Linked to: {mf.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              ) : null}
            </div>
          ) : null}

          {POLICY_CATEGORIES.has(category) ? (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Policy duration (years)" htmlFor="a-pdur">
                  <input id="a-pdur" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={policyDurationYears} onChange={(e) => setPolicyDurationYears(e.target.value)} />
                </FormField>
                <FormField label="Premium payment term (years)" htmlFor="a-pterm">
                  <input id="a-pterm" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={premiumPaymentTermYears} onChange={(e) => setPremiumPaymentTermYears(e.target.value)} />
                </FormField>
                <FormField label="Premiums already paid (count)" htmlFor="a-ppaid">
                  <input id="a-ppaid" type="number" min="0" step="1" className={`${inputClass} font-mono tabular-nums`} value={premiumsPaid} onChange={(e) => setPremiumsPaid(e.target.value)} />
                </FormField>
                <FormField label="Total premiums scheduled (count)" htmlFor="a-ptot">
                  <input id="a-ptot" type="number" min="0" step="1" className={`${inputClass} font-mono tabular-nums`} value={totalPremiums} onChange={(e) => setTotalPremiums(e.target.value)} />
                </FormField>
                <FormField label="Next premium due date" htmlFor="a-pnext">
                  <input id="a-pnext" type="date" className={inputClass} value={nextPremiumDueDate} onChange={(e) => setNextPremiumDueDate(e.target.value)} />
                </FormField>
                <FormField label="Policy number / reference" htmlFor="a-pfolio">
                  <input id="a-pfolio" type="text" className={inputClass} value={folioRef} onChange={(e) => setFolioRef(e.target.value)} />
                </FormField>
              </div>
              {category === 'lic_policy' ? (
                <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInvestmentComponentKnown}
                    onChange={(e) => setIsInvestmentComponentKnown(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-teal-700"
                  />
                  <span>
                    Actual investment / surrender value is known (include Current Value in Net Worth;
                    otherwise keep tracked as insurance commitment only).
                  </span>
                </label>
              ) : null}
            </div>
          ) : null}

          <FormField label="Notes (optional)" htmlFor="a-notes">
            <textarea id="a-notes" rows={2} className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FormField>

          <FormError message={error} />

          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Update asset' : 'Save asset'}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      {/* Quick Balance Update Modal */}
      <Modal
        open={Boolean(updatingBalance)}
        title={`Update Value — ${updatingBalance?.name ?? ''}`}
        subtitle="Manually refresh total invested amount and current balance without touching contribution settings."
        onClose={() => setUpdatingBalance(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleQuickUpdate} className="space-y-4">
          <FormField label="Total invested so far (₹)" htmlFor="q-inv">
            <input id="q-inv" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={quickInvested} onChange={(e) => setQuickInvested(e.target.value)} />
          </FormField>
          <FormField label="Current market value / balance (₹)" htmlFor="q-val">
            <input id="q-val" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} value={quickValue} onChange={(e) => setQuickValue(e.target.value)} />
          </FormField>
          <FormError message={quickErr} />
          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit">Update balance</PrimaryButton>
            <SecondaryButton type="button" onClick={() => setUpdatingBalance(null)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      {/* Quick Add Money / Top-up Modal */}
      <Modal
        open={Boolean(toppingUp)}
        title={`Add Money — ${toppingUp?.name ?? ''}`}
        subtitle="Adds to both Total Invested and Current Value, and optionally logs the transfer in Cashflow."
        onClose={() => setToppingUp(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleTopUp} className="space-y-4">
          <FormField label="Amount to add (₹)" htmlFor="tu-amt">
            <input id="tu-amt" type="number" min="0.01" step="any" required className={`${inputClass} font-mono tabular-nums`} placeholder="e.g. 5000" value={topUpAmount} onChange={(e) => setTopUpAmount(e.target.value)} />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Date" htmlFor="tu-date">
              <input id="tu-date" type="date" required className={inputClass} value={topUpDate} onChange={(e) => setTopUpDate(e.target.value)} />
            </FormField>
            <FormField label="Payment method" htmlFor="tu-method">
              <select id="tu-method" className={inputClass} value={topUpMethod} onChange={(e) => setTopUpMethod(e.target.value as PaymentMethod)}>
                {Object.entries(PAYMENT_METHOD_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <FormField label="Notes (optional)" htmlFor="tu-notes">
            <input id="tu-notes" type="text" className={inputClass} placeholder="e.g. Extra lump sum top-up" value={topUpNotes} onChange={(e) => setTopUpNotes(e.target.value)} />
          </FormField>

          {topUpMethod !== 'cash' && activeBank ? (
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
                  balance ({formatINR(activeBank.currentValue)})
                </span>
              </label>
              {deductFromBank && bankAccounts.length > 1 ? (
                <select
                  aria-label="Bank account"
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
              {deductFromBank && hasValidTopUpAmount ? (
                <p
                  className={`text-xs font-mono tabular-nums ${
                    parsedTopUpAmount > activeBank.currentValue
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Bank balance: {formatINR(activeBank.currentValue)} →{' '}
                  {formatINR(Math.max(0, activeBank.currentValue - parsedTopUpAmount))}
                  {parsedTopUpAmount > activeBank.currentValue ? ' (exceeds current balance)' : ''}
                </p>
              ) : null}
            </div>
          ) : topUpMethod !== 'cash' ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No bank account added yet. Add one in Transactions (Cashflow) to deduct contributions from your bank balance.
            </p>
          ) : null}

          <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={logInCashflow} onChange={(e) => setLogInCashflow(e.target.checked)} className="mt-0.5 rounded border-slate-300 text-teal-700" />
            <span>Also record this transfer as an Invest entry in Cashflow.</span>
          </label>
          <FormError message={topUpErr} />
          <div className="flex justify-start gap-2 pt-2">
            <PrimaryButton type="submit" disabled={topUpSaving}>
              {topUpSaving ? 'Adding…' : 'Add to asset'}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setToppingUp(null)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete asset?"
        message={`This will permanently remove "${deleting?.name ?? ''}" from your portfolio.`}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteAsset(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
