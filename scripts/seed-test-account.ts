import fs from 'fs';
import path from 'path';
import { hashPassword } from '../src/server/auth/security';
import { seed } from '../src/mocks/data';
import type { FinanceData, Account, Budget, BillSplit, SavingsGoal, Debt, InvestmentAsset, InvestmentTransaction, PayrollRecord, IncomeContract } from '../src/types';
import type { DbUser } from '../src/server/db/database';
import type { FamilyWorkspace } from '../src/types/familyWorkspace';
import { buildAnnualBudgets, buildAnnualPayrolls, buildAnnualTransactions, rollingMonthKeys } from './testDataFactory';

const DB_PATH = path.resolve(process.env.FINORA_TEST_DB_PATH || '.data/finora_db.json');

// Generate 7-month payroll records (May to November 2026)
function generate7MonthsPayrolls(): PayrollRecord[] {
  const records: PayrollRecord[] = [];
  const payrollMonths = [
    { m: '2026-05', workDays: 21, ot: 0, bonus: 2000000 },
    { m: '2026-06', workDays: 22, ot: 4, bonus: 1500000 },
    { m: '2026-07', workDays: 23, ot: 2, bonus: 2500000 },
    { m: '2026-08', workDays: 22, ot: 0, bonus: 2000000 },
    { m: '2026-09', workDays: 22, ot: 6, bonus: 3000000 },
    { m: '2026-10', workDays: 23, ot: 4, bonus: 2000000 },
    { m: '2026-11', workDays: 22, ot: 2, bonus: 2000000 }
  ];

  for (const item of payrollMonths) {
    const gross = 35000000 + item.bonus + (item.ot * 250000);
    const bhxh = 2800000;
    const bhyt = 525000;
    const bhtn = 350000;
    const totalInsurance = bhxh + bhyt + bhtn;
    const pit = 2150000;
    const net = gross - totalInsurance - pit;

    records.push({
      id: `pay-${item.m}`,
      userId: 'test-user',
      month: item.m,
      status: 'paid',
      contractSalary: 35000000,
      isProbation: false,
      probationRate: 1.0,
      baseSalaryForInsurance: 35000000,
      standardWorkDays: item.workDays,
      actualWorkDays: item.workDays,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      overtimeWeekdayHours: item.ot,
      overtimeWeekendHours: 0,
      overtimeHolidayHours: 0,
      overtimePayTotal: item.ot * 250000,
      overtimeTaxExemptPay: item.ot * 80000,
      taxableAllowances: 1500000,
      nonTaxableAllowances: 730000,
      performanceBonus: item.bonus,
      salesCommission: 0,
      grossIncome: gross,
      socialInsuranceEmployee: bhxh,
      healthInsuranceEmployee: bhyt,
      unemploymentInsuranceEmployee: bhtn,
      totalInsuranceEmployee: totalInsurance,
      socialInsuranceEmployer: 6125000,
      healthInsuranceEmployer: 1050000,
      unemploymentInsuranceEmployer: 350000,
      totalInsuranceEmployer: 7525000,
      personalDeduction: 11000000,
      dependentCount: 1,
      dependentDeductionTotal: 4400000,
      taxableIncome: gross - 730000 - (item.ot * 80000),
      assessableIncome: gross - 730000 - (item.ot * 80000) - totalInsurance - 15400000,
      pitWithheld: pit,
      isCustomNet: false,
      lateDeductions: 0,
      workDayDeductions: 0,
      otherDeductions: 0,
      netSalary: net,
      targetAccountId: 'bank',
      actualPaidDate: `${item.m}-${item.workDays >= 28 ? 28 : item.workDays}`
    });
  }

  return records;
}

