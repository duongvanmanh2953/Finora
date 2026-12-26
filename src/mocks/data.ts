import { format, subDays } from 'date-fns';
import type { FinanceData, Transaction, QuickTemplate, PayrollRecord } from '../types';
import { calculatePayroll } from '../lib/payrollEngine';
import { recordInvestmentSnapshot } from '../lib/investmentHistory';

const today = new Date();
const day = (n: number) => format(subDays(today, n), 'yyyy-MM-dd');
const month = format(today, 'yyyy-MM');

const expenseNames = [
  ['Ăn trưa cùng đồng nghiệp', 'food', 185000],
  ['Cà phê cuối tuần', 'food', 89000],
  ['Siêu thị cuối tuần', 'food', 620000],
  ['Grab đi làm', 'transport', 92000],
  ['Tiền thuê nhà', 'housing', 6500000],
  ['Mua đồ gia dụng', 'shopping', 780000],
  ['Xem phim', 'entertainment', 195000],
  ['Khám sức khỏe', 'health', 450000],
  ['Khóa học trực tuyến', 'education', 890000],
  ['Hóa đơn điện nước', 'bills', 1240000],
  ['Vé máy bay', 'travel', 1750000],
  ['Đăng ký ứng dụng', 'other', 139000]
] as const;

const transactions: Transaction[] = [];
for (let i = 0; i < 45; i++) {
  const e = expenseNames[i % expenseNames.length];
  transactions.push({
    id: `tx-${i + 1}`,
    name: e[0],
    amount: e[2] + (i % 4) * 23000,
    type: 'expense',
    categoryId: e[1],
    accountId: i % 5 === 0 ? 'wallet' : 'bank',
    date: day(i * 2),
    method: i % 5 === 0 ? 'Ví điện tử' : 'Chuyển khoản',
    note: i % 7 === 0 ? 'Chi tiêu sinh hoạt' : '',
    status: 'completed'
  });
  if (i % 4 === 0) {
    transactions.push({
      id: `inc-${i}`,
      name: i % 15 === 0 ? 'Lương tháng' : 'Thu nhập làm thêm',
      amount: i % 15 === 0 ? 28500000 : 1800000,
      type: 'income',
      categoryId: i % 15 === 0 ? 'salary' : 'freelance',
      accountId: 'bank',
      date: day(i * 2 + 1),
      method: 'Chuyển khoản',
      note: '',
      status: 'completed'
    });
  }
}

transactions.push({
  id: 'transfer-seed',
  name: 'Chuyển vào quỹ dự phòng',
  amount: 3000000,
  type: 'transfer',
  accountId: 'bank',
  toAccountId: 'saving',
  date: day(12),
  method: 'Chuyển khoản',
  note: 'Chuyển nội bộ',
  status: 'completed'
});

const defaultQuickTemplates: QuickTemplate[] = [
  { id: 'qt-1', label: 'Cafe 30k', name: 'Cà phê sáng', amount: 30000, type: 'expense', categoryId: 'food', accountId: 'wallet' },
  { id: 'qt-2', label: 'Gửi xe 5k', name: 'Vé gửi xe', amount: 5000, type: 'expense', categoryId: 'transport', accountId: 'cash' },
  { id: 'qt-3', label: 'Ăn sáng 40k', name: 'Ăn sáng bánh mì/phở', amount: 40000, type: 'expense', categoryId: 'food', accountId: 'wallet' },
  { id: 'qt-4', label: 'Đổ xăng 50k', name: 'Đổ xăng xe máy', amount: 50000, type: 'expense', categoryId: 'transport', accountId: 'bank' },
  { id: 'qt-5', label: 'Bán hàng 5tr (Trích 60%)', name: 'Doanh thu bán hàng', amount: 5000000, type: 'income', categoryId: 'freelance', accountId: 'bank', isBusinessBundle: true, costRatio: 0.6 }
];

