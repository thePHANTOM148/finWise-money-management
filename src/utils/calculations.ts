import {
  ASSET_CATEGORY_LABELS,
  ESSENTIAL_EXPENSE_CATEGORIES,
  MARKET_VALUE_CATEGORIES,
  type AssetRecord,
  type BudgetRecord,
  type ContributionFrequency,
  type EmiPaymentRecord,
  type EmergencyEventRecord,
  type GoalRecord,
  type LoanRecord,
  type TransactionRecord,
} from '../types/finance';
import { addMonthsToYearMonth, getPreviousYearMonth } from './format';

export function frequencyToMonthlyFactor(freq: ContributionFrequency): number {
  switch (freq) {
    case 'monthly':
      return 1;
    case 'quarterly':
      return 1 / 3;
    case 'half_yearly':
      return 1 / 6;
    case 'yearly':
      return 1 / 12;
    default:
      return 0;
  }
}

export function calculateMonthlyTotals(
  transactions: TransactionRecord[],
  yearMonth: string
): {
  income: number;
  expenses: number;
  invested: number;
  loanEmi: number;
  savings: number;
  savingsRate: number;
} {
  let income = 0;
  let expenses = 0;
  let invested = 0;
  let loanEmi = 0;
  for (const tx of transactions) {
    if (!tx.date.startsWith(yearMonth)) continue;
    if (tx.type === 'income') income += tx.amount;
    else if (tx.type === 'expense') expenses += tx.amount;
    else if (tx.type === 'investment') invested += tx.amount;
    else if (tx.type === 'loan_emi') loanEmi += tx.amount;
  }
  const savings = income - expenses;
  const savingsRate = income > 0 ? (savings / income) * 100 : 0;
  return { income, expenses, invested, loanEmi, savings, savingsRate };
}

export function calculateEmergencyBalance(events: EmergencyEventRecord[]): number {
  let balance = 0;
  for (const ev of events) {
    if (ev.eventType === 'opening' || ev.eventType === 'deposit') {
      balance += ev.amount;
    } else if (ev.eventType === 'withdrawal') {
      balance -= ev.amount;
    }
  }
  return Math.max(0, balance);
}

/**
 * Total assets for Net Worth:
 * - Includes existing currentValue of every standalone asset (no double-counting of monthly contributions).
 * - If a SIP record is linked to a mutual fund (linkedAssetId is non-empty), its currentValue is excluded from the sum
 *   to prevent double-counting the mutual fund portfolio value.
 * - LIC policies are only counted in investment assets if their investment component is known (or explicit surrender/currentValue > 0).
 * - Independent Emergency Fund balance is added so liquid reserve cash is reflected once.
 */
export function calculateAssetTotals(
  assets: AssetRecord[],
  emergencyBalance: number
): {
  totalAssets: number;
  totalBankBalance: number;
  totalInvestmentsValue: number;
  totalInvestedPrincipal: number;
  totalGain: number;
  monthlyInvestmentCommitments: number;
  monthlyInsuranceCommitments: number;
  monthlyRecurringTotal: number;
} {
  let totalInvestmentsValue = 0;
  let totalInvestedPrincipal = 0;
  let totalBankBalance = 0;
  let monthlyInvestmentCommitments = 0;
  let monthlyInsuranceCommitments = 0;

  for (const asset of assets) {
    if (asset.category === 'bank_savings') {
      totalBankBalance += asset.currentValue;
      continue;
    }

    const isLinkedSip = asset.category === 'sip' && asset.linkedAssetId.trim().length > 0;
    const isLicUnknown = asset.category === 'lic_policy' && !asset.isInvestmentComponentKnown;

    if (!isLinkedSip && !isLicUnknown) {
      totalInvestmentsValue += asset.currentValue;
      totalInvestedPrincipal += asset.totalInvested;
    }

    const monthlyEq = asset.monthlyContribution * frequencyToMonthlyFactor(asset.contributionFrequency);
    if (asset.category === 'lic_policy' && !asset.isInvestmentComponentKnown) {
      monthlyInsuranceCommitments += monthlyEq;
    } else {
      monthlyInvestmentCommitments += monthlyEq;
    }
  }

  const totalAssets = totalInvestmentsValue + totalBankBalance + emergencyBalance;
  const totalGain = totalInvestmentsValue - totalInvestedPrincipal;
  return {
    totalAssets,
    totalBankBalance,
    totalInvestmentsValue,
    totalInvestedPrincipal,
    totalGain,
    monthlyInvestmentCommitments,
    monthlyInsuranceCommitments,
    monthlyRecurringTotal: monthlyInvestmentCommitments + monthlyInsuranceCommitments,
  };
}

