export type Money = number; // integer VND
export type CurrencyCode = 'VND' | 'USD' | 'EUR' | 'JPY' | 'AUD' | 'GBP' | 'SGD' | 'CAD';
export type TxType = 'income' | 'expense' | 'transfer';
export type Status = 'completed' | 'pending';
export type PlanTier = 'free' | 'pro' | 'gold';
export type SubscriptionStatus = 'free' | 'trialing' | 'active' | 'expired' | 'canceled';

export interface User {
  id: string;
  name: string;
  email: string;
  role?: 'user' | 'admin';
  currency: 'VND';
  financialMonthStart: number;
  plan: PlanTier;
  subscription_status?: SubscriptionStatus;
  trial_started_at?: string;
  trial_ends_at?: string;
  trial_used_at?: string;
  current_plan_id?: string;
  proExpiresAt?: string;
  streakCount: number;
  lastCheckInDate?: string;
  defaultAccountId?: string;
  nlpUsageToday?: { date: string; count: number };
  isGuest?: boolean;
}

export interface Account {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet' | 'savings' | 'investment' | 'credit_card';
  openingBalance: Money;
  color: string;
  createdAt: string;
  active: boolean;
  creditLimit?: Money;
  statementDay?: number;
  dueDay?: number;
  interestRate?: number; // annual percentage, e.g. 28 (%/year)
  isShared?: boolean;
  sharedMembers?: string[]; // e.g. ["Bạn", "Vợ/Chồng", "Nhóm bạn"]
  sharedGoalName?: string;
  bankCode?: string;
  bankBin?: string;
  accountNumber?: string;
  accountHolderName?: string;
}

export interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
  hidden: boolean;
  incomeKind?: 'active' | 'business' | 'passive';
  isEssential?: boolean;
  jarType?: 'nec' | 'ltss' | 'educ' | 'play' | 'ffa' | 'give'; // 6 Jars Method
}

export interface Transaction {
  id: string;
  name: string;
  amount: Money;
  /** Original entered amount and exchange snapshot when the transaction was recorded in foreign currency. */
  originalAmount?: number;
  currencyCode?: CurrencyCode;
  exchangeRateToVnd?: number;
  type: TxType;
  categoryId?: string;
  accountId: string;
  toAccountId?: string;
  date: string;
  method: string;
  note: string;
  status: Status;
  recurringId?: string;
  incomeSourceType?: 'active' | 'passive' | 'business' | 'investment_yield';
  receiptUrl?: string; // Device-only IndexedDB reference (legacy data URLs are migrated on edit)
  paymentIntentId?: string; // Linked Payment Intent from Smart QR
  paidByMember?: string; // for shared wallet expenses
  isSharedExpense?: boolean;
  is_synced?: boolean;
  sync_status?: 'PENDING' | 'SYNCED' | 'FAILED' | 'REQUIRES_PLAN';
  reconciledAt?: string;
  version?: number;
}

export interface Budget {
  id: string;
  name: string;
  categoryId?: string;
  limit: Money;
  month: string;
}

export interface GoalContribution {
  id: string;
  amount: Money;
  date: string;
  accountId: string;
  annualInterestRate?: number;
  termMonths?: number;
  maturityDate?: string;
  scheduled?: boolean;
  /** Interest actually credited by the financial institution, entered by the user. */
  creditedInterest?: Money;
  interestReceivedDate?: string;
  interestTransactionId?: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: Money;
  startDate: string;
  dueDate: string;
  accountId: string;
  icon: string;
  contributions: GoalContribution[];
  planType?: 'lump_sum' | 'monthly';
  monthlyContribution?: Money;
  sourceAccountId?: string;
  contributionDay?: number;
  annualInterestRate?: number;
  depositTermMonths?: number;
  /** Marks a goal tracked together with family or friends. */
  isShared?: boolean;
}

export interface DebtPayment {
  id: string;
  amount: Money;
  date: string;
  note: string;
}

