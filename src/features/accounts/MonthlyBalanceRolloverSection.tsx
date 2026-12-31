import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import { useState, useMemo, type ReactNode } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import {
  Box,
  Typography,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  Paper
} from '@mui/material';
import { ChevronDown, ShieldAlert, ShieldCheck } from 'lucide-react';
import { format } from 'date-fns';
import { useFinance } from '../../store';
import { money, formatVnMonth } from '../../lib/finance';
import {
  getMonthBalanceSummary,
  getMonthlyBalanceHistory,
  getAccountBreakdownForMonth,
  verifyRolloverIntegrity,
  type MonthBalanceSummary,
  type AccountMonthBreakdown
} from '../../lib/balanceRollover';
import { MuiSelect, MuiMonthPicker } from '../../components/mui/MuiInputs';
import { BankLogoBadge } from '../../lib/brandBadges';

interface Props {
  defaultAccountId?: string;
}

export function MonthlyBalanceRolloverSection({ defaultAccountId = 'all' }: Props) {
  const data = useFinance(s => s.data);
  const accounts = data?.accounts || [];
  const transactions = data?.transactions || [];

  const [selectedMonth, setSelectedMonth] = useState<string>(() => format(new Date(), 'yyyy-MM'));
  const [selectedAccountId, setSelectedAccountId] = useState<string>(defaultAccountId);
  const [activeSubTab, setActiveSubTab] = useState<'waterfall' | 'breakdown' | 'multiMonth'>('waterfall');

  // Calculate current month rollover summary
  const summary: MonthBalanceSummary = useMemo(() => {
    return getMonthBalanceSummary(selectedMonth, accounts, transactions, selectedAccountId);
  }, [selectedMonth, accounts, transactions, selectedAccountId]);

  // Account-level breakdown for the month
  const accountBreakdowns: AccountMonthBreakdown[] = useMemo(() => {
    return getAccountBreakdownForMonth(selectedMonth, accounts, transactions);
  }, [selectedMonth, accounts, transactions]);

  // Multi-month rollover history (past 6 months)
  const multiMonthHistory: MonthBalanceSummary[] = useMemo(() => {
    return getMonthlyBalanceHistory(accounts, transactions, 6, selectedAccountId);
  }, [accounts, transactions, selectedAccountId]);

  // Verify integrity across past 12 months
  const auditResult = useMemo(() => {
    return verifyRolloverIntegrity(accounts, transactions, 12);
  }, [accounts, transactions]);

  return (
    <Paper
      component="section"
      square
      variant="outlined"
      sx={{
        p: { xs: 1.5, sm: 2.5 },
        borderRadius: 0,
        boxShadow: 'none',
        minWidth: 0,
        bgcolor: 'background.paper',
        borderColor: 'var(--border-subtle)',
        mb: 3,
        width: '100%',
        boxSizing: 'border-box'
      }}
    >
      <Box component="header" sx={{ mb: 2 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 0.75 }}>
          <Typography component="h2" variant="h6" sx={{ fontWeight: 600, fontSize: { xs: 16, sm: 20 } }}>
            Chuyển số dư hằng tháng
          </Typography>
          <Typography
            variant="caption"
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontWeight: 600, color: auditResult.isValid ? 'var(--accent-income)' : 'text.primary' }}
          >
            {auditResult.isValid ? <ShieldCheck size={15} aria-hidden /> : <ShieldAlert size={15} aria-hidden />}
            {auditResult.isValid ? 'Số dư khớp' : 'Cần đối soát'}
          </Typography>
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: 13, mt: 0.5 }}>
          Số dư cuối tháng được chuyển sang đầu tháng sau.
        </Typography>
      </Box>

      <Box role="group" aria-label="Chế độ xem số dư" sx={{ display: 'flex', flexWrap: 'wrap', borderBottom: 1, borderColor: 'divider', mb: 2 }}>
        {([
          ['waterfall', 'Tổng quan'],
          ['breakdown', 'Theo tài khoản'],
          ['multiMonth', '6 tháng']
        ] as const).map(([tab, label]) => (
          <Button
            key={tab}
            aria-pressed={activeSubTab === tab}
            onClick={() => setActiveSubTab(tab)}
            sx={{
              flex: { xs: '1 1 auto', sm: '0 0 auto' },
              minWidth: 0, minHeight: '44px !important', px: { xs: '6px !important', sm: 2 },
              borderRadius: '0 !important', borderBottom: '2px solid', textTransform: 'none',
              fontSize: { xs: 12, sm: 13 },
              borderColor: activeSubTab === tab ? 'primary.main' : 'transparent',
              color: activeSubTab === tab ? 'primary.main' : 'text.secondary'
            }}
          >
            {label}
          </Button>
        ))}
      </Box>

      <ResponsiveFilterPanel title="Bộ lọc số dư" summary={`${selectedMonth} · ${selectedAccountId === 'all' ? 'Tất cả tài khoản' : accounts.find(a => a.id === selectedAccountId)?.name || 'Tài khoản đã chọn'}`} activeCount={Number(selectedAccountId !== 'all')} onReset={() => setSelectedAccountId('all')} inlineOnMobile>
      <Box className="report-filter-fields" sx={{ display: 'grid', gridTemplateColumns: activeSubTab === 'waterfall' ? { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } : 'minmax(0, 1fr)', gap: 1.5, width: '100%', maxWidth: activeSubTab === 'waterfall' ? 660 : 324, mx: 'auto', mb: 2.5 }}>
        {activeSubTab !== 'multiMonth' && (
          <MuiMonthPicker label="Tháng" fullWidth value={selectedMonth} onChange={(val) => val && setSelectedMonth(val)} />
        )}
        {activeSubTab !== 'breakdown' && (
          <MuiSelect
            label="Tài khoản"
            value={selectedAccountId}
            onChange={setSelectedAccountId}
            options={[
              { value: 'all', label: 'Tất cả' },
              ...accounts.map(a => ({ value: a.id, label: a.name }))
            ]}
          />
        )}
      </Box>

      </ResponsiveFilterPanel>
      {activeSubTab === 'waterfall' && (
        <Box
          component="dl"
          sx={{
            m: 0, display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(4, minmax(0, 1fr))' },
            '& > div': {
              display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between',
              gap: { xs: '2px 12px', md: '4px 12px' }, py: 1, px: { xs: 0.5, md: 1.5 },
              flexDirection: { xs: 'row', md: 'column' }, borderBottom: 1, borderColor: 'divider'
            },
            '& dd': { m: 0, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }
          }}
        >
          {[
            { label: 'Đầu kỳ', value: money(summary.openingBalance), tone: 'assets' },
            { label: 'Thu nhập', value: `+${money(summary.totalIncome)}`, tone: 'income' },
            { label: 'Chi tiêu', value: `−${money(summary.totalExpense)}`, tone: 'expense' },
            { label: 'Chuyển ví ròng', value: money(summary.netTransfers), tone: 'cashflow' }
          ].map(({ label, value, tone }) => (
            <Box key={label} className="money-surface" data-money-tone={tone} sx={{ borderRadius: '6px' }}>
              <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
              <Typography component="dd" variant="body2" sx={{ fontWeight: 600, color: 'var(--money-card-ink)' }}><PrivateAmount>{value}</PrivateAmount></Typography>
            </Box>
          ))}
          <Box sx={{ '&&': { gridColumn: '1 / -1', flexDirection: 'row', alignItems: 'center', borderBottom: 0, bgcolor: 'action.hover', p: 1.25 } }}>
            <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>Cuối kỳ</Typography>
            <Typography component="dd" sx={{ fontWeight: 600, color: 'var(--money-assets-accent)', fontSize: { xs: '1.1rem', sm: '1.35rem' } }}>
              {<PrivateAmount>{money(summary.closingBalance)}</PrivateAmount>}
            </Typography>
          </Box>
        </Box>
      )}

      {activeSubTab === 'breakdown' && (
        <RolloverBreakdown
          titleLabel="Tài khoản"
          movementLabel="Chuyển ví ròng"
          rows={accountBreakdowns.map(item => ({
            id: item.account.id,
            title: (
              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, minWidth: 0, overflowWrap: 'anywhere' }}>
                <BankLogoBadge accountName={item.account.name} accountType={item.account.type} size="small" />
                {item.account.name}
              </Box>
            ),
            opening: item.openingBalance,
            income: item.income,
            expense: item.expense,
            movement: item.netTransfers,
            closing: item.closingBalance
          }))}
        />
      )}

      {activeSubTab === 'multiMonth' && (
        <RolloverBreakdown
          titleLabel="Tháng"
          movementLabel="Dòng tiền ròng"
          showStatus
          rows={multiMonthHistory.map((item, index) => {
            const nextMonth = multiMonthHistory[index + 1];
            const isContinuous = !nextMonth || Math.abs(item.closingBalance - nextMonth.openingBalance) < 1;
            return {
              id: item.month,
              title: formatVnMonth(item.month),
              opening: item.openingBalance,
              income: item.totalIncome,
              expense: item.totalExpense,
              movement: item.netCashflow,
              closing: item.closingBalance,
              status: isContinuous ? 'Khớp' : 'Cần kiểm tra'
            };
          })}
        />
      )}
    </Paper>
  );
}