export function buildCompleteFinanceData(userObj: any): FinanceData {
  const accounts: Account[] = [
    {
      id: 'bank',
      name: 'Vietcombank DigiBank',
      type: 'bank',
      openingBalance: 48500000,
      color: '#008450',
      createdAt: '2026-05-01',
      active: true
    },
    {
      id: 'wallet',
      name: 'Ví Điện Tử MoMo',
      type: 'ewallet',
      openingBalance: 2450000,
      color: '#a50064',
      createdAt: '2026-05-01',
      active: true
    },
    {
      id: 'saving',
      name: 'Sổ Tiết Kiệm BIDV (5.8%/năm)',
      type: 'savings',
      openingBalance: 120000000,
      color: '#005f9e',
      createdAt: '2026-05-01',
      active: true
    },
    {
      id: 'cash',
      name: 'Tiền mặt trong ví',
      type: 'cash',
      openingBalance: 3850000,
      color: '#10b981',
      createdAt: '2026-05-01',
      active: true
    },
    {
      id: 'card',
      name: 'Thẻ tín dụng Techcombank Visa',
      type: 'credit_card',
      openingBalance: 0,
      color: '#ea1c24',
      createdAt: '2026-05-01',
      active: true
    }
  ];

  const transactions = buildAnnualTransactions(accounts, userObj.id);
  const payrolls = buildAnnualPayrolls(generate7MonthsPayrolls()[0], userObj.id);

  const budgets: Budget[] = buildAnnualBudgets();

  const goals: SavingsGoal[] = [
    {
      id: 'g1',
      name: 'Quỹ dự phòng khẩn cấp (6 tháng)',
      target: 120000000,
      startDate: '2026-05-01',
      dueDate: '2027-05-01',
      accountId: 'saving',
      icon: 'ShieldCheck',
      contributions: [
        { id: 'c1', amount: 20000000, date: '2026-05-10', accountId: 'saving' },
        { id: 'c2', amount: 15000000, date: '2026-07-15', accountId: 'saving' },
        { id: 'c3', amount: 25000000, date: '2026-09-12', accountId: 'saving' },
        { id: 'c4', amount: 25000000, date: '2026-11-06', accountId: 'saving' }
      ]
    },
    {
      id: 'g2',
      name: 'Mua MacBook Pro M4 Max',
      target: 65000000,
      startDate: '2026-06-01',
      dueDate: '2027-02-28',
      accountId: 'saving',
      icon: 'Laptop',
      contributions: [
        { id: 'c5', amount: 15000000, date: '2026-06-20', accountId: 'saving' },
        { id: 'c6', amount: 15000000, date: '2026-08-25', accountId: 'saving' },
        { id: 'c7', amount: 12000000, date: '2026-10-20', accountId: 'saving' }
      ]
    },
    {
      id: 'g3',
      name: 'Du lịch Nhật Bản mùa hoa anh đào',
      target: 50000000,
      startDate: '2026-07-01',
      dueDate: '2027-04-10',
      accountId: 'saving',
      icon: 'Plane',
      isShared: true,
      contributions: [
        { id: 'c8', amount: 10000000, date: '2026-07-28', accountId: 'saving' },
        { id: 'c9', amount: 15000000, date: '2026-10-15', accountId: 'saving' }
      ]
    },
    { id: 'g4', name: 'Mua nhà cùng gia đình', target: 1800000000, startDate: '2026-05-01', dueDate: '2030-12-31', accountId: 'saving', icon: 'Home', isShared: true, planType: 'monthly', monthlyContribution: 12000000, sourceAccountId: 'bank', contributionDay: 5, contributions: [{ id: 'c10', amount: 24000000, date: '2026-06-05', accountId: 'saving' }, { id: 'c11', amount: 12000000, date: '2026-07-05', accountId: 'saving' }, { id: 'c12', amount: 12000000, date: '2026-08-05', accountId: 'saving' }] },
    { id: 'g5', name: 'Học phí cao học', target: 90000000, startDate: '2026-09-01', dueDate: '2027-09-01', accountId: 'saving', icon: 'GraduationCap', planType: 'monthly', monthlyContribution: 7500000, sourceAccountId: 'bank', contributionDay: 10, contributions: [{ id: 'c13', amount: 7500000, date: '2026-10-10', accountId: 'saving' }, { id: 'c14', amount: 7500000, date: '2026-11-10', accountId: 'saving' }] }
  ];

  const debts: Debt[] = [
    {
      id: 'd1',
      name: 'Cho bạn thân mượn tiền (Minh Tuấn)',
      kind: 'lent',
      principal: 20000000,
      startDate: '2026-06-15',
      dueDate: '2027-01-15',
      interestRate: 0,
      payments: [
        { id: 'p1', amount: 10000000, date: '2026-09-15', note: 'Trả trước đợt 1' }
      ]
    },
    {
      id: 'd2',
      name: 'Trả góp xe máy Honda AirBlade 0%',
      kind: 'owed',
      principal: 36000000,
      startDate: '2026-05-15',
      dueDate: '2027-05-15',
      interestRate: 0,
      payments: [
        { id: 'p2', amount: 3000000, date: '2026-06-15', note: 'Kỳ 1' },
        { id: 'p3', amount: 3000000, date: '2026-07-15', note: 'Kỳ 2' },
        { id: 'p4', amount: 3000000, date: '2026-08-15', note: 'Kỳ 3' },
        { id: 'p5', amount: 3000000, date: '2026-09-15', note: 'Kỳ 4' },
        { id: 'p6', amount: 3000000, date: '2026-10-15', note: 'Kỳ 5' },
        { id: 'p7', amount: 3000000, date: '2026-11-15', note: 'Kỳ 6' }
      ]
    }
  ];

  const investments: InvestmentAsset[] = [
    {
      id: 'inv-1',
      symbol: 'FPT',
      name: 'Công ty Cổ phần FPT',
      assetClass: 'stock',
      quantity: 500,
      totalCostBasis: 57500000,
      currentUnitPrice: 138000,
      targetTakeProfit: 160000,
      targetStopLoss: 120000,
      riskRewardRatio: 2.5,
      expectedAnnualReturnPct: 9.5,
      freshness: 'realtime',
      updatedAt: '2026-11-28'
    },
    {
      id: 'inv-2',
      symbol: 'HPG',
      name: 'Tập đoàn Hòa Phát',
      assetClass: 'stock',
      quantity: 1500,
      totalCostBasis: 38250000,
      currentUnitPrice: 28200,
      targetTakeProfit: 33000,
      targetStopLoss: 24500,
      riskRewardRatio: 1.8,
      expectedAnnualReturnPct: 8,
      freshness: 'realtime',
      updatedAt: '2026-11-28'
    },
    {
      id: 'inv-3',
      symbol: 'SJC',
      name: 'Vàng miếng SJC 9999 (Lượng)',
      assetClass: 'gold',
      quantity: 2,
      totalCostBasis: 168000000,
      currentUnitPrice: 88500000,
      expectedAnnualReturnPct: 6.5,
      freshness: 'eod',
      updatedAt: '2026-11-28'
    },
    {
      id: 'inv-4',
      symbol: 'DCDS',
      name: 'Quỹ Cổ phiếu Năng động Dragon Capital',
      assetClass: 'fund',
      quantity: 1200,
      totalCostBasis: 31200000,
      currentUnitPrice: 84200,
      expectedAnnualReturnPct: 10,
      freshness: 'nav_published',
      updatedAt: '2026-11-28'
    },
    {
      id: 'inv-5',
      symbol: 'BIDV-SAVINGS',
      name: 'Tiền gửi tiết kiệm BIDV 12 tháng',
      assetClass: 'savings',
      quantity: 1,
      totalCostBasis: 120000000,
      currentUnitPrice: 120000000,
      annualYieldRate: 5.8,
      expectedAnnualReturnPct: 5.8,
      freshness: 'manual',
      updatedAt: '2026-11-28'
    },
    { id: 'inv-6', symbol: 'E1VFVN30', name: 'ETF mô phỏng VN30', assetClass: 'fund', quantity: 2400, totalCostBasis: 52000000, currentUnitPrice: 23600, expectedAnnualReturnPct: 9, freshness: 'nav_published', updatedAt: '2026-11-28' },
    { id: 'inv-7', symbol: 'VNM', name: 'Công ty Cổ phần Sữa Việt Nam', assetClass: 'stock', quantity: 700, totalCostBasis: 46200000, currentUnitPrice: 67500, targetTakeProfit: 76000, targetStopLoss: 61000, riskRewardRatio: 1.4, expectedAnnualReturnPct: 7.5, freshness: 'eod', updatedAt: '2026-11-28' },
    { id: 'inv-8', symbol: 'BOND-DEMO-01', name: 'Trái phiếu doanh nghiệp demo (mô phỏng)', assetClass: 'bond', quantity: 1, totalCostBasis: 50000000, currentUnitPrice: 51500000, annualYieldRate: 7.2, expectedAnnualReturnPct: 7.2, freshness: 'manual', updatedAt: '2026-11-28' },
    { id: 'inv-9', symbol: 'USD-CASH', name: 'Dự trữ đô la Mỹ', assetClass: 'currency', currencyCode: 'USD', quantity: 850, totalCostBasis: 21632500, currentUnitPrice: 25450, expectedAnnualReturnPct: 0, freshness: 'manual', updatedAt: '2026-11-28' }
  ];

  const investmentTransactions: InvestmentTransaction[] = [
    {
      id: 'itx-1',
      assetId: 'inv-1',
      symbol: 'FPT',
      type: 'BUY',
      quantity: 500,
      unitPrice: 115000,
      totalAmount: 57500000,
      fee: 86250,
      tax: 0,
      date: '2026-05-20',
      note: 'Mua gom tích sản định kỳ dài hạn'
    },
    {
      id: 'itx-2',
      assetId: 'inv-2',
      symbol: 'HPG',
      type: 'BUY',
      quantity: 1500,
      unitPrice: 25500,
      totalAmount: 38250000,
      fee: 57375,
      tax: 0,
      date: '2026-06-18',
      note: 'Mua đầu tư chu kỳ ngành thép và hạ tầng'
    },
    {
      id: 'itx-3',
      assetId: 'inv-3',
      symbol: 'SJC',
      type: 'BUY',
      quantity: 2,
      unitPrice: 84000000,
      totalAmount: 168000000,
      fee: 0,
      tax: 0,
      date: '2026-07-10',
      note: 'Tích sản vàng phòng thủ chống lạm phát'
    }
  ];

  const incomeContracts: IncomeContract[] = [
    {
      id: 'ic-consulting',
      title: 'Hợp đồng tư vấn Chuyển đổi số & Tự động hóa',
      clientName: 'Công ty Cổ phần Alpha Enterprise',
      sourceType: 'business',
      totalContractValue: 45000000,
      startDate: '2026-08-01',
      expectedEndDate: '2026-12-31',
      status: 'in_progress',
      notes: 'Tư vấn kiến trúc hệ thống và quy trình quản lý tài chính doanh nghiệp',
      createdAt: '2026-08-01',
      updatedAt: '2026-11-20',
      milestones: [
        {
          id: 'ms-1',
          name: 'Đợt 1 - Tạm ứng ký hợp đồng (30%)',
          amount: 13500000,
          expectedDate: '2026-08-10',
          receivedDate: '2026-08-12',
          status: 'received',
          accountId: 'bank'
        },
        {
          id: 'ms-2',
          name: 'Đợt 2 - Bàn giao bản thiết kế kỹ thuật (40%)',
          amount: 18000000,
          expectedDate: '2026-10-15',
          receivedDate: '2026-10-18',
          status: 'received',
          accountId: 'bank'
        },
        {
          id: 'ms-3',
          name: 'Đợt 3 - Nghiệm thu hoàn tất (30%)',
          amount: 13500000,
          expectedDate: '2026-12-25',
          status: 'pending'
        }
      ]
    }
  ];

  return {
    user: userObj,
    accounts,
    categories: structuredClone(seed.categories),
    transactions,
    budgets,
    goals,
    debts,
    recurring: structuredClone(seed.recurring),
    notifications: [
      {
        id: 'noti-welcome-test',
        title: 'Chào mừng bạn đến với Finora - Tích Sản! Toàn bộ 7 tháng dữ liệu giao dịch và các module đã sẵn sàng để bạn kiểm thử.',
        date: '2026-11-28',
        read: false
      },
      {
        id: 'noti-vip',
        title: 'Tài khoản của bạn đã được nâng cấp đặc quyền VIP Gold vĩnh viễn với đầy đủ tính năng thông minh.',
        date: '2026-11-28',
        read: false
      }
    ],
    quickTemplates: structuredClone(seed.quickTemplates),
    investments,
    investmentTransactions: [...investmentTransactions,
      { id: 'itx-4', assetId: 'inv-4', symbol: 'DCDS', type: 'BUY', quantity: 1200, unitPrice: 26000, totalAmount: 31200000, fee: 0, tax: 0, date: '2026-08-08', note: 'Mua chứng chỉ quỹ cổ phiếu định kỳ' },
      { id: 'itx-5', assetId: 'inv-6', symbol: 'E1VFVN30', type: 'BUY', quantity: 2400, unitPrice: 21667, totalAmount: 52000000, fee: 52000, tax: 0, date: '2026-09-12', note: 'ETF mô phỏng chỉ số, dữ liệu demo' },
      { id: 'itx-6', assetId: 'inv-7', symbol: 'VNM', type: 'BUY', quantity: 700, unitPrice: 66000, totalAmount: 46200000, fee: 69300, tax: 0, date: '2026-10-03', note: 'Cổ phiếu cổ tức, dữ liệu demo' }
    ],
    payrolls,
    incomeContracts,
    sharedFunds: [
      { id: 'fund-home-demo', name: 'Chi phí sinh hoạt gia đình', purpose: 'household', currency: 'VND', memberNames: ['Nguyễn Minh Anh', 'Trần Thu Hà', 'Người Dùng Thử Nghiệm'], createdAt: '2026-05-01', active: true, contributions: [
        { id: 'fc1', memberName: 'Nguyễn Minh Anh', amount: 5000000, dueDate: '2026-12-05', frequency: 'monthly', accountId: 'bank', paidAt: '2026-11-05' },
        { id: 'fc2', memberName: 'Trần Thu Hà', amount: 3500000, dueDate: '2026-12-05', frequency: 'monthly', accountId: 'bank', paidAt: '2026-11-06' },
        { id: 'fc3', memberName: 'Người Dùng Thử Nghiệm', amount: 4500000, dueDate: '2026-12-05', frequency: 'monthly', accountId: 'bank' }
      ], expenses: [{ id: 'fe1', name: 'Mua đồ dùng căn hộ', amount: 2850000, date: '2026-11-12', paidBy: 'Nguyễn Minh Anh', accountId: 'bank' }] },
      { id: 'fund-trip-demo', name: 'Du lịch Đà Nẵng 2027', purpose: 'trip', target: 45000000, currency: 'VND', memberNames: ['Người Dùng Thử Nghiệm', 'Lê Hoàng Nam'], createdAt: '2026-08-01', active: true, contributions: [{ id: 'fc4', memberName: 'Người Dùng Thử Nghiệm', amount: 2500000, dueDate: '2026-12-15', frequency: 'monthly', accountId: 'saving', paidAt: '2026-11-15' }, { id: 'fc5', memberName: 'Lê Hoàng Nam', amount: 2500000, dueDate: '2026-12-15', frequency: 'monthly', accountId: 'saving' }], expenses: [] },
      { id: 'fund-parents-demo', name: 'Gửi bố mẹ hàng tháng', purpose: 'parents', currency: 'VND', memberNames: ['Người Dùng Thử Nghiệm', 'Nguyễn Minh Anh'], createdAt: '2026-05-01', active: true, contributions: [{ id: 'fc6', memberName: 'Người Dùng Thử Nghiệm', amount: 4000000, dueDate: '2026-12-01', frequency: 'monthly', accountId: 'bank', paidAt: '2026-11-01' }, { id: 'fc7', memberName: 'Nguyễn Minh Anh', amount: 2000000, dueDate: '2026-12-01', frequency: 'monthly', accountId: 'bank', paidAt: '2026-11-02' }], expenses: [{ id: 'fe2', name: 'Thuốc và khám sức khỏe', amount: 1800000, date: '2026-11-03', paidBy: 'Người Dùng Thử Nghiệm', accountId: 'bank' }] }
    ],
    billSplits: [
    { id: 'bill-demo-1', name: 'Ăn tối sinh nhật', merchant: 'Pizza 4P’s', total: 2160000, date: '2026-11-18', paidBy: 'Người Dùng Thử Nghiệm', accountId: 'bank', shares: [
        { id: 'bs1', person: 'Người Dùng Thử Nghiệm', amount: 720000, paidAmount: 720000, status: 'paid' },
        { id: 'bs2', person: 'Nguyễn Minh Anh', email: 'minhanh.demo@example.invalid', amount: 720000, paidAmount: 720000, status: 'paid' },
        { id: 'bs3', person: 'Lê Hoàng Nam', email: 'hoangnam.demo@example.invalid', amount: 720000, paidAmount: 0, status: 'owed' }
      ] },
      { id: 'bill-demo-2', name: 'Đặt sân cầu lông', merchant: 'Cầu lông Tân Bình', total: 840000, date: '2026-11-22', paidBy: 'Nguyễn Minh Anh', accountId: 'wallet', shares: [
        { id: 'bs4', person: 'Nguyễn Minh Anh', amount: 280000, paidAmount: 280000, status: 'paid' },
        { id: 'bs5', person: 'Người Dùng Thử Nghiệm', email: 'test@example.invalid', amount: 280000, paidAmount: 100000, status: 'partial' },
        { id: 'bs6', person: 'Trần Thu Hà', email: 'thuh.demo@example.invalid', amount: 280000, paidAmount: 0, status: 'owed' }
      ] }
    ]
  };
}