export interface Debt {
  id: string;
  name: string;
  kind: 'owed' | 'lent';
  sourceType?: 'bank' | 'credit_card' | 'installment' | 'personal' | 'pawn' | 'other';
  principal: Money;
  startDate: string;
  /** Empty or undefined means the debt has no fixed maturity date. */
  dueDate?: string;
  interestRate?: number;
  interestType?: 'none' | 'simple' | 'compound';
  minimumPayment?: Money;
  payments: DebtPayment[];
}

export interface RecurringTransaction {
  id: string;
  name: string;
  amount: Money;
  type: 'income' | 'expense';
  categoryId: string;
  accountId: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  nextDate: string;
  /** Intended calendar day for monthly/yearly schedules (1–31), preserved across short months. */
  dayOfMonth?: number;
  active: boolean;
  autoExecute?: boolean;
  reminderDaysBefore?: 0 | 1 | 3 | 7;
  lastReminderDate?: string;
}

export type AssetClass =
  | 'stock'
  | 'fund'
  | 'etf'
  | 'bond'
  | 'gold'
  | 'savings'
  | 'crypto'
  | 'currency'
  | 'real_estate'
  | 'custom';
export type ForeignCurrencyCode = Exclude<CurrencyCode, 'VND'>;

export type InvestmentTxType =
  | 'BUY'
  | 'SELL'
  | 'DEPOSIT_FUND'
  | 'REDEEM_FUND'
  | 'DIVIDEND_CASH'
  | 'DIVIDEND_STOCK'
  | 'RIGHTS_ISSUE'
  | 'BOND_COUPON'
  | 'MATURITY'
  | 'STOCK_SPLIT'
  | 'TRANSFER_ACCOUNT'
  | 'ADJUSTMENT';

export type DataFreshness = 'realtime' | 'delayed' | 'eod' | 'nav_published' | 'manual' | 'reference' | 'unavailable';

export interface InvestmentTransaction {
  id: string;
  assetId: string;
  symbol: string;
  type: InvestmentTxType;
  date: string;
  quantity: number;
  unitPrice: Money;
  totalAmount: Money;
  fee: Money;
  tax: Money;
  realizedPnL?: Money;
  note?: string;
  accountId?: string;
}

export interface InvestmentSnapshot {
  capturedAt: string;
  totalValue: Money;
  totalCostBasis: Money;
  /** Number of tracked investment positions at this checkpoint (not units/shares). */
  assetCount?: number;
  /** Per asset class valuation captured alongside the portfolio total. */
  assetClassValues?: Partial<Record<AssetClass, Money>>;
  assetClassCostBasis?: Partial<Record<AssetClass, Money>>;
  /** Per-position values captured at this checkpoint. Older snapshots may not contain these maps. */
  assetValues?: Record<string, Money>;
  assetCostBasis?: Record<string, Money>;
}

export interface InvestmentAsset {
  id: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  /** Foreign currency code for cash holdings. Market value is stored in VND per unit. */
  currencyCode?: ForeignCurrencyCode;
  quantity: number;
  totalCostBasis: Money;
  currentUnitPrice: Money;
  annualYieldRate?: number;
  /** User-entered expected annual return for projection; does not accrue into current value. */
  expectedAnnualReturnPct?: number;
  /** Planned contribution amount and interval for forward projections. */
  recurringContributionAmount?: Money;
  recurringContributionIntervalMonths?: number;
  accountId?: string;
  updatedAt: string;
  targetTakeProfit?: Money;
  targetStopLoss?: Money;
  riskRewardRatio?: number;
  freshness?: DataFreshness;
  priceSource?: string;
  notes?: string;

  // Unified Vietnam Investment Extensions
  strategy_type?: 'DCA' | 'TRADE';
  quick_note?: string;
  trade_note?: string;
  termMonths?: number;
  startDate?: string;
  maturityDate?: string;
  accruedInterest?: Money;
  bankOrIssuer?: string;
  unit?: string;
}

export interface PayrollRecord {
  id: string;
  userId: string;
  month: string; // YYYY-MM
  status: 'draft' | 'verified' | 'paid';
  
  // 1. Contract & Mode
  contractSalary: Money;
  isProbation: boolean;
  probationRate: number; // default 0.85
  baseSalaryForInsurance: Money;

  // 2. Attendance & Work days
  standardWorkDays: number; // e.g. 22
  actualWorkDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;

