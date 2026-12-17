import type { Account, Budget, PayrollRecord, Transaction } from '../src/types';

const pad = (value: number) => String(value).padStart(2, '0');
const monthKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
const dayKey = (date: Date) => `${monthKey(date)}-${pad(date.getDate())}`;

export function rollingMonthKeys(now = new Date()): string[] {
  return Array.from({ length: 13 }, (_, index) => monthKey(new Date(now.getFullYear(), now.getMonth() - 12 + index, 1)));
}

export function buildAnnualTransactions(accounts: Account[], userId: string, now = new Date()): Transaction[] {
  const today = dayKey(now);
  const start = new Date(now.getFullYear(), now.getMonth() - 12, now.getDate());
  const startKey = dayKey(start);
  const bank = accounts.find(account => account.type === 'bank')?.id || accounts[0]?.id || '';
  const wallet = accounts.find(account => account.type === 'ewallet')?.id || bank;
  const savings = accounts.find(account => account.type === 'savings')?.id || bank;
  const cash = accounts.find(account => account.type === 'cash')?.id || wallet;
  const card = accounts.find(account => account.type === 'credit_card')?.id || bank;
  const expenseTypes = [
    { name: 'Ăn sáng và cà phê', categoryId: 'food', amount: 78000, accountId: wallet, method: 'Ví điện tử' },
    { name: 'Ăn trưa văn phòng', categoryId: 'food', amount: 95000, accountId: cash, method: 'Tiền mặt' },
    { name: 'Đi chợ cuối tuần', categoryId: 'food', amount: 425000, accountId: bank, method: 'Chuyển khoản' },
    { name: 'Đổ xăng xe', categoryId: 'transport', amount: 125000, accountId: cash, method: 'Tiền mặt' },
    { name: 'Gọi xe đi làm', categoryId: 'transport', amount: 89000, accountId: wallet, method: 'Ví điện tử' },
    { name: 'Mua đồ gia dụng', categoryId: 'shopping', amount: 315000, accountId: card, method: 'Thẻ ngân hàng' },
    { name: 'Xem phim cuối tuần', categoryId: 'entertainment', amount: 240000, accountId: wallet, method: 'Ví điện tử' },
    { name: 'Sách và khóa học', categoryId: 'education', amount: 390000, accountId: bank, method: 'Chuyển khoản' },
    { name: 'Thuốc và chăm sóc sức khỏe', categoryId: 'health', amount: 265000, accountId: bank, method: 'Thẻ ngân hàng' },
    { name: 'Điện nước sinh hoạt', categoryId: 'bills', amount: 1320000, accountId: wallet, method: 'Ví điện tử' },
    { name: 'Ăn tối cùng bạn bè', categoryId: 'food', amount: 465000, accountId: card, method: 'Thẻ ngân hàng' },
    { name: 'Gói dịch vụ số', categoryId: 'bills', amount: 199000, accountId: card, method: 'Thẻ ngân hàng' },
  ];
  const transactions: Transaction[] = [];
  let sequence = 0;
  for (const month of rollingMonthKeys(now)) {
    const [year, monthNumber] = month.split('-').map(Number);
    const lastDay = new Date(year, monthNumber, 0).getDate();
    const monthly = [
      { id: `${userId}-salary-${month}`, name: `Lương tháng ${pad(monthNumber)}/${year}`, amount: 28_000_000 + (year + monthNumber) % 5 * 1_000_000, type: 'income' as const, categoryId: 'salary', accountId: bank, date: `${month}-${pad(Math.min(5, lastDay))}`, method: 'Chuyển khoản', note: 'Lương tháng · dữ liệu mô phỏng', status: 'completed' as const },
      { id: `${userId}-rent-${month}`, name: `Tiền nhà tháng ${pad(monthNumber)}/${year}`, amount: 7_200_000 + monthNumber % 3 * 250_000, type: 'expense' as const, categoryId: 'housing', accountId: bank, date: `${month}-01`, method: 'Chuyển khoản', note: 'Khoản cố định hàng tháng · dữ liệu mô phỏng', status: 'completed' as const },
      { id: `${userId}-extra-income-${month}`, name: `Thu nhập thêm tháng ${pad(monthNumber)}`, amount: 1_200_000 + monthNumber % 4 * 450_000, type: 'income' as const, categoryId: monthNumber % 3 === 0 ? 'freelance' : 'bonus', accountId: bank, date: `${month}-${pad(Math.min(20, lastDay))}`, method: 'Chuyển khoản', note: 'Thu nhập ngoài lương · dữ liệu mô phỏng', status: 'completed' as const },
      { id: `${userId}-electricity-${month}`, name: `Hóa đơn điện tháng ${pad(monthNumber)}`, amount: 950_000 + monthNumber % 4 * 110_000, type: 'expense' as const, categoryId: 'bills', accountId: wallet, date: `${month}-${pad(Math.min(12, lastDay))}`, method: 'Ví điện tử', note: 'Khoản cố định hàng tháng · dữ liệu mô phỏng', status: 'completed' as const },
      { id: `${userId}-internet-${month}`, name: `Internet và điện thoại tháng ${pad(monthNumber)}`, amount: 420_000, type: 'expense' as const, categoryId: 'bills', accountId: wallet, date: `${month}-${pad(Math.min(16, lastDay))}`, method: 'Ví điện tử', note: 'Khoản cố định hàng tháng · dữ liệu mô phỏng', status: 'completed' as const },
      { id: `${userId}-saving-${month}`, name: `Góp tiết kiệm tháng ${pad(monthNumber)}`, amount: 3_500_000 + monthNumber % 3 * 500_000, type: 'transfer' as const, accountId: bank, toAccountId: savings, date: `${month}-${pad(Math.min(8, lastDay))}`, method: 'Chuyển khoản nội bộ', note: 'Điều chuyển giữa tài khoản của chính bạn · dữ liệu mô phỏng', status: 'completed' as const },
    ];
    for (const transaction of monthly) {
      if (transaction.date >= startKey && transaction.date <= today) transactions.push(transaction);
    }
    expenseTypes.forEach((expense, index) => {
      const date = `${month}-${pad(Math.min(lastDay, 2 + index * 2))}`;
      if (date < startKey || date > today) return;
      sequence += 1;
      transactions.push({
        id: `${userId}-expense-${month}-${pad(index + 1)}-${sequence}`,
        name: expense.name,
        amount: expense.amount + (monthNumber * 11_000 + index * 7_000) % 65_000,
        type: 'expense',
        categoryId: expense.categoryId,
        accountId: expense.accountId,
        date,
        method: expense.method,
        note: `Giao dịch mô phỏng ngày ${date}`,
        status: 'completed'
      });
    });
  }
  const usdRate = 25450;
  const foreignIncomeDate = dayKey(new Date(now.getFullYear(), now.getMonth() - 2, 18));
  transactions.push({
    id: `${userId}-usd-freelance-income`,
    name: 'Dự án thiết kế cho khách hàng Mỹ',
    amount: 850 * usdRate,
    originalAmount: 850,
    currencyCode: 'USD',
    exchangeRateToVnd: usdRate,
    type: 'income',
    categoryId: 'freelance',
    accountId: bank,
    date: foreignIncomeDate,
    method: 'Chuyển khoản quốc tế',
    note: 'Khách thanh toán USD; số tiền đã đổi sang VND trước khi ghi có vào tài khoản demo.',
    status: 'completed'
  });
  return transactions.sort((left, right) => right.date.localeCompare(left.date));
}

