import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAssetGain,
  calculateAssetTotals,
  calculateBudgetStatuses,
  calculateEmergencyBalance,
  calculateEmergencyCoverage,
  calculateEmiToIncomeRatio,
  calculateLiabilityTotals,
  calculateMonthlyTotals,
  calculateNetWorth,
  getLoanDueStatus,
  simulateAmortization,
  splitEmiPayment,
} from './calculations';
import { advanceDateByMonths, computeNextDueDate } from './format';
import type { AssetRecord, BudgetRecord, EmiPaymentRecord, EmergencyEventRecord, LoanRecord, TransactionRecord } from '../types/finance';

const baseAsset: AssetRecord = {
  id: 'a1',
  ownerId: 'u1',
  name: 'Asset',
  category: 'mutual_funds',
  initialAmount: 0,
  totalInvested: 100000,
  currentValue: 120000,
  monthlyContribution: 10000,
  contributionFrequency: 'monthly',
  startDate: '2024-01-01',
  maturityDate: '',
  expectedMaturityValue: 0,
  institution: '',
  notes: '',
  employeeContribution: 0,
  employerContribution: 0,
  sipDate: 5,
  folioRef: '',
  policyDurationYears: 0,
  premiumPaymentTermYears: 0,
  premiumsPaid: 0,
  totalPremiums: 0,
  nextPremiumDueDate: '',
  linkedAssetId: '',
  isInvestmentComponentKnown: true,
  isSample: false,
};

test('monthly totals and savings rate calculate accurately', () => {
  const txs: TransactionRecord[] = [
    { id: '1', ownerId: 'u1', type: 'income', amount: 100000, category: 'Salary', date: '2026-12-01', description: 'Sal', paymentMethod: 'bank_transfer', notes: '', isSample: false },
    { id: '2', ownerId: 'u1', type: 'expense', amount: 30000, category: 'Rent', date: '2026-12-05', description: 'Rent', paymentMethod: 'upi', notes: '', isSample: false },
    { id: '3', ownerId: 'u1', type: 'expense', amount: 5000, category: 'Food', date: '2026-11-15', description: 'Old', paymentMethod: 'upi', notes: '', isSample: false },
    { id: '4', ownerId: 'u1', type: 'investment', amount: 15000, category: 'Mutual Funds / SIP', date: '2026-12-06', description: 'SIP top-up', paymentMethod: 'bank_transfer', notes: '', linkedAssetId: 'mf1', isSample: false },
    { id: '5', ownerId: 'u1', type: 'loan_emi', amount: 8250, category: 'Loan EMI', date: '2026-12-10', description: 'Education Loan EMI', paymentMethod: 'bank_transfer', notes: '', linkedLoanId: 'l1', linkedBankId: 'bank1', isSample: false },
  ];
  const res = calculateMonthlyTotals(txs, '2026-12');
  assert.equal(res.income, 100000);
  assert.equal(res.expenses, 30000);
  assert.equal(res.invested, 15000);
  assert.equal(res.loanEmi, 8250);
  assert.equal(res.savings, 70000);
  assert.equal(res.savingsRate, 70);
});

test('asset totals prevent double-counting linked SIPs, unknown LIC, and separate bank balance', () => {
  const assets: AssetRecord[] = [
    { ...baseAsset, id: 'mf1', category: 'mutual_funds', totalInvested: 200000, currentValue: 250000, monthlyContribution: 0, contributionFrequency: 'none' },
    { ...baseAsset, id: 'sip1', category: 'sip', totalInvested: 50000, currentValue: 60000, linkedAssetId: 'mf1', monthlyContribution: 10000, contributionFrequency: 'monthly' },
    { ...baseAsset, id: 'lic1', category: 'lic_policy', totalInvested: 100000, currentValue: 100000, isInvestmentComponentKnown: false, monthlyContribution: 24000, contributionFrequency: 'yearly' },
    { ...baseAsset, id: 'epf1', category: 'epf', totalInvested: 300000, currentValue: 300000, monthlyContribution: 5000, contributionFrequency: 'monthly' },
    { ...baseAsset, id: 'bank1', category: 'bank_savings', totalInvested: 68000, currentValue: 68000, monthlyContribution: 0, contributionFrequency: 'none' },
  ];
  const totals = calculateAssetTotals(assets, 150000);
  assert.equal(totals.totalInvestmentsValue, 550000); // mf1 + epf1 only (excl. bank_savings)
  assert.equal(totals.totalBankBalance, 68000);
  assert.equal(totals.totalAssets, 768000); // investments + bank + emergency fund
  assert.equal(totals.monthlyInvestmentCommitments, 15000); // sip1 + epf1
  assert.equal(totals.monthlyInsuranceCommitments, 2000); // 24000 / 12
});