  // 3. Overtime (OT)
  overtimeWeekdayHours: number; // 150%
  overtimeWeekendHours: number; // 200%
  overtimeHolidayHours: number; // 300%
  overtimePayTotal: Money;
  overtimeTaxExemptPay: Money;

  // 4. Allowances & Bonuses
  taxableAllowances: Money;
  nonTaxableAllowances: Money;
  performanceBonus: Money;
  salesCommission: Money;

  // 5. Gross Income
  grossIncome: Money;

  // 6. Employee Insurance (10.5%)
  socialInsuranceEmployee: Money; // 8%
  healthInsuranceEmployee: Money; // 1.5%
  unemploymentInsuranceEmployee: Money; // 1%
  totalInsuranceEmployee: Money; // 10.5%

  // 7. Employer Insurance (21.5% - for reference)
  socialInsuranceEmployer: Money; // 17.5%
  healthInsuranceEmployer: Money; // 3%
  unemploymentInsuranceEmployer: Money; // 1%
  totalInsuranceEmployer: Money; // 21.5%

  // 8. Personal Income Tax (PIT)
  personalDeduction: Money; // 11,000,000 VND
  dependentCount: number;
  dependentDeductionTotal: Money; // count * 4,400,000 VND
  taxableIncome: Money;
  assessableIncome: Money; // for 7-bracket progressive calculation
  pitWithheld: Money;

  // 9. Net Take-Home Salary
  netSalary: Money;
  isCustomNet?: boolean;
  lateDeductions?: Money;
  workDayDeductions?: Money;
  otherDeductions?: Money;
  note?: string;
  targetAccountId?: string;
  actualPaidDate?: string;
}

export interface QuickTemplate {
  id: string;
  label: string;
  name: string;
  amount: Money;
  type: 'income' | 'expense';
  categoryId: string;
  accountId?: string;
  isBusinessBundle?: boolean;
  costRatio?: number; // e.g. 0.6 = 60%
}

export interface Notification {
  id: string;
  title: string;
  read: boolean;
  date: string;
}

export interface SharedFund {
  paymentAccountId?: string;
  paymentAccount?: BillSplit['paymentAccount'];
  id: string;
  name: string;
  purpose: 'household' | 'parents' | 'trip' | 'custom';
  purposeLabel?: string;
  target?: Money;
  currency: 'VND';
  memberNames: string[];
  contributions: Array<{ id: string; memberName: string; memberEmail?: string; approvalStatus?: 'pending' | 'approved'; amount: Money; dueDate: string; frequency: 'weekly' | 'monthly' | 'once'; accountId?: string; fundAccountId?: string; paidAt?: string; transactionId?: string }>;
  expenses: Array<{ id: string; name: string; amount: Money; date: string; paidBy: string; accountId: string; transactionId?: string }>;
  createdAt: string;
  active: boolean;
}

export interface BillSplit {
  id: string;
  name: string;
  merchant?: string;
  total: Money;
  date: string;
  paidBy: string;
  accountId: string;
  /** Bank account selected by the bill owner to receive repayments through per-person VietQR. */
  paymentAccountId?: string;
  receiptUrl?: string;
  fundId?: string;
  shares: Array<{ id: string; person: string; email?: string; userId?: string; amount: Money; status: 'owed' | 'accepted' | 'partial' | 'paid'; paidAmount: Money; acceptedAt?: string; paidAt?: string; transactionId?: string }>;
  transactionId?: string;
  paymentAccount?: { bankCode?: string; bankBin?: string; accountNumber: string; accountHolderName?: string };
}

export interface PendingBankSuggestion {
  id: string;
  fingerprint: string;
  packageName: string;
  bankCode?: string;
  amount: Money;
  direction: 'IN' | 'OUT';
  timestamp: number;
  notificationTitle?: string;
  notificationText?: string;
  referenceId?: string;
  senderName?: string;
  senderAccountNumber?: string;
  senderBankName?: string;
  recipientName?: string;
  recipientAccountNumber?: string;
  recipientBankName?: string;
  description?: string;
  recipientInfo?: string;
  accountId?: string;
  recipientAccountId?: string;
  status: 'pending' | 'accepted' | 'dismissed';
}