interface RolloverRow {
  id: string;
  title: ReactNode;
  opening: number;
  income: number;
  expense: number;
  movement: number;
  closing: number;
  status?: string;
}

function RolloverBreakdown({ titleLabel, movementLabel, rows, showStatus = false }: {
  titleLabel: string;
  movementLabel: string;
  rows: RolloverRow[];
  showStatus?: boolean;
}) {
  if (rows.length === 0) {
    return <Typography variant="body2" color="text.secondary">Chưa có dữ liệu.</Typography>;
  }

  const columns = [
    { label: 'Đầu kỳ', display: (row: RolloverRow) => <PrivateAmount>{money(row.opening)}</PrivateAmount> },
    { label: 'Thu nhập', display: (row: RolloverRow) => <PrivateAmount>{money(row.income)}</PrivateAmount>, color: 'var(--accent-income)' },
    { label: 'Chi tiêu', display: (row: RolloverRow) => <PrivateAmount>{money(row.expense)}</PrivateAmount>, color: 'var(--accent-expense)' },
    { label: movementLabel, display: (row: RolloverRow) => <PrivateAmount>{money(row.movement)}</PrivateAmount> }
  ];

  return (
    <>
      <Box sx={{ display: { xs: 'block', md: 'none' } }}>
        {rows.map(row => (
          <Box component="details" key={row.id} sx={{ borderBottom: 1, borderColor: 'divider', '&[open] summary > svg': { transform: 'rotate(180deg)' } }}>
            <Box
              component="summary"
              sx={{
                display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto auto', alignItems: 'center',
                gap: 0.75, minHeight: 44, py: 0.75, cursor: 'pointer', listStyle: 'none',
                '&::-webkit-details-marker': { display: 'none' }
              }}
            >
              <Typography component="span" variant="body2" sx={{ fontWeight: 600, minWidth: 0 }}>{row.title}</Typography>
              <Box component="span" sx={{ textAlign: 'right' }}>
                <Typography component="span" variant="body2" sx={{ display: 'block', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                  <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary', mr: 0.5 }}>Cuối kỳ</Box>
                  {<PrivateAmount>{money(row.closing)}</PrivateAmount>}
                </Typography>
                {row.status && <Typography component="span" variant="caption" color="text.secondary">{row.status}</Typography>}
              </Box>
              <ChevronDown size={16} aria-hidden />
            </Box>
            <Box component="dl" sx={{ m: 0, p: 1, bgcolor: 'action.hover' }}>
              {columns.map(column => (
                <Box key={column.label} sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '2px 8px', py: 0.25 }}>
                  <Typography component="dt" variant="body2" color="text.secondary">{column.label}</Typography>
                  <Typography component="dd" variant="body2" sx={{ m: 0, color: column.color, fontVariantNumeric: 'tabular-nums' }}>
                    {column.display(row)}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Box>
        ))}
      </Box>

      <TableContainer sx={{ display: { xs: 'none', md: 'block' } }}>
        <Table size="small" aria-label={`Đối soát theo ${titleLabel.toLowerCase()}`} sx={{ fontVariantNumeric: 'tabular-nums' }}>
          <TableHead>
            <TableRow>
              <TableCell>{titleLabel}</TableCell>
              {columns.map(column => <TableCell key={column.label} align="right">{column.label}</TableCell>)}
              <TableCell align="right">Cuối kỳ</TableCell>
              {showStatus && <TableCell align="right">Đối soát</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map(row => (
              <TableRow key={row.id} hover>
                <TableCell component="th" scope="row" sx={{ overflowWrap: 'anywhere', maxWidth: 220 }}>{row.title}</TableCell>
                {columns.map(column => (
                  <TableCell key={column.label} align="right" sx={{ color: column.color, whiteSpace: 'nowrap' }}>{column.display(row)}</TableCell>
                ))}
                <TableCell align="right" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{<PrivateAmount>{money(row.closing)}</PrivateAmount>}</TableCell>
                {showStatus && <TableCell align="right">{row.status}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
}
