import { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { FormError, FormField, Modal, PrimaryButton, SecondaryButton, inputClass } from './ui';
import { generateId, getCurrentYearMonth, getTodayISO, validateNonNegativeAmount } from '../utils/format';

export function InitialSetupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { saveAsset, saveEmergencyEvent, saveTransaction, saveBudget, updateProfile, state } = useFinance();
  const [bankBalance, setBankBalance] = useState('');
  const [epfBalance, setEpfBalance] = useState('');
  const [mfInvested, setMfInvested] = useState('');
  const [mfCurrent, setMfCurrent] = useState('');
  const [emergencyBalance, setEmergencyBalance] = useState('');
  const [essentialExpenses, setEssentialExpenses] = useState(
    state?.profile.monthlyEssentialEstimate ? String(state.profile.monthlyEssentialEstimate) : ''
  );
  const [monthlySalary, setMonthlySalary] = useState('');
  const [foodBudget, setFoodBudget] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const vals = [
      validateNonNegativeAmount(bankBalance, 'Bank savings'),
      validateNonNegativeAmount(epfBalance, 'EPF balance'),
      validateNonNegativeAmount(mfInvested, 'Mutual fund invested'),
      validateNonNegativeAmount(mfCurrent, 'Mutual fund current value'),
      validateNonNegativeAmount(emergencyBalance, 'Emergency fund balance'),
      validateNonNegativeAmount(essentialExpenses, 'Essential monthly expenses'),
      validateNonNegativeAmount(monthlySalary, 'Monthly income'),
      validateNonNegativeAmount(foodBudget, 'Food budget'),
    ];
    const firstErr = vals.find((v) => typeof v === 'string');
    if (typeof firstErr === 'string') {
      setError(firstErr);
      return;
    }
    const [bank, epf, mfInv, mfCur, ef, essential, salary, food] = vals as number[];
    const today = getTodayISO();
    const ym = getCurrentYearMonth();

    setSaving(true);
    try {
      if (bank > 0) {
        await saveAsset(
          {
            id: generateId('asset'), name: 'Primary Bank Savings', category: 'bank_savings',
            initialAmount: bank, totalInvested: bank, currentValue: bank, monthlyContribution: 0,
            contributionFrequency: 'none', startDate: today, maturityDate: '', expectedMaturityValue: 0,
            institution: '', notes: 'Entered during initial setup', employeeContribution: 0,
            employerContribution: 0, sipDate: 0, folioRef: '', policyDurationYears: 0,
            premiumPaymentTermYears: 0, premiumsPaid: 0, totalPremiums: 0, nextPremiumDueDate: '',
            linkedAssetId: '', isInvestmentComponentKnown: true, isSample: false,
          },
          true
        );
      }
      if (epf > 0) {
        await saveAsset(
          {
            id: generateId('asset'), name: 'Employee Provident Fund (EPF)', category: 'epf',
            initialAmount: epf, totalInvested: epf, currentValue: epf, monthlyContribution: 0,
            contributionFrequency: 'monthly', startDate: today, maturityDate: '', expectedMaturityValue: 0,
            institution: 'EPFO', notes: 'Existing balance from setup', employeeContribution: 0,
            employerContribution: 0, sipDate: 0, folioRef: '', policyDurationYears: 0,
            premiumPaymentTermYears: 0, premiumsPaid: 0, totalPremiums: 0, nextPremiumDueDate: '',
            linkedAssetId: '', isInvestmentComponentKnown: true, isSample: false,
          },
          true
        );
      }
      if (mfInv > 0 || mfCur > 0) {
        await saveAsset(
          {
            id: generateId('asset'), name: 'Existing Mutual Fund Portfolio', category: 'mutual_funds',
            initialAmount: mfInv, totalInvested: mfInv, currentValue: mfCur || mfInv,
            monthlyContribution: 0, contributionFrequency: 'none', startDate: today, maturityDate: '',
            expectedMaturityValue: 0, institution: '', notes: 'Entered during initial setup',
            employeeContribution: 0, employerContribution: 0, sipDate: 0, folioRef: '',
            policyDurationYears: 0, premiumPaymentTermYears: 0, premiumsPaid: 0, totalPremiums: 0,
            nextPremiumDueDate: '', linkedAssetId: '', isInvestmentComponentKnown: true, isSample: false,
          },
          true
        );
      }
      if (ef > 0) {
        await saveEmergencyEvent(
          {
            id: generateId('ef'), eventType: 'opening', amount: ef, date: today,
            description: 'Existing emergency fund balance', isSample: false,
          },
          true
        );
      }
      if (salary > 0) {
        await saveTransaction(
          {
            id: generateId('tx'), type: 'income', amount: salary, category: 'Salary',
            date: today, description: 'Monthly salary', paymentMethod: 'bank_transfer',
            notes: 'Added during initial setup', isSample: false,
          },
          true
        );
      }
      if (food > 0) {
        await saveBudget(
          {
            id: generateId(`b-${ym}`), yearMonth: ym, category: 'Food',
            amount: food, rolloverEnabled: false, isSample: false,
          },
          true
        );
      }
      await updateProfile({
        monthlyEssentialEstimate: essential,
        onboardingCompleted: true,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save setup details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Initial Financial Setup"
      subtitle="Enter your existing balances so MoneyTrack starts from your real position. Leave any field blank to skip it."
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Bank Savings Balance (₹)" htmlFor="setup-bank">
            <input id="setup-bank" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} placeholder="e.g. 50000" value={bankBalance} onChange={(e) => setBankBalance(e.target.value)} />
          </FormField>
          <FormField label="Existing EPF Balance (₹)" htmlFor="setup-epf">
            <input id="setup-epf" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} placeholder="e.g. 320000" value={epfBalance} onChange={(e) => setEpfBalance(e.target.value)} />
          </FormField>
          <FormField label="Mutual Funds — Total Invested (₹)" htmlFor="setup-mf-inv">
            <input id="setup-mf-inv" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} placeholder="e.g. 150000" value={mfInvested} onChange={(e) => setMfInvested(e.target.value)} />
          </FormField>
          <FormField label="Mutual Funds — Current Value (₹)" htmlFor="setup-mf-cur">
            <input id="setup-mf-cur" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} placeholder="e.g. 185000" value={mfCurrent} onChange={(e) => setMfCurrent(e.target.value)} />
          </FormField>
          <FormField label="Emergency Fund Cash Balance (₹)" htmlFor="setup-ef" hint="Keep liquid reserve separate from investments.">
            <input id="setup-ef" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} placeholder="e.g. 100000" value={emergencyBalance} onChange={(e) => setEmergencyBalance(e.target.value)} />
          </FormField>
          <FormField label="Essential Monthly Expenses (₹)" htmlFor="setup-ess" hint="Used to size 3, 6, or 12 month reserve targets.">
            <input id="setup-ess" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} placeholder="e.g. 35000" value={essentialExpenses} onChange={(e) => setEssentialExpenses(e.target.value)} />
          </FormField>
          <FormField label="This Month's Income (₹)" htmlFor="setup-sal">
            <input id="setup-sal" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} placeholder="e.g. 85000" value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} />
          </FormField>
          <FormField label="Monthly Food Budget (₹)" htmlFor="setup-food">
            <input id="setup-food" type="number" min="0" step="any" className={`${inputClass} font-mono tabular-nums`} placeholder="e.g. 4000" value={foodBudget} onChange={(e) => setFoodBudget(e.target.value)} />
          </FormField>
        </div>
        <FormError message={error} />
        <div className="flex items-center justify-start gap-2 pt-2">
          <PrimaryButton type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save starting balances'}
          </PrimaryButton>
          <SecondaryButton type="button" onClick={onClose}>
            Skip for now
          </SecondaryButton>
        </div>
      </form>
    </Modal>
  );
}