export function buildAnnualBudgets(): Budget[] {
  const categories = [
    { id: 'food', name: 'Ăn uống', limit: 6_500_000 },
    { id: 'transport', name: 'Di chuyển', limit: 1_800_000 },
    { id: 'shopping', name: 'Mua sắm', limit: 2_800_000 },
    { id: 'entertainment', name: 'Giải trí', limit: 1_600_000 },
    { id: 'bills', name: 'Hóa đơn', limit: 2_800_000 },
    { id: undefined, name: 'Tổng chi tiêu', limit: 22_000_000 },
  ];
  return rollingMonthKeys().flatMap(month => categories.map(item => ({
    id: `budget-${month}-${item.id || 'total'}`,
    name: item.name,
    categoryId: item.id,
    limit: item.limit,
    month
  })));
}

export function buildAnnualPayrolls(base: PayrollRecord, userId: string): PayrollRecord[] {
  const now = new Date();
  const startKey = dayKey(new Date(now.getFullYear(), now.getMonth() - 12, now.getDate()));
  return rollingMonthKeys().filter(month => `${month}-05` >= startKey && `${month}-05` <= dayKey(now)).map((month, index) => {
    const bonus = 1_200_000 + index % 4 * 400_000;
    const gross = base.contractSalary + bonus;
    const assessableIncome = Math.max(0, gross - base.nonTaxableAllowances - base.totalInsuranceEmployee - base.personalDeduction - base.dependentDeductionTotal);
    const tax = Math.round(assessableIncome * 0.08);
    return {
      ...base,
      id: `${userId}-payroll-${month}`,
      userId,
      month,
      performanceBonus: bonus,
      grossIncome: gross,
      taxableIncome: gross - base.nonTaxableAllowances,
      assessableIncome,
      pitWithheld: tax,
      netSalary: gross - base.totalInsuranceEmployee - tax,
      actualPaidDate: `${month}-05`,
      status: 'paid'
    };
  });
}
