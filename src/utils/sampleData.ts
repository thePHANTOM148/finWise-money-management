import type { FinanceState } from '../types/finance';
import { addMonthsToYearMonth, getCurrentYearMonth } from './format';

export function buildSampleFinanceState(ownerId: string): FinanceState {
  const curYM = getCurrentYearMonth();
  const m1 = addMonthsToYearMonth(curYM, -1);
  const m2 = addMonthsToYearMonth(curYM, -2);
  const m3 = addMonthsToYearMonth(curYM, -3);
  const m4 = addMonthsToYearMonth(curYM, -4);
  const m5 = addMonthsToYearMonth(curYM, -5);

  return {
    profile: {
      ownerId,
      displayName: 'Personal Ledger',
      email: '',
      theme: 'light',
      emergencyMonthsTarget: 6,
      monthlyEssentialEstimate: 35000,
      customEmergencyTarget: 0,
      budgetRolloverEnabled: false,
      onboardingCompleted: true,
    },
    transactions: [
      { id: 'smp-tx-1', ownerId, type: 'income', amount: 85000, category: 'Salary', date: `${curYM}-01`, description: 'Monthly Salary', paymentMethod: 'bank_transfer', notes: 'Sample entry', isSample: true },
      { id: 'smp-tx-2', ownerId, type: 'income', amount: 12000, category: 'Freelance income', date: `${curYM}-10`, description: 'UI Advisory Project', paymentMethod: 'upi', notes: 'Sample entry', isSample: true },
      { id: 'smp-tx-3', ownerId, type: 'expense', amount: 16500, category: 'Rent', date: `${curYM}-03`, description: 'Apartment Rent', paymentMethod: 'bank_transfer', notes: '', isSample: true },
      { id: 'smp-tx-4', ownerId, type: 'expense', amount: 5200, category: 'Groceries', date: `${curYM}-06`, description: 'Monthly Supermarket', paymentMethod: 'upi', notes: '', isSample: true },
      { id: 'smp-tx-5', ownerId, type: 'expense', amount: 3400, category: 'Food', date: `${curYM}-12`, description: 'Dining & Coffee', paymentMethod: 'upi', notes: '', isSample: true },
      { id: 'smp-tx-6', ownerId, type: 'expense', amount: 3800, category: 'Shopping', date: `${curYM}-14`, description: 'Household & Apparel', paymentMethod: 'card', notes: '', isSample: true },
      { id: 'smp-tx-7', ownerId, type: 'expense', amount: 2600, category: 'Bills', date: `${curYM}-08`, description: 'Electricity & Broadband', paymentMethod: 'upi', notes: '', isSample: true },
      { id: 'smp-tx-8', ownerId, type: 'expense', amount: 2200, category: 'Fuel', date: `${curYM}-16`, description: 'Petrol Refills', paymentMethod: 'card', notes: '', isSample: true },
      { id: 'smp-tx-9', ownerId, type: 'expense', amount: 1850, category: 'Entertainment', date: `${curYM}-18`, description: 'Streaming & Movies', paymentMethod: 'card', notes: '', isSample: true },
      { id: 'smp-tx-10', ownerId, type: 'expense', amount: 1500, category: 'Gym and fitness', date: `${curYM}-05`, description: 'Gym Membership', paymentMethod: 'upi', notes: '', isSample: true },
      { id: 'smp-tx-11', ownerId, type: 'income', amount: 85000, category: 'Salary', date: `${m1}-01`, description: 'Monthly Salary', paymentMethod: 'bank_transfer', notes: '', isSample: true },
      { id: 'smp-tx-12', ownerId, type: 'expense', amount: 16500, category: 'Rent', date: `${m1}-03`, description: 'Apartment Rent', paymentMethod: 'bank_transfer', notes: '', isSample: true },
      { id: 'smp-tx-13', ownerId, type: 'expense', amount: 3100, category: 'Food', date: `${m1}-11`, description: 'Dining Out', paymentMethod: 'upi', notes: '', isSample: true },
      { id: 'smp-tx-14', ownerId, type: 'expense', amount: 4800, category: 'Groceries', date: `${m1}-07`, description: 'Groceries', paymentMethod: 'upi', notes: '', isSample: true },
      { id: 'smp-tx-15', ownerId, type: 'expense', amount: 2400, category: 'Bills', date: `${m1}-09`, description: 'Utilities', paymentMethod: 'upi', notes: '', isSample: true },
      { id: 'smp-tx-16', ownerId, type: 'expense', amount: 2900, category: 'Travel', date: `${m1}-19`, description: 'Weekend Bus Trip', paymentMethod: 'card', notes: '', isSample: true },
    ],
    budgets: [
      { id: `smp-b-${curYM}-Food`, ownerId, yearMonth: curYM, category: 'Food', amount: 4000, rolloverEnabled: false, isSample: true },
      { id: `smp-b-${curYM}-Shopping`, ownerId, yearMonth: curYM, category: 'Shopping', amount: 3000, rolloverEnabled: false, isSample: true },
      { id: `smp-b-${curYM}-Groceries`, ownerId, yearMonth: curYM, category: 'Groceries', amount: 6000, rolloverEnabled: false, isSample: true },
      { id: `smp-b-${curYM}-Travel`, ownerId, yearMonth: curYM, category: 'Travel', amount: 3000, rolloverEnabled: false, isSample: true },
      { id: `smp-b-${curYM}-Entertainment`, ownerId, yearMonth: curYM, category: 'Entertainment', amount: 2000, rolloverEnabled: false, isSample: true },
      { id: `smp-b-${curYM}-Fuel`, ownerId, yearMonth: curYM, category: 'Fuel', amount: 3000, rolloverEnabled: false, isSample: true },
      { id: `smp-b-${m1}-Food`, ownerId, yearMonth: m1, category: 'Food', amount: 4000, rolloverEnabled: false, isSample: true },
    ],
    assets: [
      {
        id: 'smp-a-epf', ownerId, name: 'Employee Provident Fund (EPF)', category: 'epf',
        initialAmount: 245000, totalInvested: 320000, currentValue: 356000, monthlyContribution: 7200,
        contributionFrequency: 'monthly', startDate: '2022-04-01', maturityDate: '', expectedMaturityValue: 0,
        institution: 'EPFO', notes: 'Existing balance synced manually', employeeContribution: 3600,
        employerContribution: 3600, sipDate: 0, folioRef: '', policyDurationYears: 0,
        premiumPaymentTermYears: 0, premiumsPaid: 0, totalPremiums: 0, nextPremiumDueDate: '',
        linkedAssetId: '', isInvestmentComponentKnown: true, isSample: true,
      },
      {
        id: 'smp-a-mf', ownerId, name: 'Nifty 50 Index Fund (Direct)', category: 'mutual_funds',
        initialAmount: 80000, totalInvested: 240000, currentValue: 298500, monthlyContribution: 12000,
        contributionFrequency: 'monthly', startDate: '2023-01-15', maturityDate: '', expectedMaturityValue: 0,
        institution: 'UTI AMC', notes: 'Core equity holding', employeeContribution: 0,
        employerContribution: 0, sipDate: 5, folioRef: '40829173', policyDurationYears: 0,
        premiumPaymentTermYears: 0, premiumsPaid: 0, totalPremiums: 0, nextPremiumDueDate: '',
        linkedAssetId: '', isInvestmentComponentKnown: true, isSample: true,
      },
      {
        id: 'smp-a-fd', ownerId, name: 'HDFC 2-Year Fixed Deposit', category: 'fixed_deposit',
        initialAmount: 150000, totalInvested: 150000, currentValue: 162400, monthlyContribution: 0,
        contributionFrequency: 'none', startDate: '2025-05-10', maturityDate: '2027-05-10', expectedMaturityValue: 173200,
        institution: 'HDFC Bank', notes: '7.1% p.a. cumulative', employeeContribution: 0,
        employerContribution: 0, sipDate: 0, folioRef: '', policyDurationYears: 0,
        premiumPaymentTermYears: 0, premiumsPaid: 0, totalPremiums: 0, nextPremiumDueDate: '',
        linkedAssetId: '', isInvestmentComponentKnown: true, isSample: true,
      },
      {
        id: 'smp-a-lic', ownerId, name: 'LIC Jeevan Labh Policy', category: 'lic_policy',
        initialAmount: 0, totalInvested: 96000, currentValue: 0, monthlyContribution: 24000,
        contributionFrequency: 'yearly', startDate: '2023-03-20', maturityDate: '2044-03-20', expectedMaturityValue: 820000,
        institution: 'LIC of India', notes: 'Excluded from net worth until surrender value is known',
        employeeContribution: 0, employerContribution: 0, sipDate: 0, folioRef: '882910443',
        policyDurationYears: 21, premiumPaymentTermYears: 15, premiumsPaid: 4, totalPremiums: 15,
        nextPremiumDueDate: '2027-03-20', linkedAssetId: '', isInvestmentComponentKnown: false, isSample: true,
      },
      {
        id: 'smp-a-bank', ownerId, name: 'Primary Savings Account', category: 'bank_savings',
        initialAmount: 68000, totalInvested: 68000, currentValue: 68000, monthlyContribution: 0,
        contributionFrequency: 'none', startDate: '2021-01-01', maturityDate: '', expectedMaturityValue: 0,
        institution: 'ICICI Bank', notes: 'Day-to-day salary account', employeeContribution: 0,
        employerContribution: 0, sipDate: 0, folioRef: '', policyDurationYears: 0,
        premiumPaymentTermYears: 0, premiumsPaid: 0, totalPremiums: 0, nextPremiumDueDate: '',
        linkedAssetId: '', isInvestmentComponentKnown: true, isSample: true,
      },
      {
        id: 'smp-a-gold', ownerId, name: 'Sovereign Gold Bond / Gold', category: 'gold',
        initialAmount: 48000, totalInvested: 48000, currentValue: 61500, monthlyContribution: 0,
        contributionFrequency: 'none', startDate: '2024-02-12', maturityDate: '2032-02-12', expectedMaturityValue: 0,
        institution: 'RBI SGB', notes: '8 grams', employeeContribution: 0,
        employerContribution: 0, sipDate: 0, folioRef: '', policyDurationYears: 0,
        premiumPaymentTermYears: 0, premiumsPaid: 0, totalPremiums: 0, nextPremiumDueDate: '',
        linkedAssetId: '', isInvestmentComponentKnown: true, isSample: true,
      },
    ],
    loans: [
      {
        id: 'smp-l-1', ownerId, name: 'Two-Wheeler Loan', loanType: 'two_wheeler',
        originalAmount: 145000, outstandingPrincipal: 78500, interestRate: 9.8, monthlyEmi: 4660,
        startDate: '2025-02-01', totalTenureMonths: 36, remainingTenureMonths: 19, emiDueDay: 5,
        nextPaymentDate: `${addMonthsToYearMonth(curYM, 1)}-05`,
        lenderName: 'HDFC Bank', status: 'active', notes: 'Auto-debit from salary account', isSample: true,
      },
      {
        id: 'smp-l-2', ownerId, name: 'Education Loan', loanType: 'education',
        originalAmount: 400000, outstandingPrincipal: 215000, interestRate: 8.6, monthlyEmi: 8250,
        startDate: '2023-08-01', totalTenureMonths: 60, remainingTenureMonths: 30, emiDueDay: 10,
        nextPaymentDate: `${curYM}-10`,
        lenderName: 'SBI', status: 'active', notes: 'Section 80E eligible interest', isSample: true,
      },
    ],
    emiPayments: [
      { id: 'smp-ep-1', ownerId, loanId: 'smp-l-1', amount: 4660, principalPortion: 4019, interestPortion: 641, paidDate: `${m1}-05`, yearMonth: m1, paymentType: 'emi', notes: '', isSample: true },
      { id: 'smp-ep-2', ownerId, loanId: 'smp-l-2', amount: 8250, principalPortion: 6709, interestPortion: 1541, paidDate: `${m1}-10`, yearMonth: m1, paymentType: 'emi', notes: '', isSample: true },
      { id: 'smp-ep-3', ownerId, loanId: 'smp-l-1', amount: 4660, principalPortion: 4019, interestPortion: 641, paidDate: `${curYM}-05`, yearMonth: curYM, paymentType: 'emi', notes: '', isSample: true },
    ],
    emergencyEvents: [
      { id: 'smp-ef-1', ownerId, eventType: 'opening', amount: 80000, date: `${m5}-01`, description: 'Existing liquid savings reserve', isSample: true },
      { id: 'smp-ef-2', ownerId, eventType: 'deposit', amount: 15000, date: `${m2}-04`, description: 'Monthly reserve transfer', isSample: true },
      { id: 'smp-ef-3', ownerId, eventType: 'deposit', amount: 12000, date: `${m1}-04`, description: 'Monthly reserve transfer', isSample: true },
    ],
    goals: [
      { id: 'smp-g-1', ownerId, name: 'Family Vacation Fund', targetAmount: 120000, currentAmount: 54000, targetDate: '2027-11-01', monthlyTarget: 6000, notes: 'Domestic holiday savings', isSample: true },
      { id: 'smp-g-2', ownerId, name: 'New Laptop Upgrade', targetAmount: 95000, currentAmount: 38000, targetDate: '2027-06-01', monthlyTarget: 9500, notes: 'Work machine reserve', isSample: true },
      { id: 'smp-g-3', ownerId, name: 'Home Down Payment Corpus', targetAmount: 1200000, currentAmount: 298500, targetDate: '2030-03-01', monthlyTarget: 15000, notes: 'Linked mentally to index fund portfolio', isSample: true },
    ],
    snapshots: [
      { id: `smp-sn-${m5}`, ownerId, yearMonth: m5, totalAssets: 890000, totalLiabilities: 342000, netWorth: 548000, income: 85000, expenses: 41000, savings: 44000, isSample: true },
      { id: `smp-sn-${m4}`, ownerId, yearMonth: m4, totalAssets: 924000, totalLiabilities: 332500, netWorth: 591500, income: 85000, expenses: 38500, savings: 46500, isSample: true },
      { id: `smp-sn-${m3}`, ownerId, yearMonth: m3, totalAssets: 958000, totalLiabilities: 322800, netWorth: 635200, income: 90000, expenses: 42200, savings: 47800, isSample: true },
      { id: `smp-sn-${m2}`, ownerId, yearMonth: m2, totalAssets: 992000, totalLiabilities: 313000, netWorth: 679000, income: 85000, expenses: 36800, savings: 48200, isSample: true },
      { id: `smp-sn-${m1}`, ownerId, yearMonth: m1, totalAssets: 1024000, totalLiabilities: 303200, netWorth: 720800, income: 85000, expenses: 34500, savings: 50500, isSample: true },
      { id: `smp-sn-${curYM}`, ownerId, yearMonth: curYM, totalAssets: 1053400, totalLiabilities: 293500, netWorth: 759900, income: 97000, expenses: 37050, savings: 59950, isSample: true },
    ],
  };
}

export function buildEmptyFinanceState(
  ownerId: string,
  displayName = 'Personal Account',
  email = ''
): FinanceState {
  return {
    profile: {
      ownerId,
      displayName,
      email,
      theme: 'light',
      emergencyMonthsTarget: 6,
      monthlyEssentialEstimate: 0,
      customEmergencyTarget: 0,
      budgetRolloverEnabled: false,
      onboardingCompleted: false,
    },
    transactions: [],
    budgets: [],
    assets: [],
    loans: [],
    emiPayments: [],
    emergencyEvents: [],
    goals: [],
    snapshots: [],
  };
}
