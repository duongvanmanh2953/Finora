import {addDays,addWeeks,format,parseISO,startOfMonth,subMonths} from 'date-fns';
import type {Account,Budget,Debt,FinanceData,RecurringTransaction,SavingsGoal,Transaction} from '../types';
import { formatVnDate, formatVnMonth } from './dateUtils';
export { formatVnDate, formatVnMonth };
export const money=(n:number)=>new Intl.NumberFormat('vi-VN').format(Math.round(n))+' ₫';
export const shortMoney=(n:number)=>Math.abs(n)>=1e9?`${(n/1e9).toFixed(1)} tỷ`:Math.abs(n)>=1e6?`${(n/1e6).toFixed(1)} tr`:`${Math.round(n/1000)}k`;
export const dateLabel=(s:string)=>formatVnDate(s);
export const monthKey=(date:Date|string)=>format(typeof date==='string'?parseISO(date):date,'yyyy-MM');
export const todayKey=()=>format(new Date(),'yyyy-MM-dd');
export const uid=()=>globalThis.crypto?.randomUUID?.()??`id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const inRange=(t:Transaction,from:string,to:string)=>t.date.slice(0,10)>=from&&t.date.slice(0,10)<=to;
export const totals=(transactions:Transaction[])=>transactions.filter(t=>t.status==='completed').reduce((a,t)=>{if(t.type==='income')a.income+=t.amount;if(t.type==='expense')a.expense+=t.amount;return a},{income:0,expense:0});
export const balance=(a:Account,transactions:Transaction[])=>a.openingBalance+transactions.filter(t=>t.status==='completed').reduce((sum,t)=>sum+(t.accountId===a.id?(t.type==='income'?t.amount:-t.amount):0)+(t.type==='transfer'&&t.toAccountId===a.id?t.amount:0),0);
export const budgetSpent=(b:Budget,transactions:Transaction[])=>transactions.filter(t=>t.status==='completed'&&t.type==='expense'&&t.date.startsWith(b.month)&&(!b.categoryId||t.categoryId===b.categoryId)).reduce((n,t)=>n+t.amount,0);
export const goalSaved=(g:SavingsGoal)=>g.contributions.reduce((n,c)=>n+c.amount+(c.creditedInterest||0),0);
export const debtRemaining=(d:Debt)=>Math.max(0,d.principal-d.payments.reduce((n,p)=>n+p.amount,0));
export const netWorth=(data:FinanceData)=>data.accounts.reduce((n,a)=>n+balance(a,data.transactions),0)+(data.investments||[]).reduce((n,inv)=>n+(inv.quantity*inv.currentUnitPrice),0)+data.debts.filter(d=>d.kind==='lent').reduce((n,d)=>n+debtRemaining(d),0)-data.debts.filter(d=>d.kind==='owed').reduce((n,d)=>n+debtRemaining(d),0);
export const netWorthAt=(data:FinanceData,to:string)=>{const tx=data.transactions.filter(t=>t.date<=to);const accounts=data.accounts.filter(a=>a.createdAt<=to).reduce((n,a)=>n+balance(a,tx),0);const investments=(data.investments||[]).filter(i=>i.updatedAt<=to).reduce((n,inv)=>n+(inv.quantity*inv.currentUnitPrice),0);const debt=(kind:Debt['kind'])=>data.debts.filter(d=>d.kind===kind&&d.startDate<=to).reduce((n,d)=>n+Math.max(0,d.principal-d.payments.filter(p=>p.date<=to).reduce((sum,p)=>sum+p.amount,0)),0);return accounts+investments+debt('lent')-debt('owed')};
export const nextDate=(r:RecurringTransaction)=>{
  const d=parseISO(r.nextDate);
  if(r.frequency==='daily') return format(addDays(d,1),'yyyy-MM-dd');
  if(r.frequency==='weekly') return format(addWeeks(d,1),'yyyy-MM-dd');
  const anchor=Math.min(31,Math.max(1,r.dayOfMonth ?? d.getDate()));
  const year=d.getFullYear()+(r.frequency==='yearly'?1:0);
  const month=d.getMonth()+(r.frequency==='monthly'?1:0);
  const target=new Date(year,month,Math.min(anchor,new Date(year,month+1,0).getDate()));
  // Keep local calendar dates stable across DST and preserve the intended day after February/short months.
  target.setHours(12,0,0,0);
  return format(target,'yyyy-MM-dd');
};
export type RangeKey='week'|'month'|'3months'|'6months'|'year'|'custom';
export const rangeFor=(key:RangeKey,custom?:{from:string;to:string},financialStart=1)=>{const now=new Date();const to=format(now,'yyyy-MM-dd');if(key==='custom'&&custom)return custom;let from:Date;if(key==='week'){from=new Date(now);from.setDate(now.getDate()-6)}else if(key==='month')from=financialStart===1?startOfMonth(now):new Date(now.getFullYear(),now.getMonth()-(now.getDate()<financialStart?1:0),financialStart);else if(key==='3months')from=subMonths(now,3);else if(key==='6months')from=subMonths(now,6);else from=new Date(now.getFullYear(),0,1);return {from:format(from,'yyyy-MM-dd'),to}};
export const formatPercent = (n: number, includeSign = false): string => {
  const sign = includeSign && n > 0 ? '+' : '';
  const rounded = Math.round(n * 10) / 10;
  return `${sign}${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(rounded)}%`;
};

export const getPercentChangeColor = (change: number, isDark = false, invertMeaning = false): {
  color: string;
  bgColor: string;
  borderColor: string;
} => {
  const positive = invertMeaning ? 'var(--finance-loss)' : 'var(--finance-profit)';
  const negative = invertMeaning ? 'var(--finance-profit)' : 'var(--finance-loss)';
  const positiveBg = isDark ? 'rgba(97, 214, 150, 0.14)' : '#E6F2E9';
  const negativeBg = isDark ? 'rgba(255, 124, 134, 0.14)' : '#F8E7E7';
  const positiveBorder = isDark ? 'rgba(97, 214, 150, 0.3)' : '#CDE5D4';
  const negativeBorder = isDark ? 'rgba(255, 124, 134, 0.3)' : '#EED0D2';

  if (change > 6) {
    return {
      color: positive,
      bgColor: invertMeaning ? negativeBg : positiveBg,
      borderColor: invertMeaning ? negativeBorder : positiveBorder
    };
  }
  if (change > 0) {
    // Tăng (1% - 6%): Xanh lá
    return {
      color: positive,
      bgColor: invertMeaning ? negativeBg : positiveBg,
      borderColor: invertMeaning ? negativeBorder : positiveBorder
    };
  }
  if (change === 0) {
    // Như cũ: Vàng
    return {
      color: 'var(--finance-percent)',
      bgColor: isDark ? 'rgba(230, 201, 99, 0.14)' : '#F5EFD9',
      borderColor: isDark ? 'rgba(230, 201, 99, 0.3)' : '#E9DDB5'
    };
  }
  if (change >= -6) {
    // Giảm (-1% đến -6%): Đỏ
    return {
      color: negative,
      bgColor: invertMeaning ? positiveBg : negativeBg,
      borderColor: invertMeaning ? positiveBorder : negativeBorder
    };
  }
  // Giảm trên 6% (< -6%): Xanh lơ (Cyan)
  return {
      color: negative,
      bgColor: invertMeaning ? positiveBg : negativeBg,
      borderColor: invertMeaning ? positiveBorder : negativeBorder
  };
};

export const downloadCsv=(filename:string,rows:(string|number)[][])=>{const csv='\ufeff'+rows.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url)};