test('net worth and asset gain math', () => {
  assert.equal(calculateNetWorth(700000, 200000), 500000);
  const gain = calculateAssetGain(baseAsset);
  assert.equal(gain.applicable, true);
  assert.equal(gain.gain, 20000);
  assert.equal(gain.gainPercent, 20);
});

test('budget alerts trigger at 75%, 90%, and exceeded with optional rollover', () => {
  const budgets: BudgetRecord[] = [
    { id: 'b1', ownerId: 'u1', yearMonth: '2026-11', category: 'Food', amount: 4000, rolloverEnabled: false, isSample: false },
    { id: 'b2', ownerId: 'u1', yearMonth: '2026-12', category: 'Food', amount: 4000, rolloverEnabled: false, isSample: false },
    { id: 'b3', ownerId: 'u1', yearMonth: '2026-12', category: 'Shopping', amount: 3000, rolloverEnabled: false, isSample: false },
    { id: 'b4', ownerId: 'u1', yearMonth: '2026-12', category: 'Travel', amount: 2000, rolloverEnabled: false, isSample: false },
  ];
  const txs: TransactionRecord[] = [
    { id: 'p1', ownerId: 'u1', type: 'expense', amount: 3000, category: 'Food', date: '2026-11-10', description: 'Prev', paymentMethod: 'upi', notes: '', isSample: false },
    { id: 't1', ownerId: 'u1', type: 'expense', amount: 3200, category: 'Food', date: '2026-12-05', description: 'Meals', paymentMethod: 'upi', notes: '', isSample: false },
    { id: 't2', ownerId: 'u1', type: 'expense', amount: 2800, category: 'Shopping', date: '2026-12-06', description: 'Clothes', paymentMethod: 'card', notes: '', isSample: false },
    { id: 't3', ownerId: 'u1', type: 'expense', amount: 2500, category: 'Travel', date: '2026-12-07', description: 'Trip', paymentMethod: 'card', notes: '', isSample: false },
  ];
  const withoutRollover = calculateBudgetStatuses(budgets, txs, '2026-12', false);
  const foodNo = withoutRollover.find((r) => r.category === 'Food')!;
  const shop = withoutRollover.find((r) => r.category === 'Shopping')!;
  const travel = withoutRollover.find((r) => r.category === 'Travel')!;
  assert.equal(foodNo.rolloverBonus, 0);
  assert.equal(foodNo.level, 'warning'); // 80%
  assert.equal(shop.level, 'critical'); // 93.3%
  assert.equal(travel.level, 'exceeded'); // 125%

  const withRollover = calculateBudgetStatuses(budgets, txs, '2026-12', true);
  const foodYes = withRollover.find((r) => r.category === 'Food')!;
  assert.equal(foodYes.rolloverBonus, 1000);
  assert.equal(foodYes.effectiveBudget, 5000);
  assert.equal(foodYes.level, 'healthy'); // 64%
});

test('emergency fund balance and coverage months', () => {
  const events: EmergencyEventRecord[] = [
    { id: 'e1', ownerId: 'u1', eventType: 'opening', amount: 100000, date: '2026-01-01', description: 'Opening', isSample: false },
    { id: 'e2', ownerId: 'u1', eventType: 'deposit', amount: 25000, date: '2026-06-01', description: 'Top-up', isSample: false },
    { id: 'e3', ownerId: 'u1', eventType: 'withdrawal', amount: 15000, date: '2026-08-01', description: 'Medical', isSample: false },
  ];
  const bal = calculateEmergencyBalance(events);
  assert.equal(bal, 110000);
  const cov = calculateEmergencyCoverage(bal, 40000, 6, 0);
  assert.equal(cov.targetAmount, 240000);
  assert.equal(cov.coverageMonths, 2.75);
  assert.equal(cov.shortfall, 130000);
});