const DEMO_PASSWORD = process.env.FINORA_TEST_PASSWORD || 'FinoraDemo!2026';
const DEMO_PROFILES = [
  { id: 'usr_test_huyen', name: 'Nguyễn Thị Ngọc Huyền', email: 'huyen.demo@finora.test', relationship: 'family' as const },
  { id: 'usr_test_tung', name: 'Trần Thanh Tùng', email: 'tung.demo@finora.test', relationship: 'family' as const },
  { id: 'usr_test_huy', name: 'Nguyên Quang Huy', email: 'huy.demo@finora.test', relationship: 'colleague' as const },
];

function parseLocalEnv(): Record<string, string> {
  const envPath = path.resolve('.env');
  if (!fs.existsSync(envPath)) return {};
  return Object.fromEntries(fs.readFileSync(envPath, 'utf8').split(/\r?\n/).flatMap(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return [];
    const separator = trimmed.indexOf('=');
    if (separator < 1) return [];
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    return [[key, value]];
  }));
}

function createDemoUser(profile: typeof DEMO_PROFILES[number]): DbUser {
  const now = new Date();
  const past = new Date(now.getTime() - 365 * 86400000).toISOString().slice(0, 10);
  const today = now.toISOString().slice(0, 10);
  const goldExpires = new Date(now.getTime() + 365 * 86400000).toISOString();
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    role: 'user',
    currency: 'VND',
    financialMonthStart: 1,
    plan: 'gold',
    subscription_status: 'active',
    trial_started_at: past,
    trial_ends_at: goldExpires,
    current_plan_id: 'plan-gold-year',
    streakCount: 12,
    lastCheckInDate: today,
    defaultAccountId: 'bank',
    nlpUsageToday: { date: today, count: 0 },
    isSuspended: false,
    createdAt: past,
    lastActive: today,
    emailVerified: true,
    passwordHash: hashPassword(DEMO_PASSWORD),
    type_method_login: 'password'
  };
}