export interface SixJarsConfig {
  nec: number; // 55%
  ltss: number; // 10%
  educ: number; // 10%
  play: number; // 10%
  ffa: number; // 10%
  give: number; // 5%
}

export type IncomeSourceType = 'salary' | 'freelance' | 'business' | 'investment' | 'commission' | 'other';

export interface IncomeMilestone {
  id: string;
  name: string; // e.g. "Đợt 1 - Cọc 30%", "Đợt 2", "Nghiệm thu"
  amount: Money;
  originalAmount?: number;
  currencyCode?: CurrencyCode;
  exchangeRateToVnd?: number;
  expectedDate?: string;
  receivedDate?: string;
  status: 'pending' | 'received';
  transactionId?: string; // links to completed Transaction
  accountId?: string;
  note?: string;
}

export interface IncomeContract {
  id: string;
  title: string;
  clientName?: string;
  sourceType: IncomeSourceType;
  totalContractValue: Money;
  originalTotalContractValue?: number;
  currencyCode?: CurrencyCode;
  exchangeRateToVnd?: number;
  startDate: string;
  expectedEndDate?: string;
  status: 'in_progress' | 'completed' | 'canceled';
  milestones: IncomeMilestone[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentIntentStatus =
  | 'SCANNED'
  | 'PENDING_PAYMENT'
  | 'AWAITING_CONFIRMATION'
  | 'CONFIRMED'
  | 'FAILED'
  | 'EXPIRED'
  | 'REVIEW_REQUIRED';

export type ConfirmationSource =
  | 'NOTIFICATION_LISTENER'
  | 'OPEN_BANKING_WEBHOOK'
  | 'RECEIPT_OCR'
  | 'MANUAL_ONE_TAP';

export interface PaymentIntent {
  id: string;
  user_id: string;
  source_qr_payload: string;
  destination_bank: string;
  destination_account: string;
  beneficiary_name: string | null;
  amount: number | null;
  currency: string;
  transfer_description: string | null;
  predicted_category_id: string | null;
  selected_source_bank: string | null;
  scanned_at: string;
  payment_started_at: string | null;
  confirmed_at: string | null;
  status: PaymentIntentStatus;
  confirmation_source: ConfirmationSource | null;
  matched_transaction_id: string | null;
  confidence_score: number | null;
  qr_type: 'VIETQR_STATIC' | 'VIETQR_DYNAMIC' | 'INVOICE_RECEIPT' | 'URL_SAFE' | 'UNKNOWN';
  crc_valid?: boolean;
}

export interface FinanceData {
  user: User;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  debts: Debt[];
  recurring: RecurringTransaction[];
  notifications: Notification[];
  /** Client-side audit trail for edits and deletions across personal finance records. */
  activityLog?: FinanceActivityEvent[];
  quickTemplates: QuickTemplate[];
  investments?: InvestmentAsset[];
  investmentTransactions?: InvestmentTransaction[];
  investmentSnapshots?: InvestmentSnapshot[];
  investmentAllocationTargets?: Partial<Record<AssetClass, number>>;
  netWorthSnapshots?: Array<{ month: string; value: Money; capturedAt: string }>;
  payrolls?: PayrollRecord[];
  incomeContracts?: IncomeContract[];
  paymentIntents?: PaymentIntent[];
  sixJarsConfig?: SixJarsConfig;
  userMcpConfig?: import('./types/unifiedInvestment').UserMcpConfig;
  smartInvestmentNotes?: import('./types/smartLedger').InvestmentNote[];
  hideRiskyAssetsGlobal?: boolean;
  sharedFunds?: SharedFund[];
  billSplits?: BillSplit[];
  onboardingCompleted?: boolean;
  onboardingProfile?: { household: 'personal' | 'family' | 'group'; priorities: string[]; wantsSharedFund: boolean };
  server_version?: number;
}

export interface FinanceActivityEvent {
  id: string;
  date: string;
  entityType: string;
  entityId: string;
  action: 'created' | 'updated' | 'deleted';
  title: string;
  detail: string;
  actor?: string;
  previousAmount?: Money;
  amount?: Money;
}