export function calculateAssetGain(asset: AssetRecord): {
  applicable: boolean;
  gain: number;
  gainPercent: number | null;
} {
  const isMarketOrGrowth =
    MARKET_VALUE_CATEGORIES.has(asset.category) ||
    (asset.currentValue > 0 && asset.totalInvested > 0 && asset.currentValue !== asset.totalInvested);
  if (!isMarketOrGrowth) {
    return { applicable: false, gain: 0, gainPercent: null };
  }
  const gain = asset.currentValue - asset.totalInvested;
  const gainPercent = asset.totalInvested > 0 ? (gain / asset.totalInvested) * 100 : null;
  return { applicable: true, gain, gainPercent };
}

export function calculateLiabilityTotals(loans: LoanRecord[]): {
  totalOutstanding: number;
  totalMonthlyEmi: number;
  totalOriginal: number;
  repaymentProgress: number;
  activeLoanCount: number;
} {
  let totalOutstanding = 0;
  let totalMonthlyEmi = 0;
  let totalOriginal = 0;
  let activeLoanCount = 0;

  for (const loan of loans) {
    totalOriginal += loan.originalAmount;
    if (loan.status === 'active' && loan.outstandingPrincipal > 0) {
      totalOutstanding += loan.outstandingPrincipal;
      totalMonthlyEmi += loan.monthlyEmi;
      activeLoanCount += 1;
    }
  }

  const repaid = Math.max(0, totalOriginal - totalOutstanding);
  const repaymentProgress = totalOriginal > 0 ? (repaid / totalOriginal) * 100 : 0;

  return {
    totalOutstanding,
    totalMonthlyEmi,
    totalOriginal,
    repaymentProgress,
    activeLoanCount,
  };
}

export function calculateNetWorth(totalAssets: number, totalLiabilities: number): number {
  return totalAssets - totalLiabilities;
}

export function calculateEmiToIncomeRatio(totalMonthlyEmi: number, monthlyIncome: number): number {
  if (monthlyIncome <= 0) return 0;
  return (totalMonthlyEmi / monthlyIncome) * 100;
}

export function calculateEssentialMonthlyExpenses(
  transactions: TransactionRecord[],
  yearMonth: string,
  fallbackEstimate: number
): number {
  let sum = 0;
  for (const tx of transactions) {
    if (tx.type === 'expense' && tx.date.startsWith(yearMonth) && ESSENTIAL_EXPENSE_CATEGORIES.has(tx.category)) {
      sum += tx.amount;
    }
  }
  return sum > 0 ? sum : fallbackEstimate;
}

export function calculateEmergencyCoverage(
  balance: number,
  essentialMonthlyExpenses: number,
  monthsTarget: 3 | 6 | 12,
  customTarget: number
): {
  targetAmount: number;
  coverageMonths: number;
  shortfall: number;
  progressPercent: number;
} {
  const targetAmount = customTarget > 0 ? customTarget : essentialMonthlyExpenses * monthsTarget;
  const coverageMonths = essentialMonthlyExpenses > 0 ? balance / essentialMonthlyExpenses : 0;
  const shortfall = Math.max(0, targetAmount - balance);
  const progressPercent = targetAmount > 0 ? Math.min(100, (balance / targetAmount) * 100) : 0;
  return { targetAmount, coverageMonths, shortfall, progressPercent };
}

export interface BudgetStatus {
  category: string;
  allocated: number;
  rolloverBonus: number;
  effectiveBudget: number;
  spent: number;
  remaining: number;
  percentConsumed: number;
  level: 'healthy' | 'warning' | 'critical' | 'exceeded';
  budgetRecord: BudgetRecord | null;
}

