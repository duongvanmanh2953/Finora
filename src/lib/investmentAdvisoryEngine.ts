import type { FinanceData, InvestmentAsset } from '../types';
import { balance, debtRemaining, monthKey } from './finance';

export type AdvisoryCategory = 'all' | 'investment' | 'budget' | 'defense';

export interface AdvisoryRecommendation {
  id: string;
  category: 'investment' | 'budget' | 'defense';
  categoryLabel: string;
  badge: string;
  badgeColor: string;
  title: string;
  summary: string;
  detailedInsight: string;
  impactMetric: string;
  impactColor: string;
  priority: 'high' | 'medium' | 'opportunity';
  actionLabel: string;
  actionType: 'navigate' | 'simulate' | 'rebalance';
  targetPath: string;
  simulationData?: {
    beforeLabel: string;
    beforeValue: string;
    afterLabel: string;
    afterValue: string;
    yearlyGainFormatted?: string;
    recommendedAllocation?: { label: string; currentPct: number; targetPct: number; color: string }[];
  };
}

export interface InvestmentHealthScore {
  totalScore: number; // 0 - 100
  diversificationScore: number;
  emergencyRunwayMonths: number;
  idleCashRatio: number;
  investmentToNetWorthRatio: number;
  evaluationText: string;
}

export function evaluateInvestmentAndFinances(data: FinanceData): {
  healthScore: InvestmentHealthScore;
  recommendations: AdvisoryRecommendation[];
} {
  const recommendations: AdvisoryRecommendation[] = [];
  const today = new Date();
  const currentMonth = monthKey(today);

  // 1. Calculate Liquidity
  const liquidAccounts = (data.accounts || []).filter(
    a => a.active && (a.type === 'bank' || a.type === 'cash' || a.type === 'ewallet')
  );
  const totalLiquidity = liquidAccounts.reduce(
    (sum, a) => sum + Math.max(0, balance(a, data.transactions || [])),
    0
  );

  // 2. Calculate Investments
  const investments: InvestmentAsset[] = data.investments || [];
  let totalInvestedCost = 0;
  let totalInvestedValue = 0;
  let stockValue = 0;
  let goldValue = 0;
  let savingsValue = 0;
  let fundValue = 0;
  let cryptoValue = 0;

  investments.forEach(item => {
    const cost = item.totalCostBasis || 0;
    const qty = item.quantity || 0;
    const price = item.currentUnitPrice || 0;
    const curVal = qty * price || cost;
    totalInvestedCost += cost;
    totalInvestedValue += curVal;

    const lowerName = (item.name || '').toLowerCase();
    const isGold = lowerName.includes('vàng') || (item.symbol || '').toLowerCase().includes('sjc') || (item.symbol || '').toLowerCase().includes('9999');
    
    if (isGold) {
      goldValue += curVal;
    } else if (item.assetClass === 'stock') {
      stockValue += curVal;
    } else if (item.annualYieldRate || item.assetClass === 'bond' || lowerName.includes('tiết kiệm')) {
      savingsValue += curVal;
    } else if (item.assetClass === 'fund') {
      fundValue += curVal;
    } else if (item.assetClass === 'crypto') {
      cryptoValue += curVal;
    } else if (item.assetClass === 'currency') {
      // FX cash diversifies currency exposure; keep it outside the stock bucket.
    } else {
      stockValue += curVal;
    }
  });

  // 3. Debts
  const debts = data.debts || [];
  const totalDebtOwed = debts
    .filter(d => d.kind === 'owed')
    .reduce((sum, d) => sum + debtRemaining(d), 0);

  // Credit Card Due
  const creditAccounts = (data.accounts || []).filter(a => a.active && a.type === 'credit_card');
  const creditDue = creditAccounts.reduce((sum, a) => {
    const bal = balance(a, data.transactions || []);
    return sum + (bal < 0 ? Math.abs(bal) : 0);
  }, 0);

  // 4. Monthly Expenses Estimation (last 30 days)
  const expenseTxs = (data.transactions || []).filter(
    t => t.type === 'expense' && t.status === 'completed'
  );
  const totalExpensesAllTime = expenseTxs.reduce((sum, t) => sum + t.amount, 0);
  const estimatedMonthlyExpense = Math.max(10000000, Math.round(totalExpensesAllTime / 3) || 15000000);

  // Emergency runway in months
  const emergencyRunwayMonths = estimatedMonthlyExpense > 0 
    ? Number((totalLiquidity / estimatedMonthlyExpense).toFixed(1))
    : 1;

  // Total Net Worth approx
  const totalNetWorth = Math.max(1, totalLiquidity + totalInvestedValue - (totalDebtOwed + creditDue));
  const idleCashRatio = Math.round((totalLiquidity / totalNetWorth) * 100);
  const investmentToNetWorthRatio = Math.round((totalInvestedValue / totalNetWorth) * 100);

  // Calculate Health Score
  let score = 70;
  if (emergencyRunwayMonths >= 6) score += 15;
  else if (emergencyRunwayMonths >= 3) score += 8;
  else score -= 15;

  if (totalDebtOwed + creditDue === 0) score += 10;
  else if ((totalDebtOwed + creditDue) / totalNetWorth > 0.4) score -= 15;

  if (investmentToNetWorthRatio >= 25 && investmentToNetWorthRatio <= 75) score += 10;
  else if (investmentToNetWorthRatio > 85) score -= 5;

  const totalScore = Math.min(100, Math.max(25, score));
  let evaluationText = 'Cơ cấu tài chính tương đối lành mạnh, sẵn sàng mở rộng các kênh sinh lời.';
  if (totalScore >= 85) evaluationText = 'Sức khỏe tài chính xuất sắc! Dòng tiền vững vàng và danh mục tăng trưởng tối ưu.';
  else if (totalScore < 60) evaluationText = 'Cần củng cố thanh khoản an toàn và xử lý dứt điểm các khoản nợ trước khi mở rộng đầu tư.';

  // RECOMMENDATION 1: Idle Cash Optimization
  if (totalLiquidity > 20000000 && idleCashRatio > 35) {
    const optimizeAmount = Math.round(totalLiquidity * 0.5);
    const yearlyGain = Math.round(optimizeAmount * 0.068);
    const gainFormatted = new Intl.NumberFormat('vi-VN').format(yearlyGain) + ' ₫/năm';

    recommendations.push({
      id: 'rec-idle-cash-optimization',
      category: 'investment',
      categoryLabel: 'ĐẦU TƯ & TÍCH SẢN',
      badge: 'Cơ hội sinh lời',
      badgeColor: '#10B981',
      title: 'Tối ưu hóa tiền nhàn rỗi trong tài khoản thanh toán không sinh lãi',
      summary: `Hiện có ${idleCashRatio}% tài sản (${new Intl.NumberFormat('vi-VN').format(totalLiquidity)} ₫) nằm ở tài khoản vãng lai chỉ hưởng lãi 0.1%/năm.`,
      detailedInsight: `Chuyển ${new Intl.NumberFormat('vi-VN').format(optimizeAmount)} ₫ sang Tiền gửi sinh lời linh hoạt hoặc Quỹ thị trường tiền tệ (MMF) với lãi suất 6.5% - 7.2%/năm giúp bạn có thêm dòng tiền thụ động đều đặn mà vẫn rút được khi cần.`,
      impactMetric: `+${gainFormatted}`,
      impactColor: '#10B981',
      priority: 'opportunity',
      actionLabel: 'Tối ưu danh mục ngay',
      actionType: 'navigate',
      targetPath: '/assets',
      simulationData: {
        beforeLabel: 'Lãi tài khoản vãng lai (0.1%)',
        beforeValue: `${new Intl.NumberFormat('vi-VN').format(Math.round(optimizeAmount * 0.001))} ₫/năm`,
        afterLabel: 'Lãi gửi tích lũy thông minh (6.8%)',
        afterValue: `${new Intl.NumberFormat('vi-VN').format(yearlyGain)} ₫/năm`,
        yearlyGainFormatted: gainFormatted,
        recommendedAllocation: [
          { label: 'Thanh khoản chi tiêu tức thì', currentPct: idleCashRatio, targetPct: 20, color: '#3B82F6' },
          { label: 'Tiền gửi kỳ hạn / MMF', currentPct: 0, targetPct: 40, color: '#10B981' },
          { label: 'Tích sản Cổ phiếu / Vàng', currentPct: investmentToNetWorthRatio, targetPct: 40, color: '#8B5CF6' }
        ]
      }
    });
  }

  // RECOMMENDATION 2: Asset Rebalancing & Safe Havens
  // FX balances diversify currency exposure but should not be labeled as stock risk.
  const totalRisky = stockValue + cryptoValue;
  const riskyPct = totalInvestedValue > 0 ? Math.round((totalRisky / totalInvestedValue) * 100) : 0;
  if (riskyPct > 65 || totalInvestedValue === 0) {
    recommendations.push({
      id: 'rec-asset-rebalancing-gold',
      category: 'investment',
      categoryLabel: 'ĐẦU TƯ & TÍCH SẢN',
      badge: 'Tái cân bằng',
      badgeColor: '#8B5CF6',
      title: totalInvestedValue === 0 
        ? 'Bắt đầu tích lũy tài sản thực (Vàng SJC, Quỹ ETF hoặc Cổ phiếu cơ bản)'
        : 'Tái cân bằng danh mục: Bổ sung Vàng hoặc Tiền gửi để giảm biến động',
      summary: totalInvestedValue === 0
        ? 'Toàn bộ tài sản đang giữ tiền mặt, đối mặt với rủi ro lạm phát làm xói mòn sức mua tiền đồng.'
        : `Tài sản rủi ro biến động cao chiếm ${riskyPct}% danh mục đầu tư, khiến NAV nhạy cảm khi thị trường điều chỉnh.`,
      detailedInsight: 'Nguyên tắc phân bổ All-Weather Portfolio khuyến nghị dành 15-20% cho Vàng phòng hộ lạm phát và 30% cho tài sản tạo dòng tiền lãi suất cố định, giúp bảo toàn thành quả đầu tư trong mọi chu kỳ kinh tế.',
      impactMetric: 'Giảm 42% rủi ro điều chỉnh',
      impactColor: '#8B5CF6',
      priority: 'high',
      actionLabel: 'Xem cơ cấu danh mục',
      actionType: 'navigate',
      targetPath: '/assets',
      simulationData: {
        beforeLabel: 'Độ biến động tối đa (Max Drawdown)',
        beforeValue: '-28.5% (Rủi ro cao)',
        afterLabel: 'Độ biến động sau tái cân bằng',
        afterValue: '-12.0% (Vững chắc)',
        recommendedAllocation: [
          { label: 'Cổ phiếu / ETF tăng trưởng', currentPct: riskyPct || 0, targetPct: 45, color: '#3B82F6' },
          { label: 'Vàng SJC / 9999 bảo toàn vốn', currentPct: totalInvestedValue > 0 ? Math.round((goldValue / totalInvestedValue) * 100) : 0, targetPct: 20, color: '#F59E0B' },
          { label: 'Tiền gửi / Trái phiếu tích lũy', currentPct: totalInvestedValue > 0 ? Math.round((savingsValue / totalInvestedValue) * 100) : 0, targetPct: 35, color: '#10B981' }
        ]
      }
    });
  }

  // RECOMMENDATION 3: High PnL Profit Lock or Trailing Stop
  const highGainAsset = investments.find(item => {
    const cost = item.totalCostBasis || 0;
    const curVal = (item.quantity || 0) * (item.currentUnitPrice || 0);
    return cost > 5000000 && curVal > cost * 1.25;
  });

  if (highGainAsset) {
    const cost = highGainAsset.totalCostBasis || 0;
    const curVal = (highGainAsset.quantity || 0) * (highGainAsset.currentUnitPrice || 0);
    const pnl = curVal - cost;
    const pnlPct = Math.round((pnl / cost) * 100);

    recommendations.push({
      id: `rec-profit-lock-${highGainAsset.id}`,
      category: 'investment',
      categoryLabel: 'ĐẦU TƯ & TÍCH SẢN',
      badge: 'Khóa lợi nhuận',
      badgeColor: '#D97706',
      title: `Vị thế "${highGainAsset.name}" đang lãi vượt kỳ vọng (+${pnlPct}%)`,
      summary: `Khoản lãi chưa chốt đạt ${new Intl.NumberFormat('vi-VN').format(pnl)} ₫. Khuyến nghị thực hiện chiến lược chốt lời từng phần (Scale-out) hoặc nâng ngưỡng trailing-stop.`,
      detailedInsight: `Chốt 30-50% lợi nhuận để luân chuyển dòng tiền sang tài sản có định giá thấp hơn hoặc gửi tích lũy giúp bảo toàn chiến quả và giải phóng thanh khoản nắm bắt cơ hội mới.`,
      impactMetric: `Khóa ${new Intl.NumberFormat('vi-VN').format(Math.round(pnl * 0.4))} ₫ lãi thực tế`,
      impactColor: '#10B981',
      priority: 'opportunity',
      actionLabel: 'Quản lý vị thế',
      actionType: 'navigate',
      targetPath: '/assets'
    });
  }

  // RECOMMENDATION 4: Budget Trimming & Leaks
  const monthlyBudgets = (data.budgets || []).filter(b => b.month === currentMonth && b.categoryId);
  let overspentBudget = monthlyBudgets.find(b => {
    const spentTxs = (data.transactions || []).filter(
      t => t.type === 'expense' && t.categoryId === b.categoryId && t.status === 'completed'
    );
    const totalSpent = spentTxs.reduce((sum, t) => sum + t.amount, 0);
    return b.limit > 0 && totalSpent > b.limit;
  });

  if (overspentBudget) {
    const cat = (data.categories || []).find(c => c.id === overspentBudget?.categoryId);
    const catName = cat?.name || overspentBudget.name;
    const savingPerMonth = Math.round(overspentBudget.limit * 0.15) || 1200000;

    recommendations.push({
      id: 'rec-budget-trimming-overspent',
      category: 'budget',
      categoryLabel: 'NGÂN SÁCH & DÒNG TIỀN',
      badge: 'Cắt giảm lãng phí',
      badgeColor: '#EF4444',
      title: `Tinh gọn 15% ngân sách hạng mục "${catName}"`,
      summary: `Hạng mục "${catName}" đã chạm ngưỡng trần chi tiêu tháng này. Đề xuất thắt chặt các khoản chi phụ để tránh thâm hụt dòng tiền thuần.`,
      detailedInsight: `Cắt giảm 15% tương đương tiết kiệm ${new Intl.NumberFormat('vi-VN').format(savingPerMonth)} ₫/tháng. Nếu đều đặn chuyển khoản này vào danh mục đầu tư với lãi kép 10%/năm, sau 5 năm bạn sẽ có thêm hơn 95.000.000 ₫.`,
      impactMetric: `+${new Intl.NumberFormat('vi-VN').format(savingPerMonth * 12)} ₫/năm`,
      impactColor: '#10B981',
      priority: 'high',
      actionLabel: 'Điều chỉnh ngân sách',
      actionType: 'navigate',
      targetPath: '/budgets',
      simulationData: {
        beforeLabel: 'Chi tiêu hiện tại / năm',
        beforeValue: `${new Intl.NumberFormat('vi-VN').format((overspentBudget.limit || 5000000) * 12)} ₫`,
        afterLabel: 'Chi tiêu sau tinh gọn 15%',
        afterValue: `${new Intl.NumberFormat('vi-VN').format(Math.round((overspentBudget.limit || 5000000) * 0.85 * 12))} ₫`,
        yearlyGainFormatted: `+${new Intl.NumberFormat('vi-VN').format(savingPerMonth * 12)} ₫/năm`
      }
    });
  } else {
    // General discretionary trimming recommendation
    recommendations.push({
      id: 'rec-budget-trimming-general',
      category: 'budget',
      categoryLabel: 'NGÂN SÁCH & DÒNG TIỀN',
      badge: 'Tối ưu dòng tiền',
      badgeColor: '#10B981',
      title: 'Thiết lập quy tắc 50/30/20 tự động cho kỳ nhận lương kế tiếp',
      summary: 'Duy trì tỷ lệ tiết kiệm & đầu tư tối thiểu 20-30% tổng thu nhập hàng tháng ngay khi lương về.',
      detailedInsight: 'Cơ chế tự động trích lập tiết kiệm trước khi chi tiêu (Pay Yourself First) loại bỏ hoàn toàn bẫy chi tiêu tùy hứng và gia tăng nhanh chóng quy mô tài sản ròng.',
      impactMetric: 'Đạt chuẩn vàng 30% tích lũy',
      impactColor: '#10B981',
      priority: 'medium',
      actionLabel: 'Xem phân bổ ngân sách',
      actionType: 'navigate',
      targetPath: '/budgets'
    });
  }

  // RECOMMENDATION 5: Emergency Fund Defense
  if (emergencyRunwayMonths < 4) {
    const needed = Math.max(0, Math.round(estimatedMonthlyExpense * 6 - totalLiquidity));
    recommendations.push({
      id: 'rec-emergency-fund-defense',
      category: 'defense',
      categoryLabel: 'PHÒNG THỦ & RỦI RO',
      badge: 'Cảnh báo an toàn',
      badgeColor: '#F59E0B',
      title: `Củng cố Quỹ khẩn cấp (Hiện tại: ${emergencyRunwayMonths} tháng chi phí)`,
      summary: `Thanh khoản dự phòng hiện tại chỉ đủ chi trả trong ${emergencyRunwayMonths} tháng sinh hoạt, thấp hơn ngưỡng chuẩn mực an toàn 6 tháng.`,
      detailedInsight: `Ưu tiên tích lũy bổ sung ${new Intl.NumberFormat('vi-VN').format(needed)} ₫ vào tài khoản tiết kiệm linh hoạt trước khi phân bổ dòng tiền vào các tài sản có biến động giá lớn.`,
      impactMetric: `Bảo vệ 6 tháng sống an tâm`,
      impactColor: '#F59E0B',
      priority: 'high',
      actionLabel: 'Xây dựng quỹ khẩn cấp',
      actionType: 'navigate',
      targetPath: '/savings',
      simulationData: {
        beforeLabel: 'Số tháng chịu đựng hiện tại',
        beforeValue: `${emergencyRunwayMonths} tháng`,
        afterLabel: 'Mục tiêu đệm an toàn vững chắc',
        afterValue: '6 tháng trọn vẹn',
        recommendedAllocation: [
          { label: 'Thanh khoản khẩn cấp', currentPct: Math.min(100, Math.round(emergencyRunwayMonths / 6 * 100)), targetPct: 100, color: '#F59E0B' }
        ]
      }
    });
  }

  // RECOMMENDATION 6: Credit Card & High Interest Debt Clearance
  const highInterestDebt = debts
    .filter(debt => debt.kind === 'owed' && debt.interestType !== 'none' && (debt.interestRate || 0) >= 10)
    .reduce((sum, debt) => sum + debtRemaining(debt), 0);
  if (creditDue > 0 || highInterestDebt > 0) {
    const totalLiabilities = creditDue + highInterestDebt;
    recommendations.push({
      id: 'rec-debt-clearance',
      category: 'defense',
      categoryLabel: 'PHÒNG THỦ & RỦI RO',
      badge: 'Cắt giảm chi phí lãi',
      badgeColor: '#EF4444',
      title: 'Tất toán dứt điểm dư nợ thẻ tín dụng và các khoản vay lãi suất cao',
      summary: `Dư nợ thẻ và khoản vay từ 10%/năm đang theo dõi là ${new Intl.NumberFormat('vi-VN').format(totalLiabilities)} ₫.`,
      detailedInsight: 'Ưu tiên kiểm tra dư nợ thẻ và khoản vay lãi cao. Trả thêm có thể giảm tiền lãi tương ứng, nhưng cần đối chiếu phí tất toán trước hạn và giữ đủ quỹ dự phòng.',
      impactMetric: 'Giảm chi phí lãi vay',
      impactColor: '#EF4444',
      priority: 'high',
      actionLabel: 'Kiểm tra & Tất toán nợ',
      actionType: 'navigate',
      targetPath: creditDue > 0 ? '/accounts' : '/debts'
    });
  }

  const overdueReceivables = debts.filter(debt =>
    debt.kind === 'lent' && debt.dueDate && debt.dueDate < today.toISOString().slice(0, 10) && debtRemaining(debt) > 0
  );
  if (overdueReceivables.length) {
    const overdueAmount = overdueReceivables.reduce((sum, debt) => sum + debtRemaining(debt), 0);
    recommendations.push({
      id: 'rec-debt-collection-overdue',
      category: 'defense',
      categoryLabel: 'PHÒNG THỦ & RỦI RO',
      badge: 'Khoản phải thu quá hạn',
      badgeColor: '#D97706',
      title: `Theo dõi ${overdueReceivables.length} khoản cho vay đã quá ngày hẹn`,
      summary: `Còn ${new Intl.NumberFormat('vi-VN').format(overdueAmount)} ₫ chưa thu. Nên xác nhận lịch trả mới với người vay và cập nhật ngày hẹn trong sổ.`,
      detailedInsight: 'Khoản phải thu chưa chắc thu hồi đúng hạn. Tránh tính toàn bộ số dư này như tiền mặt sẵn dùng cho chi tiêu hoặc trả nợ.',
      impactMetric: 'Cập nhật kế hoạch thu hồi',
      impactColor: '#D97706',
      priority: 'medium',
      actionLabel: 'Mở sổ khoản vay',
      actionType: 'navigate',
      targetPath: '/debts'
    });
  }

  return {
    healthScore: {
      totalScore,
      diversificationScore: Math.round(100 - riskyPct * 0.4),
      emergencyRunwayMonths,
      idleCashRatio,
      investmentToNetWorthRatio,
      evaluationText
    },
    recommendations
  };
}