const initialPayrolls: PayrollRecord[] = [
  calculatePayroll({
    id: 'pay-2026-11',
    userId: 'demo',
    month: '2026-11',
    contractSalary: 32000000,
    isProbation: false,
    standardWorkDays: 22,
    actualWorkDays: 22,
    paidLeaveDays: 0,
    unpaidLeaveDays: 0,
    overtimeWeekdayHours: 6,
    overtimeWeekendHours: 0,
    overtimeHolidayHours: 0,
    taxableAllowances: 1500000,
    nonTaxableAllowances: 730000, // Lunch allowance within standard cap
    performanceBonus: 3500000,
    salesCommission: 0,
    dependentCount: 1,
    status: 'draft',
    targetAccountId: 'bank'
  }),
  calculatePayroll({
    id: 'pay-2026-10',
    userId: 'demo',
    month: '2026-10',
    contractSalary: 32000000,
    isProbation: false,
    standardWorkDays: 23,
    actualWorkDays: 23,
    paidLeaveDays: 0,
    unpaidLeaveDays: 0,
    overtimeWeekdayHours: 4,
    overtimeWeekendHours: 0,
    overtimeHolidayHours: 0,
    taxableAllowances: 1500000,
    nonTaxableAllowances: 730000,
    performanceBonus: 2000000,
    salesCommission: 0,
    dependentCount: 1,
    status: 'paid',
    targetAccountId: 'bank',
    actualPaidDate: '2026-10-31'
  }),
  calculatePayroll({
    id: 'pay-2026-09',
    userId: 'demo',
    month: '2026-09',
    contractSalary: 32000000,
    isProbation: true,
    probationRate: 0.85,
    standardWorkDays: 22,
    actualWorkDays: 22,
    paidLeaveDays: 0,
    unpaidLeaveDays: 0,
    overtimeWeekdayHours: 0,
    overtimeWeekendHours: 0,
    overtimeHolidayHours: 0,
    taxableAllowances: 1000000,
    nonTaxableAllowances: 730000,
    performanceBonus: 0,
    salesCommission: 0,
    dependentCount: 1,
    status: 'paid',
    targetAccountId: 'bank',
    actualPaidDate: '2026-09-30'
  })
];