export function calculateBudgetStatuses(
  budgets: BudgetRecord[],
  transactions: TransactionRecord[],
  yearMonth: string,
  globalRolloverEnabled: boolean
): BudgetStatus[] {
  const prevYM = getPreviousYearMonth(yearMonth);
  const spentByCategory = new Map<string, number>();
  const prevSpentByCategory = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.date.startsWith(yearMonth)) {
      spentByCategory.set(tx.category, (spentByCategory.get(tx.category) ?? 0) + tx.amount);
    } else if (tx.date.startsWith(prevYM)) {
      prevSpentByCategory.set(tx.category, (prevSpentByCategory.get(tx.category) ?? 0) + tx.amount);
    }
  }

  const currentMonthBudgets = budgets.filter((b) => b.yearMonth === yearMonth);
  const prevMonthBudgets = new Map<string, BudgetRecord>();
  for (const b of budgets) {
    if (b.yearMonth === prevYM) prevMonthBudgets.set(b.category, b);
  }

  const seenCategories = new Set<string>();
  const rows: BudgetStatus[] = [];

  for (const budget of currentMonthBudgets) {
    seenCategories.add(budget.category);
    const shouldRollover = globalRolloverEnabled || budget.rolloverEnabled;
    let rolloverBonus = 0;
    if (shouldRollover) {
      const prev = prevMonthBudgets.get(budget.category);
      if (prev) {
        const prevSpent = prevSpentByCategory.get(budget.category) ?? 0;
        rolloverBonus = Math.max(0, prev.amount - prevSpent);
      }
    }
    const effectiveBudget = budget.amount + rolloverBonus;
    const spent = spentByCategory.get(budget.category) ?? 0;
    const remaining = effectiveBudget - spent;
    const percentConsumed = effectiveBudget > 0 ? (spent / effectiveBudget) * 100 : spent > 0 ? 100 : 0;
    let level: BudgetStatus['level'] = 'healthy';
    if (spent > effectiveBudget && effectiveBudget >= 0) level = 'exceeded';
    else if (percentConsumed >= 90) level = 'critical';
    else if (percentConsumed >= 75) level = 'warning';

    rows.push({
      category: budget.category,
      allocated: budget.amount,
      rolloverBonus,
      effectiveBudget,
      spent,
      remaining,
      percentConsumed,
      level,
      budgetRecord: budget,
    });
  }

  return rows.sort((a, b) => b.percentConsumed - a.percentConsumed);
}

export function splitEmiPayment(
  outstandingPrincipal: number,
  annualInterestRate: number,
  paymentAmount: number,
  paymentType: 'emi' | 'prepayment'
): { principalPortion: number; interestPortion: number; newOutstanding: number } {
  const safePrincipal = Math.max(0, outstandingPrincipal);
  if (paymentType === 'prepayment') {
    const applied = Math.min(safePrincipal, paymentAmount);
    return {
      principalPortion: Math.round(applied * 100) / 100,
      interestPortion: 0,
      newOutstanding: Math.max(0, Math.round((safePrincipal - applied) * 100) / 100),
    };
  }
  const monthlyRate = Math.max(0, annualInterestRate) / 12 / 100;
  const interestPortion = Math.min(paymentAmount, safePrincipal * monthlyRate);
  const principalRaw = Math.max(0, paymentAmount - interestPortion);
  const principalPortion = Math.min(safePrincipal, principalRaw);
  return {
    principalPortion: Math.round(principalPortion * 100) / 100,
    interestPortion: Math.round(interestPortion * 100) / 100,
    newOutstanding: Math.max(0, Math.round((safePrincipal - principalPortion) * 100) / 100),
  };
}

export interface AmortizationResult {
  months: number;
  totalInterest: number;
  totalPaid: number;
  closureYearMonth: string;
  cannotAmortize: boolean;
  schedule: { month: number; balance: number; interest: number; principal: number }[];
}

