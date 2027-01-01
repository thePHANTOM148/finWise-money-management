export type TransactionType = 'income' | 'expense' | 'investment' | 'loan_emi';

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer';

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance income',
  'Other income',
] as const;

export const EXPENSE_CATEGORIES = [
  'Food',
  'Shopping',
  'Fuel',
  'Travel',
  'Trips & Tours',
  'Rent',
  'Bills',
  'Groceries',
  'Entertainment',
  'Healthcare',
  'Gym and fitness',
  'Family expenses',
  'Other',
] as const;

export const INVESTMENT_CATEGORIES = [
  'Mutual Funds / SIP',
  'EPF',
  'Fixed Deposit',
  'Recurring Deposit',
  'Post Office Scheme',
  'Bank Savings',
  'Gold',
  'Cash Reserve',
  'Emergency Fund',
  'Other Investment',
] as const;

export const LOAN_EMI_CATEGORIES = [
  'Loan EMI',
  'Loan Prepayment',
] as const;

export const ESSENTIAL_EXPENSE_CATEGORIES = new Set<string>([
  'Food',
  'Rent',
  'Bills',
  'Groceries',
  'Healthcare',
  'Fuel',
  'Family expenses',
]);

export type AssetCategory =
  | 'epf'
  | 'mutual_funds'
  | 'sip'
  | 'fixed_deposit'
  | 'recurring_deposit'
  | 'post_office'
  | 'lic_policy'
  | 'bank_savings'
  | 'cash'
  | 'gold'
  | 'other';

export type ContributionFrequency =
  | 'none'
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'yearly';

export const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = {
  epf: 'EPF',
  mutual_funds: 'Mutual Funds',
  sip: 'SIP Investment',
  fixed_deposit: 'Fixed Deposit',
  recurring_deposit: 'Recurring Deposit',
  post_office: 'Post Office Scheme',
  lic_policy: 'LIC Policy',
  bank_savings: 'Bank Savings',
  cash: 'Cash',
  gold: 'Gold',
  other: 'Other Investment',
};

export const MARKET_VALUE_CATEGORIES = new Set<AssetCategory>([
  'mutual_funds',
  'sip',
  'gold',
  'other',
]);

export const POLICY_CATEGORIES = new Set<AssetCategory>([
  'lic_policy',
  'post_office',
]);

export type LoanType = 'two_wheeler' | 'personal' | 'home' | 'education' | 'other';

export const LOAN_TYPE_LABELS: Record<LoanType, string> = {
  two_wheeler: 'Two-Wheeler',
  personal: 'Personal',
  home: 'Home',
  education: 'Education',
  other: 'Other',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
};

export const CONTRIBUTION_FREQUENCY_LABELS: Record<ContributionFrequency, string> = {
  none: 'One-time / None',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  half_yearly: 'Half-Yearly',
  yearly: 'Yearly',
};

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  theme: 'light' | 'dark';
  emergencyMonthsTarget: 3 | 6 | 12;
  monthlyEssentialEstimate: number;
  customEmergencyTarget: number;
  budgetRolloverEnabled: boolean;
  onboardingCompleted: boolean;
  lastBackupDate?: string; // YYYY-MM-DD
  lastBackupAt?: string;   // ISO timestamp
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: TransactionType;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  description: string;
  paymentMethod: PaymentMethod;
  notes: string;
  linkedAssetId?: string;
  linkedBankId?: string;
  linkedLoanId?: string;
  linkedEmergencyEventId?: string;
  isSample: boolean;
}

export interface BudgetRecord {
  id: string;
  ownerId: string;
  yearMonth: string; // YYYY-MM
  category: string;
  amount: number;
  rolloverEnabled: boolean;
  isSample: boolean;
}

export interface AssetRecord {
  id: string;
  ownerId: string;
  name: string;
  category: AssetCategory;
  initialAmount: number;
  totalInvested: number;
  currentValue: number;
  monthlyContribution: number;
  contributionFrequency: ContributionFrequency;
  startDate: string;
  maturityDate: string;
  expectedMaturityValue: number;
  institution: string;
  notes: string;
  employeeContribution: number;
  employerContribution: number;
  sipDate: number;
  folioRef: string;
  policyDurationYears: number;
  premiumPaymentTermYears: number;
  premiumsPaid: number;
  totalPremiums: number;
  nextPremiumDueDate: string;
  linkedAssetId: string;
  isInvestmentComponentKnown: boolean;
  isSample: boolean;
}

export interface LoanRecord {
  id: string;
  ownerId: string;
  name: string;
  loanType: LoanType;
  originalAmount: number;
  outstandingPrincipal: number;
  interestRate: number;
  monthlyEmi: number;
  startDate: string;
  totalTenureMonths: number;
  remainingTenureMonths: number;
  emiDueDay: number;
  nextPaymentDate?: string; // YYYY-MM-DD
  lenderName: string;
  status: 'active' | 'closed';
  notes: string;
  isSample: boolean;
}

export interface EmiPaymentRecord {
  id: string;
  ownerId: string;
  loanId: string;
  amount: number;
  principalPortion: number;
  interestPortion: number;
  paidDate: string;
  yearMonth: string;
  paymentType: 'emi' | 'prepayment';
  notes: string;
  linkedBankId?: string;
  linkedTransactionId?: string;
  isSample: boolean;
}

export interface EmergencyEventRecord {
  id: string;
  ownerId: string;
  eventType: 'opening' | 'deposit' | 'withdrawal';
  amount: number;
  date: string;
  description: string;
  isSample: boolean;
}

export interface GoalRecord {
  id: string;
  ownerId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  monthlyTarget: number;
  notes: string;
  isSample: boolean;
}

export interface SnapshotRecord {
  id: string;
  ownerId: string;
  yearMonth: string;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  income: number;
  expenses: number;
  savings: number;
  isSample: boolean;
}

export interface FinanceState {
  profile: UserProfile;
  transactions: TransactionRecord[];
  budgets: BudgetRecord[];
  assets: AssetRecord[];
  loans: LoanRecord[];
  emiPayments: EmiPaymentRecord[];
  emergencyEvents: EmergencyEventRecord[];
  goals: GoalRecord[];
  snapshots: SnapshotRecord[];
}

export type NavSection =
  | 'dashboard'
  | 'transactions'
  | 'budgets'
  | 'investments'
  | 'loans'
  | 'emergency'
  | 'reports';