function replaceDemoNames(data: FinanceData, currentUser: DbUser): FinanceData {
  const [huyen, tung, huy] = DEMO_PROFILES;
  const replacements: Array<[string, string]> = [
    ['Người Dùng Thử Nghiệm', currentUser.name],
    ['Nguyễn Minh Anh', huyen.name],
    ['Trần Thu Hà', tung.name],
    ['Lê Hoàng Nam', huy.name],
    ['minhanh.demo@example.invalid', huyen.email],
    ['thuh.demo@example.invalid', tung.email],
    ['hoangnam.demo@example.invalid', huy.email],
    ['test@example.invalid', currentUser.email],
  ];
  let serialized = JSON.stringify(data);
  for (const [from, to] of replacements) serialized = serialized.replaceAll(from, to);
  return JSON.parse(serialized) as FinanceData;
}

function populateYearlyModules(data: FinanceData, user: DbUser): FinanceData {
  const now = new Date();
  const months = rollingMonthKeys(now);
  const today = now.toISOString().slice(0, 10);
  const participants = DEMO_PROFILES;
  data.user = user;
  data.transactions = buildAnnualTransactions(data.accounts, user.id, now);
  data.budgets = buildAnnualBudgets();
  data.payrolls = buildAnnualPayrolls(data.payrolls?.[0] || generate7MonthsPayrolls()[0], user.id);
  data.goals = data.goals.map((goal, index) => ({
    ...goal,
    contributions: months.map((month, monthIndex) => ({
      id: `${user.id}-${goal.id}-contribution-${month}`,
      amount: 500000 + (index + 1) * 150000 + monthIndex % 3 * 100000,
      date: `${month}-10`,
      accountId: goal.accountId
    }))
  }));
  data.sharedFunds = (data.sharedFunds || []).map((fund, index) => ({
    ...fund,
    memberNames: participants.map(person => person.name),
    createdAt: `${months[0]}-01`,
    contributions: months.flatMap((month, monthIndex) => participants.map((person, personIndex) => ({
      id: `${user.id}-${fund.id}-${month}-${personIndex}`,
      memberName: person.name,
      memberEmail: person.email,
      amount: 600000 + index * 250000 + personIndex * 100000,
      dueDate: `${month}-05`,
      frequency: 'monthly' as const,
      accountId: personIndex === 1 ? 'saving' : 'bank',
      paidAt: month < months[months.length - 1] || monthIndex % 2 === 0 ? `${month}-05` : undefined,
      approvalStatus: 'approved' as const
    }))),
    expenses: months.map((month, monthIndex) => ({
      id: `${user.id}-${fund.id}-expense-${month}`,
      name: monthIndex % 2 ? 'Chi phí sinh hoạt chung' : 'Mua đồ dùng gia đình',
      amount: 350000 + monthIndex * 17000,
      date: `${month}-12`,
      paidBy: participants[monthIndex % participants.length].name,
      accountId: 'bank'
    }))
  }));
  data.billSplits = months.map((month, monthIndex) => {
    const total = 900000 + monthIndex * 25000;
    const each = Math.round(total / 3);
    return {
      id: `${user.id}-bill-${month}`,
      name: monthIndex % 2 ? 'Ăn trưa nhóm' : 'Mua đồ dùng chung',
      merchant: monthIndex % 2 ? 'Quán cơm văn phòng' : 'Siêu thị gần nhà',
      total: each * 3,
      date: `${month}-10`,
      paidBy: participants[monthIndex % participants.length].name,
      accountId: 'bank',
      shares: participants.map((person, personIndex) => {
        const state = monthIndex % 3;
        const paidAmount = state === 0 ? 0 : state === 1 && personIndex === 2 ? Math.round(each / 2) : each;
        return {
          id: `${user.id}-bill-${month}-share-${personIndex}`,
          person: person.name,
          email: person.email,
          userId: person.id,
          amount: each,
          paidAmount,
          status: paidAmount === each ? 'paid' as const : paidAmount ? 'partial' as const : 'owed' as const,
          paidAt: paidAmount ? `${month}-14` : undefined
        };
      })
    };
  });
  const demoClassValues = {
    stock: { value: 158750000, cost: 142450000, wave: 0.035 },
    fund: { value: 157640000, cost: 83200000, wave: 0.025 },
    gold: { value: 177000000, cost: 168000000, wave: 0.045 },
    savings: { value: 120000000, cost: 120000000, wave: 0.008 },
    bond: { value: 51500000, cost: 50000000, wave: 0.012 }
  } as const;
  data.investmentSnapshots = months.map((month, index) => {
    const progress = index / Math.max(1, months.length - 1);
    const assetClassValues = Object.fromEntries(Object.entries(demoClassValues).map(([assetClass, item], classIndex) => {
      const wave = Math.sin(progress * Math.PI * (1.1 + classIndex * 0.18) + classIndex) * item.wave;
      return [assetClass, Math.round(item.value * (0.84 + progress * 0.16 + wave * Math.sin(Math.PI * progress)))];
    }));
    const assetClassCostBasis = Object.fromEntries(Object.entries(demoClassValues).map(([assetClass, item]) => [assetClass, Math.round(item.cost * (0.88 + progress * 0.12))]));
    return {
      capturedAt: `${month}-28`,
      totalValue: Object.values(assetClassValues).reduce((sum, value) => sum + value, 0),
      totalCostBasis: Object.values(assetClassCostBasis).reduce((sum, value) => sum + value, 0),
      assetClassValues,
      assetClassCostBasis,
      assetCount: data.investments?.length || 8
    };
  });
  data.netWorthSnapshots = months.map((month, index) => ({ month, value: 185000000 + index * 4200000, capturedAt: `${month}-28` }));
  data.sixJarsConfig = { nec: 55, ltss: 10, educ: 10, play: 10, ffa: 10, give: 5 };
  data.onboardingCompleted = true;
  data.onboardingProfile = { household: user.id === 'usr_test_huy' ? 'group' : 'family', priorities: ['spending', 'budget', 'saving', 'debt'], wantsSharedFund: true };
  data.notifications = [
    { id: `${user.id}-welcome`, title: 'Bộ dữ liệu demo 12 tháng đã sẵn sàng để kiểm thử.', date: today, read: false },
    { id: `${user.id}-bill-reminder`, title: 'Nhắc thử: tiền điện tháng này đến hạn.', date: today, read: false },
    ...(data.notifications || []).slice(0, 8)
  ];
  data.paymentIntents = [
    {
      id: `${user.id}-intent-pending`, user_id: user.id, source_qr_payload: 'DEMO_VIETQR_PENDING',
      destination_bank: 'VCB', destination_account: 'DEMO-ACCOUNT', beneficiary_name: 'Người nhận demo',
      amount: 285000, currency: 'VND', transfer_description: 'Thanh toan hoa don demo', predicted_category_id: 'bills',
      selected_source_bank: 'bank', scanned_at: new Date(now.getTime() - 2 * 3600000).toISOString(), payment_started_at: null,
      confirmed_at: null, status: 'AWAITING_CONFIRMATION', confirmation_source: null, matched_transaction_id: null,
      confidence_score: null, qr_type: 'VIETQR_DYNAMIC'
    },
    {
      id: `${user.id}-intent-confirmed`, user_id: user.id, source_qr_payload: 'DEMO_VIETQR_CONFIRMED',
      destination_bank: 'VCB', destination_account: 'DEMO-ACCOUNT', beneficiary_name: 'Người nhận demo',
      amount: 125000, currency: 'VND', transfer_description: 'Demo da xac nhan', predicted_category_id: 'food',
      selected_source_bank: 'bank', scanned_at: new Date(now.getTime() - 14 * 86400000).toISOString(), payment_started_at: null,
      confirmed_at: new Date(now.getTime() - 14 * 86400000 + 60000).toISOString(), status: 'CONFIRMED',
      confirmation_source: 'MANUAL_ONE_TAP', matched_transaction_id: null, confidence_score: 1, qr_type: 'VIETQR_DYNAMIC'
    }
  ];
  return data;
}