export function simulateAmortization(
  principal: number,
  annualInterestRate: number,
  monthlyEmi: number,
  extraMonthlyPayment: number,
  oneTimePrepayment: number,
  startYearMonth: string
): AmortizationResult {
  const monthlyRate = Math.max(0, annualInterestRate) / 12 / 100;
  let balance = Math.max(0, principal - Math.max(0, oneTimePrepayment));
  const totalPaymentPerMonth = Math.max(0, monthlyEmi + extraMonthlyPayment);

  if (balance === 0) {
    return {
      months: 0,
      totalInterest: 0,
      totalPaid: 0,
      closureYearMonth: startYearMonth,
      cannotAmortize: false,
      schedule: [],
    };
  }

  if (totalPaymentPerMonth <= balance * monthlyRate && monthlyRate > 0) {
    return {
      months: 600,
      totalInterest: 0,
      totalPaid: 0,
      closureYearMonth: addMonthsToYearMonth(startYearMonth, 600),
      cannotAmortize: true,
      schedule: [],
    };
  }

  let months = 0;
  let totalInterest = 0;
  let totalPaid = 0;
  const schedule: AmortizationResult['schedule'] = [];

  while (balance > 0.5 && months < 600) {
    months += 1;
    const interest = balance * monthlyRate;
    const payment = Math.min(balance + interest, totalPaymentPerMonth);
    const principalPaid = payment - interest;
    balance = Math.max(0, balance - principalPaid);
    totalInterest += interest;
    totalPaid += payment;
    if (months <= 120 || months % 6 === 0 || balance <= 0.5) {
      schedule.push({
        month: months,
        balance: Math.round(balance),
        interest: Math.round(interest),
        principal: Math.round(principalPaid),
      });
    }
  }

  return {
    months,
    totalInterest: Math.round(totalInterest),
    totalPaid: Math.round(totalPaid + Math.min(principal, Math.max(0, oneTimePrepayment))),
    closureYearMonth: addMonthsToYearMonth(startYearMonth, months),
    cannotAmortize: false,
    schedule,
  };
}

export function getLoanDueStatus(
  loan: LoanRecord,
  emiPayments: EmiPaymentRecord[],
  currentYearMonth: string,
  todayDay: number,
  todayISO?: string
): 'paid' | 'upcoming' | 'overdue' | 'closed' {
  if (loan.status === 'closed' || loan.outstandingPrincipal <= 0) return 'closed';
  if (loan.nextPaymentDate && /^\d{4}-\d{2}-\d{2}$/.test(loan.nextPaymentDate)) {
    const refISO =
      todayISO && /^\d{4}-\d{2}-\d{2}$/.test(todayISO)
        ? todayISO
        : `${currentYearMonth}-${String(Math.max(1, Math.min(31, todayDay))).padStart(2, '0')}`;
    if (loan.nextPaymentDate < refISO) return 'overdue';
    const paidThisMonth = emiPayments.some(
      (p) => p.loanId === loan.id && p.yearMonth === currentYearMonth && p.paymentType === 'emi'
    );
    if (paidThisMonth && loan.nextPaymentDate.slice(0, 7) > currentYearMonth) return 'paid';
    return 'upcoming';
  }
  const paidThisMonth = emiPayments.some(
    (p) => p.loanId === loan.id && p.yearMonth === currentYearMonth && p.paymentType === 'emi'
  );
  if (paidThisMonth) return 'paid';
  if (todayDay > loan.emiDueDay) return 'overdue';
  return 'upcoming';
}

export interface HealthInsight {
  key: string;
  label: string;
  status: 'healthy' | 'caution' | 'alert' | 'neutral';
  summary: string;
  metric: string;
}