export const seed: FinanceData = {
  user: {
    id: 'demo',
    name: 'Huyền',
    email: 'demo@example.invalid',
    currency: 'VND',
    financialMonthStart: 1,
    plan: 'free',
    streakCount: 5,
    lastCheckInDate: day(0),
    defaultAccountId: 'wallet',
    nlpUsageToday: { date: day(0), count: 1 }
  },
  accounts: [
    { id: 'bank', name: 'Tài khoản Huyền', type: 'bank', openingBalance: 42000000, color: '#10b981', createdAt: day(180), active: true },
    { id: 'wallet', name: 'Ví điện tử', type: 'ewallet', openingBalance: 5200000, color: '#0284c7', createdAt: day(140), active: true },
    { id: 'saving', name: 'Quỹ tiết kiệm', type: 'savings', openingBalance: 18000000, color: '#f59e0b', createdAt: day(150), active: true },
    { id: 'cash', name: 'Tiền mặt', type: 'cash', openingBalance: 3200000, color: '#3b82f6', createdAt: day(90), active: true },
    { id: 'credit', name: 'Thẻ VCB Visa Platinum', type: 'credit_card', openingBalance: 0, color: '#ef4444', createdAt: day(90), active: true, creditLimit: 50000000, statementDay: 20, dueDay: 5, interestRate: 28 }
  ],
  categories: [
    ...['Ăn uống', 'Di chuyển', 'Nhà ở', 'Mua sắm', 'Giải trí', 'Sức khỏe', 'Học tập', 'Hóa đơn', 'Du lịch', 'Khác'].map((name, i) => {
      const id = ['food', 'transport', 'housing', 'shopping', 'entertainment', 'health', 'education', 'bills', 'travel', 'other'][i];
      const isEssential = ['food', 'transport', 'housing', 'health', 'bills'].includes(id);
      return {
        id,
        name,
        type: 'expense' as const,
        icon: ['Utensils', 'Car', 'House', 'ShoppingBag', 'Clapperboard', 'HeartPulse', 'BookOpen', 'Receipt', 'Plane', 'Shapes'][i],
        color: ['#10b981', '#3b82f6', '#0284c7', '#ec4899', '#f59e0b', '#ef4444', '#0d9488', '#14b8a6', '#06b6d4', '#64748b'][i],
        hidden: false,
        isEssential
      };
    }),
    {
      id: 'reconcile-expense',
      name: 'Điều chỉnh số dư / Quên ghi',
      type: 'expense' as const,
      icon: 'Shapes',
      color: '#64748b',
      hidden: false,
      isEssential: false
    },
    ...['Lương', 'Thưởng', 'Làm thêm', 'Đầu tư', 'Kinh doanh', 'Thu nhập khác'].map((name, i) => {
      const id = ['salary', 'bonus', 'freelance', 'invest', 'business', 'income-other'][i];
      const incomeKind: 'active' | 'business' | 'passive' =
        id === 'salary' || id === 'bonus' ? 'active' : id === 'invest' ? 'passive' : 'business';
      return {
        id,
        name,
        type: 'income' as const,
        icon: 'CircleDollarSign',
        color: '#10b981',
        hidden: false,
        incomeKind
      };
    }),
    {
      id: 'passive-rent',
      name: 'Cho thuê nhà',
      type: 'income' as const,
      icon: 'House',
      color: '#10b981',
      hidden: false,
      incomeKind: 'passive'
    },
    {
      id: 'reconcile-income',
      name: 'Điều chỉnh số dư / Quên ghi',
      type: 'income' as const,
      icon: 'CircleDollarSign',
      color: '#10b981',
      hidden: false,
      incomeKind: 'active'
    }
  ],
  transactions,
  budgets: [
    { id: 'b-food', name: 'Ăn uống', categoryId: 'food', limit: 3000000, month },
    { id: 'b-travel', name: 'Di chuyển', categoryId: 'transport', limit: 1200000, month },
    { id: 'b-shopping', name: 'Mua sắm', categoryId: 'shopping', limit: 2500000, month },
    { id: 'b-all', name: 'Tổng chi tiêu', limit: 17000000, month }
  ],
  goals: [
    { id: 'g1', name: 'Mua laptop', target: 25000000, startDate: day(80), dueDate: day(-180), accountId: 'saving', icon: 'Laptop', contributions: [{ id: 'c1', amount: 8500000, date: day(45), accountId: 'saving' }] },
    { id: 'g2', name: 'Quỹ dự phòng', target: 30000000, startDate: day(120), dueDate: day(-365), accountId: 'saving', icon: 'ShieldCheck', contributions: [{ id: 'c2', amount: 16000000, date: day(30), accountId: 'saving' }] },
    { id: 'g3', name: 'Du lịch Nhật Bản', target: 10000000, startDate: day(35), dueDate: day(-210), accountId: 'saving', icon: 'Plane', contributions: [{ id: 'c3', amount: 2800000, date: day(20), accountId: 'saving' }] }
  ],
  debts: [
    { id: 'd1', name: 'FE Credit · Trả góp xe máy', kind: 'owed', principal: 35000000, startDate: day(180), dueDate: day(-120), interestRate: 1.8, payments: [{ id: 'p1', amount: 10000000, date: day(40), note: 'Đợt 1' }] },
    { id: 'd2', name: 'Home Credit · Trả góp điện thoại', kind: 'owed', principal: 15000000, startDate: day(90), dueDate: day(-75), interestRate: 0, payments: [{ id: 'p3', amount: 5000000, date: day(15), note: 'Đợt 2' }] },
    { id: 'd3', name: 'Vay thấu chi Vietcombank', kind: 'owed', principal: 40000000, startDate: day(120), dueDate: day(-90), interestRate: 8.5, payments: [{ id: 'p4', amount: 15000000, date: day(30), note: 'Trả gốc đợt 1' }] },
    { id: 'd4', name: 'Nợ thẻ tín dụng Techcombank', kind: 'owed', principal: 18000000, startDate: day(45), dueDate: day(-15), interestRate: 0, payments: [{ id: 'p5', amount: 6000000, date: day(10), note: 'Thanh toán sao kê' }] },
    { id: 'd5', name: 'Bạn Nam mượn công việc', kind: 'lent', principal: 5000000, startDate: day(60), dueDate: day(-20), payments: [{ id: 'p2', amount: 1500000, date: day(10), note: 'Trả một phần' }] }
  ],
  sharedFunds: [
    { id: 'fund-demo-home', name: 'Sinh hoạt gia đình', purpose: 'household', currency: 'VND', memberNames: ['Người dùng mẫu', 'Minh Anh'], createdAt: day(75), active: true, contributions: [
      { id: 'fc-demo-1', memberName: 'Người dùng mẫu', amount: 3000000, dueDate: day(5), frequency: 'monthly', accountId: 'bank', paidAt: day(5) },
      { id: 'fc-demo-2', memberName: 'Minh Anh', amount: 3000000, dueDate: day(-25), frequency: 'monthly', accountId: 'bank' }
    ], expenses: [{ id: 'fe-demo-1', name: 'Mua đồ siêu thị', amount: 850000, date: day(3), paidBy: 'Người dùng mẫu', accountId: 'bank' }] }
  ],
  billSplits: [
    { id: 'bill-demo-office', name: 'Đặt nước văn phòng', merchant: 'Trà & nước', total: 180000, date: day(2), paidBy: 'Người dùng mẫu', accountId: 'wallet', shares: [
      { id: 'bs-demo-self', person: 'Người dùng mẫu', amount: 60000, paidAmount: 60000, status: 'paid' },
      { id: 'bs-demo-an', person: 'An', amount: 60000, paidAmount: 0, status: 'owed' },
      { id: 'bs-demo-binh', person: 'Bình', amount: 60000, paidAmount: 30000, status: 'partial' }
    ] }
  ],
  recurring: [
    { id: 'r1', name: 'Lương tháng', amount: 28500000, type: 'income', categoryId: 'salary', accountId: 'bank', frequency: 'monthly', nextDate: day(-5), active: true, autoExecute: true },
    { id: 'r2', name: 'Tiền thuê nhà', amount: 6500000, type: 'expense', categoryId: 'housing', accountId: 'bank', frequency: 'monthly', nextDate: day(-9), active: true, autoExecute: false },
    { id: 'r3', name: 'Gói nghe nhạc', amount: 59000, type: 'expense', categoryId: 'entertainment', accountId: 'wallet', frequency: 'monthly', nextDate: day(-14), active: true, autoExecute: false },
    { id: 'r4', name: 'Hóa đơn điện', amount: 980000, type: 'expense', categoryId: 'bills', accountId: 'bank', frequency: 'monthly', nextDate: day(-3), active: true, autoExecute: false },
    { id: 'r5', name: 'Hóa đơn nước', amount: 245000, type: 'expense', categoryId: 'bills', accountId: 'bank', frequency: 'monthly', nextDate: day(-8), active: true, autoExecute: false },
    { id: 'r6', name: 'Internet cáp quang', amount: 220000, type: 'expense', categoryId: 'bills', accountId: 'bank', frequency: 'monthly', nextDate: day(-12), active: true, autoExecute: false },
    { id: 'r7', name: 'Cước điện thoại', amount: 150000, type: 'expense', categoryId: 'bills', accountId: 'wallet', frequency: 'monthly', nextDate: day(-17), active: true, autoExecute: false },
    { id: 'r8', name: 'Thanh toán thẻ tín dụng VCB', amount: 3200000, type: 'expense', categoryId: 'bills', accountId: 'bank', frequency: 'monthly', nextDate: day(-21), active: true, autoExecute: false }
  ],
  notifications: [
    { id: 'n1', title: 'Kiểm tra ngân sách tháng này', read: false, date: day(0) },
    { id: 'n2', title: 'Tiền thuê nhà sắp đến hạn', read: false, date: day(1) }
  ],
  quickTemplates: defaultQuickTemplates,
  investments: [
    {
      id: 'inv-2',
      symbol: 'FPT',
      name: 'Công ty Cổ phần FPT',
      assetClass: 'stock',
      quantity: 50,
      totalCostBasis: 6500000,
      currentUnitPrice: 125000,
      targetTakeProfit: 155000,
      targetStopLoss: 125000,
      riskRewardRatio: 2.2,
      freshness: 'realtime',
      updatedAt: day(1)
    },
    {
      id: 'inv-3',
      symbol: 'SJC',
      name: 'Vàng miếng SJC 9999',
      assetClass: 'gold',
      quantity: 0.05,
      totalCostBasis: 4000000,
      currentUnitPrice: 89000000,
      freshness: 'eod',
      updatedAt: day(1)
    },
    {
      id: 'inv-4',
      symbol: 'VCB',
      name: 'Cổ phiếu Vietcombank',
      assetClass: 'stock',
      quantity: 100,
      totalCostBasis: 7500000,
      currentUnitPrice: 97500,
      targetTakeProfit: 105000,
      targetStopLoss: 88000,
      riskRewardRatio: 1.8,
      freshness: 'realtime',
      updatedAt: day(2)
    },
    {
      id: 'inv-5',
      symbol: 'DCDS',
      name: 'Quỹ Năng động Dragon Capital (DCDS)',
      assetClass: 'fund',
      quantity: 100,
      totalCostBasis: 9000000,
      currentUnitPrice: 100000,
      freshness: 'nav_published',
      updatedAt: day(3)
    },
    {
      id: 'inv-6',
      symbol: 'BIDV-SAVING',
      name: 'Sổ tiết kiệm BIDV 12 tháng',
      assetClass: 'savings',
      quantity: 1,
      totalCostBasis: 8000000,
      currentUnitPrice: 8000000,
      annualYieldRate: 5.2,
      freshness: 'manual',
      updatedAt: day(60)
    }
  ],
  investmentTransactions: [
    { id: 'tx-demo-fpt', assetId: 'inv-2', symbol: 'FPT', type: 'BUY', date: '2026-10-12', quantity: 50, unitPrice: 130000, totalAmount: 6500000, fee: 0, tax: 0, note: 'Mua cổ phiếu FPT' },
    { id: 'tx-demo-sjc', assetId: 'inv-3', symbol: 'SJC', type: 'BUY', date: '2026-09-08', quantity: 0.05, unitPrice: 80000000, totalAmount: 4000000, fee: 0, tax: 0, note: 'Mua vàng tích lũy' },
    { id: 'tx-demo-vcb', assetId: 'inv-4', symbol: 'VCB', type: 'BUY', date: '2026-10-18', quantity: 100, unitPrice: 75000, totalAmount: 7500000, fee: 0, tax: 0, note: 'Mua cổ phiếu VCB' },
    { id: 'tx-demo-dcds', assetId: 'inv-5', symbol: 'DCDS', type: 'BUY', date: '2026-11-02', quantity: 100, unitPrice: 90000, totalAmount: 9000000, fee: 0, tax: 0, note: 'Mua chứng chỉ quỹ DCDS' },
    { id: 'tx-demo-saving', assetId: 'inv-6', symbol: 'BIDV-SAVING', type: 'BUY', date: '2026-08-01', quantity: 1, unitPrice: 8000000, totalAmount: 8000000, fee: 0, tax: 0, note: 'Mở sổ tiết kiệm BIDV' }
  ],
  investmentSnapshots: (() => {
    const demoAssets = [
      { id: 'inv-2', symbol: 'FPT', name: 'Công ty Cổ phần FPT', assetClass: 'stock' as const, quantity: 50, totalCostBasis: 6500000, currentUnitPrice: 125000, updatedAt: day(0) },
      { id: 'inv-3', symbol: 'SJC', name: 'Vàng miếng SJC 9999', assetClass: 'gold' as const, quantity: 0.05, totalCostBasis: 4000000, currentUnitPrice: 89000000, updatedAt: day(0) },
      { id: 'inv-4', symbol: 'VCB', name: 'Cổ phiếu Vietcombank', assetClass: 'stock' as const, quantity: 100, totalCostBasis: 7500000, currentUnitPrice: 97500, updatedAt: day(0) },
      { id: 'inv-5', symbol: 'DCDS', name: 'Quỹ Năng động Dragon Capital', assetClass: 'fund' as const, quantity: 100, totalCostBasis: 9000000, currentUnitPrice: 100000, updatedAt: day(0) },
      { id: 'inv-6', symbol: 'BIDV-SAVING', name: 'Sổ tiết kiệm BIDV 12 tháng', assetClass: 'savings' as const, quantity: 1, totalCostBasis: 8000000, currentUnitPrice: 8000000, updatedAt: day(0) }
    ];
    // Synthetic monthly checkpoints for the resettable demo fixture only.
    // They exercise 3m/6m/1y/5y/10y chart ranges without implying real market history.
    return Array.from({ length: 120 }, (_, index) => {
      const progress = index / 119;
      const trend = 0.62 + progress * 0.38;
      const cycle = index === 119 ? 1 : 1 + Math.sin(index * 0.63) * 0.035 + Math.sin(index * 0.17) * 0.018;
      const factor = trend * cycle;
      const historical = demoAssets.map(asset => ({ ...asset, currentUnitPrice: Math.round(asset.currentUnitPrice * factor) }));
      return recordInvestmentSnapshot(historical, [], new Date(today.getFullYear(), today.getMonth() - (119 - index), 15, 12).toISOString())[0];
    });
  })(),
  payrolls: initialPayrolls,
  incomeContracts: [
    {
      id: 'ic-freelance-1',
      title: 'Thiết kế & Lập trình Landing Page Tích Sản',
      clientName: 'Công ty Cổ phần Alpha Tech',
      sourceType: 'freelance',
      totalContractValue: 10000000,
      startDate: day(20),
      expectedEndDate: day(-10),
      status: 'in_progress',
      notes: 'Hợp đồng phát triển giao diện web ứng dụng quản lý tài chính cá nhân',
      createdAt: day(20),
      updatedAt: day(2),
      milestones: [
        {
          id: 'ms-1',
          name: 'Đợt 1 - Tạm ứng ký hợp đồng (30%)',
          amount: 3000000,
          expectedDate: day(20),
          receivedDate: day(18),
          status: 'received',
          transactionId: 'tx-seed-income-1',
          accountId: 'bank'
        },
        {
          id: 'ms-2',
          name: 'Đợt 2 - Bàn giao bản Beta & UI (50%)',
          amount: 5000000,
          expectedDate: day(5),
          status: 'pending'
        },
        {
          id: 'ms-3',
          name: 'Đợt 3 - Nghiệm thu & Bàn giao mã nguồn (20%)',
          amount: 2000000,
          expectedDate: day(-10),
          status: 'pending'
        }
      ]
    },
    {
      id: 'ic-consulting-2',
      title: 'Tư vấn Kiến trúc Hệ thống & Tối ưu Cloud',
      clientName: 'Fintech Solutions VN',
      sourceType: 'business',
      totalContractValue: 15000000,
      startDate: day(15),
      expectedEndDate: day(-20),
      status: 'in_progress',
      notes: 'Hợp đồng tư vấn hạ tầng đám mây và tối ưu hóa ngân sách AWS',
      createdAt: day(15),
      updatedAt: day(1),
      milestones: [
        {
          id: 'ms-c1',
          name: 'Đợt 1 - Cọc tư vấn giai đoạn 1 (50%)',
          amount: 7500000,
          expectedDate: day(14),
          receivedDate: day(14),
          status: 'received',
          transactionId: 'tx-seed-income-2',
          accountId: 'bank'
        },
        {
          id: 'ms-c2',
          name: 'Đợt 2 - Bàn giao báo cáo kiến trúc (50%)',
          amount: 7500000,
          expectedDate: day(-15),
          status: 'pending'
        }
      ]
    }
  ]
};