test('loan EMI split, liability totals, and amortization simulator', () => {
  const loans: LoanRecord[] = [
    {
      id: 'l1', ownerId: 'u1', name: 'Bike Loan', loanType: 'two_wheeler', originalAmount: 150000,
      outstandingPrincipal: 100000, interestRate: 12, monthlyEmi: 5000, startDate: '2025-01-01',
      totalTenureMonths: 36, remainingTenureMonths: 23, emiDueDay: 5, lenderName: 'HDFC', status: 'active', notes: '', isSample: false,
    },
  ];
  const liab = calculateLiabilityTotals(loans);
  assert.equal(liab.totalOutstanding, 100000);
  assert.equal(liab.totalMonthlyEmi, 5000);
  assert.equal(Math.round(liab.repaymentProgress), 33);
  assert.equal(calculateEmiToIncomeRatio(5000, 50000), 10);

  const split = splitEmiPayment(100000, 12, 5000, 'emi');
  assert.equal(split.interestPortion, 1000);
  assert.equal(split.principalPortion, 4000);
  assert.equal(split.newOutstanding, 96000);

  const baseSim = simulateAmortization(100000, 12, 5000, 0, 0, '2026-12');
  const accelSim = simulateAmortization(100000, 12, 5000, 2000, 20000, '2026-12');
  assert.equal(baseSim.cannotAmortize, false);
  assert.ok(accelSim.months < baseSim.months);
  assert.ok(accelSim.totalInterest < baseSim.totalInterest);
});

test('loan due status uses nextPaymentDate and date helpers clamp month-end', () => {
  const baseLoan: LoanRecord = {
    id: 'l2', ownerId: 'u1', name: 'Edu Loan', loanType: 'education', originalAmount: 300000,
    outstandingPrincipal: 200000, interestRate: 9.5, monthlyEmi: 8250, startDate: '2024-06-01',
    totalTenureMonths: 60, remainingTenureMonths: 30, emiDueDay: 10, nextPaymentDate: '2027-01-10',
    lenderName: 'SBI', status: 'active', notes: '', isSample: false,
  };
  const payments: EmiPaymentRecord[] = [
    {
      id: 'p1', ownerId: 'u1', loanId: 'l2', yearMonth: '2027-01', amount: 8250,
      principalPortion: 6667, interestPortion: 1583, paidDate: '2027-01-01',
      paymentType: 'emi', notes: '', isSample: false,
    },
  ];

  // Next payment in future month after paying this month -> paid
  assert.equal(
    getLoanDueStatus({ ...baseLoan, nextPaymentDate: '2027-02-10' }, payments, '2027-01', 15, '2027-01-15'),
    'paid'
  );
  // Next payment later this month with no payment -> upcoming
  assert.equal(
    getLoanDueStatus({ ...baseLoan, nextPaymentDate: '2027-01-20' }, [], '2027-01', 10, '2027-01-10'),
    'upcoming'
  );
  // Next payment in the past -> overdue
  assert.equal(
    getLoanDueStatus({ ...baseLoan, nextPaymentDate: '2027-01-05' }, [], '2027-01', 10, '2027-01-10'),
    'overdue'
  );

  // Month-end clamping: Jan 31 + 1 month -> Feb 28 (non-leap year 2027)
  assert.equal(advanceDateByMonths('2027-01-31', 1, 31), '2027-02-28');
  assert.equal(advanceDateByMonths('2027-02-28', 1, 31), '2027-03-31');
  assert.equal(computeNextDueDate(5, new Date(2027, 0, 10)), '2027-02-05');
  assert.equal(computeNextDueDate(15, new Date(2027, 0, 10)), '2027-01-15');
});