function buildDemoWorkspaces(financeByUser: Map<string, FinanceData>): FamilyWorkspace[] {
  const [huyen, tung, huy] = DEMO_PROFILES;
  const familyData = financeByUser.get(huyen.id)!;
  const teamData = financeByUser.get(huy.id)!;
  const now = new Date().toISOString();
  return [
    {
      id: 'ws-demo-household', name: 'Gia đình Huyền & Tùng', ownerUserId: huyen.id,
      members: [{ userId: huyen.id, name: huyen.name, role: 'owner' }, { userId: tung.id, name: tung.name, role: 'editor' }],
      sharedFunds: structuredClone(familyData.sharedFunds || []), billSplits: structuredClone(familyData.billSplits || []), version: 1, updatedAt: now
    },
    {
      id: 'ws-demo-colleagues', name: 'Nhóm đồng nghiệp', ownerUserId: huy.id,
      members: [{ userId: huy.id, name: huy.name, role: 'owner' }, { userId: huyen.id, name: huyen.name, role: 'editor' }, { userId: tung.id, name: tung.name, role: 'editor' }],
      sharedFunds: structuredClone(teamData.sharedFunds || []), billSplits: structuredClone(teamData.billSplits || []), version: 1, updatedAt: now
    }
  ];
}

async function run() {
  if (process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'test') throw new Error('Seed is restricted to a local development database.');
  if (process.env.FINORA_ALLOW_TEST_SEED !== 'true') throw new Error('Set FINORA_ALLOW_TEST_SEED=true to enable the local demo reset.');
  if (DB_PATH !== path.resolve('.data/finora_db.json')) throw new Error('Refusing to seed a database outside the local development DB path.');
  if (!fs.existsSync(DB_PATH)) throw new Error('Local database file not found. Start Finora once before seeding.');

  const localEnv = parseLocalEnv();
  const appUrl = process.env.APP_URL || localEnv.APP_URL || 'http://localhost';
  if (/tichsan\.site$/i.test(new URL(appUrl).hostname)) throw new Error('Refusing to seed while APP_URL points to the hosted Finora domain.');
  const encryptionKey = process.env.DB_ENCRYPTION_KEY || localEnv.DB_ENCRYPTION_KEY;
  if (!encryptionKey) throw new Error('DB_ENCRYPTION_KEY is not configured in the local environment.');
  process.env.DB_ENCRYPTION_KEY = encryptionKey;

  const backupPath = `${DB_PATH}.before-demo-reset-${Date.now()}.bak`;
  fs.copyFileSync(DB_PATH, backupPath);
  fs.chmodSync(backupPath, 0o600);

  const { db } = await import('../src/server/db/database');
  const fixtures: Array<{ user: DbUser; financeData: FinanceData }> = [];
  const financeByUser = new Map<string, FinanceData>();
  for (const profile of DEMO_PROFILES) {
    const user = createDemoUser(profile);
    const financeData = populateYearlyModules(replaceDemoNames(buildCompleteFinanceData(user), user), user);
    fixtures.push({ user, financeData });
    financeByUser.set(user.id, financeData);
  }
  const workspaces = buildDemoWorkspaces(financeByUser);
  db.replaceAccountsForLocalDemo(fixtures, workspaces);

  console.log(`Local test DB reset complete. Admin accounts were preserved; ${fixtures.length} demo accounts now have one year of sample finance data.`);
  for (const { user, financeData } of fixtures) {
    console.log(`${user.name} | ${user.email} | ${financeData.transactions.length} transactions | ${financeData.budgets.length} budgets | ${financeData.payrolls?.length || 0} payrolls`);
  }
  console.log(`Test password for all three accounts: ${DEMO_PASSWORD}`);
  console.log(`Encrypted backup saved at: ${backupPath}`);
}

run().catch(err => {
  console.error('Error seeding test account:', err);
  process.exit(1);
});
