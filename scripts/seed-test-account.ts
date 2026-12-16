import fs from 'fs';
import path from 'path';
import { hashPassword } from '../src/server/auth/security';
import { seed } from '../src/mocks/data';
import type { FinanceData, Transaction, Account, Budget, SavingsGoal, Debt, InvestmentAsset, InvestmentTransaction, PayrollRecord, IncomeContract } from '../src/types';

const DB_PATH = path.resolve(process.env.FINORA_TEST_DB_PATH || '.data/finora_db.json');

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

// Generate 7-month transactions (May 2026 to November 2026)
function generate7MonthsTransactions(accounts: Account[]): Transaction[] {
  const transactions: Transaction[] = [];
  let txIndex = 1;

  const months = [
    { year: 2026, month: 5, days: 31, bonus: 5000000, bonusNote: 'Thưởng dịp lễ 30/4 - 1/5' },
    { year: 2026, month: 6, days: 30, bonus: 8000000, bonusNote: 'Thu nhập làm thêm dự án Website' },
    { year: 2026, month: 7, days: 31, bonus: 3500000, bonusNote: 'Cổ tức cổ phiếu VNM chuyển vào tài khoản' },
    { year: 2026, month: 8, days: 31, bonus: 6000000, bonusNote: 'Thanh toán hợp đồng tư vấn thiết kế' },
    { year: 2026, month: 9, days: 30, bonus: 12000000, bonusNote: 'Thưởng hoàn thành xuất sắc KPI Quý 3' },
    { year: 2026, month: 10, days: 31, bonus: 7500000, bonusNote: 'Thu nhập freelance viết bài & dịch thuật' },
    { year: 2026, month: 11, days: 28, bonus: 4500000, bonusNote: 'Tạm ứng hợp đồng tư vấn tài chính cá nhân' }
  ];

  for (const m of months) {
    const { year, month, days, bonus, bonusNote } = m;
    const monthStr = `${year}-${pad(month)}`;

    // 1. Monthly Fixed Salary (Day 5)
    transactions.push({
      id: `tx-salary-${monthStr}`,
      name: `Lương tháng ${pad(month)}/2026`,
      amount: 35000000,
      type: 'income',
      categoryId: 'salary',
      accountId: 'bank',
      date: formatDate(year, month, 5),
      method: 'Chuyển khoản',
      note: 'Công ty Cổ phần Công nghệ Tích Sản chuyển khoản lương',
      status: 'completed'
    });

    // 2. Extra bonus / freelance (Day 20)
    if (bonus > 0) {
      transactions.push({
        id: `tx-bonus-${monthStr}`,
        name: bonusNote,
        amount: bonus,
        type: 'income',
        categoryId: month === 7 ? 'investment' : 'freelance',
        accountId: 'bank',
        date: formatDate(year, month, 20),
        method: 'Chuyển khoản',
        note: bonusNote,
        status: 'completed'
      });
    }

    // 3. Rent expense (Day 1)
    transactions.push({
      id: `tx-rent-${monthStr}`,
      name: `Tiền thuê căn hộ tháng ${pad(month)}/2026`,
      amount: 7500000,
      type: 'expense',
      categoryId: 'housing',
      accountId: 'bank',
      date: formatDate(year, month, 1),
      method: 'Chuyển khoản',
      note: 'Thanh toán tiền nhà cho chủ nhà qua Techcombank',
      status: 'completed'
    });

    // 4. Utilities / Bills (Day 12 & Day 16)
    transactions.push({
      id: `tx-elec-${monthStr}`,
      name: `Hóa đơn điện sinh hoạt tháng ${pad(month)}`,
      amount: 1150000 + (month % 3) * 85000,
      type: 'expense',
      categoryId: 'bills',
      accountId: 'wallet',
      date: formatDate(year, month, 12),
      method: 'Ví điện tử',
      note: 'Thanh toán EVN qua MoMo',
      status: 'completed'
    });

    transactions.push({
      id: `tx-net-${monthStr}`,
      name: `Cước Internet FPT cáp quang tháng ${pad(month)}`,
      amount: 330000,
      type: 'expense',
      categoryId: 'bills',
      accountId: 'wallet',
      date: formatDate(year, month, 16),
      method: 'Ví điện tử',
      note: 'Gói cáp quang tốc độ cao 300Mbps',
      status: 'completed'
    });

    // 5. Monthly Savings Transfer to Sổ Tiết Kiệm (Day 6)
    transactions.push({
      id: `tx-transfer-saving-${monthStr}`,
      name: `Trích lập quỹ tiết kiệm tích lũy tháng ${pad(month)}`,
      amount: 8000000,
      type: 'transfer',
      accountId: 'bank',
      toAccountId: 'saving',
      date: formatDate(year, month, 6),
      method: 'Chuyển khoản',
      note: 'Tự động gửi vào sổ tiết kiệm lãi suất 5.8%/năm',
      status: 'completed'
    });

    // 6. Transfer pocket money to Cash Wallet (Day 6)
    transactions.push({
      id: `tx-transfer-wallet-${monthStr}`,
      name: `Rút tiền mặt tiêu dùng chi tiêu hàng ngày`,
      amount: 4000000,
      type: 'transfer',
      accountId: 'bank',
      toAccountId: 'cash',
      date: formatDate(year, month, 6),
      method: 'ATM',
      note: 'Rút ATM VCB để ví tiêu vặt',
      status: 'completed'
    });

    // 7. Frequent Expenses throughout the month
    const expensesList = [
      { name: 'Ăn trưa cơm văn phòng', cat: 'food', amt: 55000, acc: 'cash', method: 'Tiền mặt' },
      { name: 'Cà phê Highland Coffee', cat: 'food', amt: 65000, acc: 'wallet', method: 'Ví MoMo' },
      { name: 'Đi chợ & Siêu thị WinMart', cat: 'food', amt: 480000, acc: 'bank', method: 'Chuyển khoản' },
      { name: 'Đổ xăng xe máy Petrolimex', cat: 'transport', amt: 90000, acc: 'cash', method: 'Tiền mặt' },
      { name: 'Grabcar đi gặp khách hàng', cat: 'transport', amt: 125000, acc: 'wallet', method: 'Ví MoMo' },
      { name: 'Xem phim CGV cuối tuần', cat: 'entertainment', amt: 220000, acc: 'wallet', method: 'Ví MoMo' },
      { name: 'Mua sách tài chính & công nghệ Fahasa', cat: 'education', amt: 350000, acc: 'bank', method: 'Thẻ Visa' },
      { name: 'Thuốc men & Khám sức khỏe nhẹ', cat: 'health', amt: 280000, acc: 'bank', method: 'Chuyển khoản' },
      { name: 'Mua sắm quần áo Uniqlo', cat: 'shopping', amt: 850000, acc: 'card', method: 'Thẻ tín dụng' },
      { name: 'Gói đăng ký Spotify & YouTube Premium', cat: 'bills', amt: 149000, acc: 'card', method: 'Thẻ tín dụng' },
      { name: 'Liên hoan cùng đồng nghiệp cuối tuần', cat: 'food', amt: 380000, acc: 'bank', method: 'Chuyển khoản' },
      { name: 'Ăn tối bún chả Hà Nội', cat: 'food', amt: 95000, acc: 'cash', method: 'Tiền mặt' },
      { name: 'Siêu thị Co.opmart mua đồ gia dụng', cat: 'shopping', amt: 620000, acc: 'bank', method: 'Thẻ Visa' },
      { name: 'Uống trà sữa GongCha cùng bạn bè', cat: 'food', amt: 75000, acc: 'wallet', method: 'Ví MoMo' },
      { name: 'Bảo dưỡng xe định kỳ', cat: 'transport', amt: 250000, acc: 'cash', method: 'Tiền mặt' }
    ];

    for (let day = 2; day <= days; day += 2) {
      const exp = expensesList[(day + month) % expensesList.length];
      const variance = (day % 3) * 15000;
      transactions.push({
        id: `tx-exp-${monthStr}-${pad(day)}-${txIndex++}`,
        name: exp.name,
        amount: exp.amt + variance,
        type: 'expense',
        categoryId: exp.cat,
        accountId: exp.acc,
        date: formatDate(year, month, day),
        method: exp.method,
        note: `Ghi nhận chi tiêu ngày ${pad(day)}/${pad(month)}`,
        status: 'completed'
      });
    }
  }

  return transactions.sort((a, b) => (b.date > a.date ? 1 : -1));
}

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
      type: 'credit',
      openingBalance: 0,
      color: '#ea1c24',
      createdAt: '2026-05-01',
      active: true
    }
  ];

  const transactions = generate7MonthsTransactions(accounts);
  const payrolls = generate7MonthsPayrolls();

  const budgets: Budget[] = [
    { id: 'b-food', name: 'Ăn uống & Cà phê', categoryId: 'food', limit: 6500000, month: '2026-11' },
    { id: 'b-travel', name: 'Xăng xe & Đi lại', categoryId: 'transport', limit: 1800000, month: '2026-11' },
    { id: 'b-shopping', name: 'Mua sắm cá nhân', categoryId: 'shopping', limit: 3000000, month: '2026-11' },
    { id: 'b-ent', name: 'Giải trí & Phim ảnh', categoryId: 'entertainment', limit: 1800000, month: '2026-11' },
    { id: 'b-bills', name: 'Điện, Nước & Mạng Internet', categoryId: 'bills', limit: 2500000, month: '2026-11' },
    { id: 'b-all', name: 'Tổng trần chi tiêu sinh hoạt', limit: 22000000, month: '2026-11' }
  ];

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
      freshness: 'manual',
      updatedAt: '2026-11-28'
    },
    { id: 'inv-6', symbol: 'E1VFVN30', name: 'ETF mô phỏng VN30', assetClass: 'fund', quantity: 2400, totalCostBasis: 52000000, currentUnitPrice: 23600, freshness: 'nav_published', updatedAt: '2026-11-28' },
    { id: 'inv-7', symbol: 'VNM', name: 'Công ty Cổ phần Sữa Việt Nam', assetClass: 'stock', quantity: 700, totalCostBasis: 46200000, currentUnitPrice: 67500, targetTakeProfit: 76000, targetStopLoss: 61000, riskRewardRatio: 1.4, freshness: 'eod', updatedAt: '2026-11-28' },
    { id: 'inv-8', symbol: 'BOND-DEMO-01', name: 'Trái phiếu doanh nghiệp demo (mô phỏng)', assetClass: 'bond', quantity: 1, totalCostBasis: 50000000, currentUnitPrice: 51500000, annualYieldRate: 7.2, freshness: 'manual', updatedAt: '2026-11-28' }
  ];

  const investmentTransactions: InvestmentTransaction[] = [
    {
      id: 'itx-1',
      assetId: 'inv-1',
      symbol: 'FPT',
      type: 'buy',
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
      type: 'buy',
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
      type: 'buy',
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
      { id: 'itx-4', assetId: 'inv-4', symbol: 'DCDS', type: 'buy', quantity: 1200, unitPrice: 26000, totalAmount: 31200000, fee: 0, tax: 0, date: '2026-08-08', note: 'Mua chứng chỉ quỹ cổ phiếu định kỳ' },
      { id: 'itx-5', assetId: 'inv-6', symbol: 'E1VFVN30', type: 'buy', quantity: 2400, unitPrice: 21667, totalAmount: 52000000, fee: 52000, tax: 0, date: '2026-09-12', note: 'ETF mô phỏng chỉ số, dữ liệu demo' },
      { id: 'itx-6', assetId: 'inv-7', symbol: 'VNM', type: 'buy', quantity: 700, unitPrice: 66000, totalAmount: 46200000, fee: 69300, tax: 0, date: '2026-10-03', note: 'Cổ phiếu cổ tức, dữ liệu demo' }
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

async function run() {
  if (process.env.NODE_ENV === 'production') {
    console.error('Test seeding is disabled in production.');
    process.exit(1);
  }
  if (process.env.FINORA_ALLOW_TEST_SEED !== 'true') {
    console.error('Set FINORA_ALLOW_TEST_SEED=true to confirm this local test-data operation.');
    process.exit(1);
  }
  const testEmail = process.env.FINORA_TEST_EMAIL?.trim().toLowerCase() || 'test@example.invalid';
  const testPassword = process.env.FINORA_TEST_PASSWORD || '';
  if (testPassword.length < 12) {
    console.error('Set FINORA_TEST_PASSWORD to a test-only password of at least 12 characters.');
    process.exit(1);
  }
  if (!fs.existsSync(DB_PATH)) {
    console.error('Database file not found at:', DB_PATH);
    process.exit(1);
  }

  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
  if (db?._encryption === 'aes-256-gcm') {
    console.error('Refusing to edit an encrypted database with this plaintext-only test seeder.');
    process.exit(1);
  }
  if (!db?.users || !db?.financeData) {
    console.error('Database shape is invalid; refusing to seed.');
    process.exit(1);
  }
  const nowIso = new Date().toISOString();
  const farFutureIso = new Date('2035-12-31T23:59:59.999Z').toISOString();

  // Create one isolated synthetic test account; never modify a real user.
  const testUserId = 'usr_test_finora_full_7m';
  const testUser = {
    id: testUserId,
    name: 'Người Dùng Thử Nghiệm (Test Finora)',
    email: testEmail,
    role: 'user',
    currency: 'VND',
    financialMonthStart: 1,
    plan: 'gold',
    subscription_status: 'active',
    subscriptionExpiresAt: farFutureIso,
    trial_started_at: '2026-05-01T00:00:00.000Z',
    trial_ends_at: farFutureIso,
    current_plan_id: 'plan-gold-year',
    streakCount: 28,
    lastCheckInDate: '2026-11-28',
    defaultAccountId: 'bank',
    isSuspended: false,
    createdAt: '2026-05-01',
    lastActive: '2026-11-28',
    nlpUsageToday: { date: '2026-11-28', count: 0 },
    emailVerified: true,
    passwordHash: hashPassword(testPassword),
    type_method_login: 'password'
  };

  db.users[testUserId] = testUser;
  db.financeData[testUserId] = buildCompleteFinanceData(testUser);
  console.log(`Created synthetic test account ${testUser.email} with ${db.financeData[testUserId].transactions.length} transactions across 7 months.`);

  const extraEmails = (process.env.FINORA_EXTRA_TEST_EMAILS || '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
  for (const [index, email] of extraEmails.entries()) {
    if (email === testEmail) continue;
    const suffix = email.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || `extra-${index + 1}`;
    const id = `usr_test_finora_${suffix}`;
    const extraUser = { ...testUser, id, email, name: `Người dùng demo ${index + 2}`, defaultAccountId: 'bank', createdAt: '2026-05-01', lastActive: '2026-11-28' };
    db.users[id] = extraUser;
    db.financeData[id] = buildCompleteFinanceData(extraUser);
    console.log(`Created synthetic test account ${email} with ${db.financeData[id].transactions.length} transactions.`);
  }

  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
  console.log('🎉 Successfully saved database to disk!');
}

run().catch(err => {
  console.error('Error seeding test account:', err);
  process.exit(1);
});