export function buildFinancialHealthInsights(params: {
  income: number;
  expenses: number;
  savingsRate: number;
  emiToIncomeRatio: number;
  totalMonthlyEmi: number;
  emergencyCoverageMonths: number;
  emergencyTargetMonths: number;
  budgetStatuses: BudgetStatus[];
  goals: GoalRecord[];
}): HealthInsight[] {
  const {
    income,
    expenses,
    savingsRate,
    emiToIncomeRatio,
    totalMonthlyEmi,
    emergencyCoverageMonths,
    emergencyTargetMonths,
    budgetStatuses,
    goals,
  } = params;

  const exceeded = budgetStatuses.filter((b) => b.level === 'exceeded');
  const warnings = budgetStatuses.filter((b) => b.level === 'warning' || b.level === 'critical');
  let budgetInsight: HealthInsight;
  if (budgetStatuses.length === 0) {
    budgetInsight = {
      key: 'budget',
      label: 'Budget Discipline',
      status: 'neutral',
      metric: 'No budgets set',
      summary: 'Set monthly category budgets to monitor overspending alerts at 75%, 90%, and 100%.',
    };
  } else if (exceeded.length > 0) {
    const worst = exceeded[0];
    budgetInsight = {
      key: 'budget',
      label: 'Budget Discipline',
      status: 'alert',
      metric: `${exceeded.length} exceeded`,
      summary: `Your ${worst.category} expenses exceeded your monthly budget by ₹${Math.round(worst.spent - worst.effectiveBudget).toLocaleString('en-IN')}.`,
    };
  } else if (warnings.length > 0) {
    const top = warnings[0];
    budgetInsight = {
      key: 'budget',
      label: 'Budget Discipline',
      status: 'caution',
      metric: `${warnings.length} nearing limit`,
      summary: `${top.category} has reached ${top.percentConsumed.toFixed(0)}% of its ₹${Math.round(top.effectiveBudget).toLocaleString('en-IN')} budget.`,
    };
  } else {
    budgetInsight = {
      key: 'budget',
      label: 'Budget Discipline',
      status: 'healthy',
      metric: 'All within limit',
      summary: `All ${budgetStatuses.length} tracked category budgets are below 75% consumption this month.`,
    };
  }

  let savingsInsight: HealthInsight;
  if (income <= 0) {
    savingsInsight = {
      key: 'savings',
      label: 'Savings Rate',
      status: 'neutral',
      metric: 'No income logged',
      summary: `Record monthly income alongside ₹${Math.round(expenses).toLocaleString('en-IN')} in expenses to calculate your savings rate.`,
    };
  } else if (savingsRate >= 20) {
    savingsInsight = {
      key: 'savings',
      label: 'Savings Rate',
      status: 'healthy',
      metric: `${savingsRate.toFixed(1)}%`,
      summary: `You saved ₹${Math.round(income - expenses).toLocaleString('en-IN')} out of ₹${Math.round(income).toLocaleString('en-IN')} income (${savingsRate.toFixed(1)}%), meeting the 20% guideline.`,
    };
  } else if (savingsRate >= 10) {
    savingsInsight = {
      key: 'savings',
      label: 'Savings Rate',
      status: 'caution',
      metric: `${savingsRate.toFixed(1)}%`,
      summary: `Your savings rate is ${savingsRate.toFixed(1)}% — positive, though below the commonly targeted 20% benchmark.`,
    };
  } else {
    savingsInsight = {
      key: 'savings',
      label: 'Savings Rate',
      status: 'alert',
      metric: `${savingsRate.toFixed(1)}%`,
      summary: `Your expenses consume ${(100 - savingsRate).toFixed(1)}% of recorded income this month, leaving limited surplus.`,
    };
  }

  let emergencyInsight: HealthInsight;
  if (emergencyCoverageMonths <= 0) {
    emergencyInsight = {
      key: 'emergency',
      label: 'Emergency Fund',
      status: 'alert',
      metric: '0.0 months',
      summary: `Add your liquid emergency reserve and essential expenses to track progress towards your ${emergencyTargetMonths}-month target.`,
    };
  } else if (emergencyCoverageMonths >= emergencyTargetMonths) {
    emergencyInsight = {
      key: 'emergency',
      label: 'Emergency Fund',
      status: 'healthy',
      metric: `${emergencyCoverageMonths.toFixed(1)} months`,
      summary: `Your emergency fund covers approximately ${emergencyCoverageMonths.toFixed(1)} months of essential expenses, meeting your ${emergencyTargetMonths}-month target.`,
    };
  } else if (emergencyCoverageMonths >= 3) {
    emergencyInsight = {
      key: 'emergency',
      label: 'Emergency Fund',
      status: 'caution',
      metric: `${emergencyCoverageMonths.toFixed(1)} months`,
      summary: `Your emergency fund covers approximately ${emergencyCoverageMonths.toFixed(1)} months of essential expenses — below your ${emergencyTargetMonths}-month target.`,
    };
  } else {
    emergencyInsight = {
      key: 'emergency',
      label: 'Emergency Fund',
      status: 'alert',
      metric: `${emergencyCoverageMonths.toFixed(1)} months`,
      summary: `Your emergency fund currently covers approximately ${emergencyCoverageMonths.toFixed(1)} months of essential expenses (below 3 months minimum).`,
    };
  }

  let emiInsight: HealthInsight;
  if (totalMonthlyEmi <= 0) {
    emiInsight = {
      key: 'emi',
      label: 'EMI Burden',
      status: 'healthy',
      metric: '0.0%',
      summary: 'No active monthly EMI commitments are currently recorded.',
    };
  } else if (income <= 0) {
    emiInsight = {
      key: 'emi',
      label: 'EMI Burden',
      status: 'neutral',
      metric: `₹${Math.round(totalMonthlyEmi).toLocaleString('en-IN')}/mo`,
      summary: 'Record monthly income to compute your EMI-to-income ratio.',
    };
  } else if (emiToIncomeRatio <= 30) {
    emiInsight = {
      key: 'emi',
      label: 'EMI Burden',
      status: 'healthy',
      metric: `${emiToIncomeRatio.toFixed(1)}%`,
      summary: `Your monthly EMI commitments account for ${emiToIncomeRatio.toFixed(1)}% of your income, within the manageable 30% threshold.`,
    };
  } else if (emiToIncomeRatio <= 40) {
    emiInsight = {
      key: 'emi',
      label: 'EMI Burden',
      status: 'caution',
      metric: `${emiToIncomeRatio.toFixed(1)}%`,
      summary: `Your monthly EMI commitments account for ${emiToIncomeRatio.toFixed(1)}% of your income — moderate debt pressure.`,
    };
  } else {
    emiInsight = {
      key: 'emi',
      label: 'EMI Burden',
      status: 'alert',
      metric: `${emiToIncomeRatio.toFixed(1)}%`,
      summary: `Your monthly EMI commitments account for ${emiToIncomeRatio.toFixed(1)}% of your income, exceeding the 40% high-burden level.`,
    };
  }

  let goalInsight: HealthInsight;
  if (goals.length === 0) {
    goalInsight = {
      key: 'goals',
      label: 'Goal Progress',
      status: 'neutral',
      metric: 'No goals yet',
      summary: 'Add financial goals to measure cumulative funding progress across your plans.',
    };
  } else {
    const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
    const totalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
    const pct = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;
    goalInsight = {
      key: 'goals',
      label: 'Goal Progress',
      status: pct >= 50 ? 'healthy' : pct >= 20 ? 'caution' : 'neutral',
      metric: `${pct.toFixed(1)}% funded`,
      summary: `₹${Math.round(totalSaved).toLocaleString('en-IN')} allocated across ${goals.length} goals towards ₹${Math.round(totalTarget).toLocaleString('en-IN')} combined target.`,
    };
  }

  return [budgetInsight, savingsInsight, emergencyInsight, emiInsight, goalInsight];
}

export function groupAssetsByCategory(assets: AssetRecord[]): { category: string; value: number }[] {
  const map = new Map<string, number>();
  for (const a of assets) {
    if (a.category === 'sip' && a.linkedAssetId.trim().length > 0) continue;
    if (a.category === 'lic_policy' && !a.isInvestmentComponentKnown) continue;
    const label = ASSET_CATEGORY_LABELS[a.category];
    map.set(label, (map.get(label) ?? 0) + a.currentValue);
  }
  return Array.from(map.entries())
    .map(([category, value]) => ({ category, value }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function groupExpensesByCategory(
  transactions: TransactionRecord[],
  yearMonth: string
): { category: string; value: number }[] {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (yearMonth && !tx.date.startsWith(yearMonth)) continue;
    map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
  }
  return Array.from(map.entries())
    .map(([category, value]) => ({ category, value }))
    .sort((a, b) => b.value - a.value);
}
