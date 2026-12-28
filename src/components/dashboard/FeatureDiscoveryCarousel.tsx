import { Link } from 'react-router-dom';
import { ArrowUpRight, BriefcaseBusiness, CalendarClock, ChartNoAxesCombined } from 'lucide-react';

/** Keep overview shortcuts visible; there is no hidden carousel on phones. */
export function FeatureDiscoveryCarousel() {
  return <nav className="overview-shortcuts" aria-label="Công cụ tài chính">
    {[
      { to: '/transactions?view=recurring', label: 'Khoản cố định', detail: 'Hóa đơn & giao dịch định kỳ', icon: CalendarClock },
      { to: '/income?tab=payroll', label: 'Lương & thuế', detail: 'Phiếu lương & khoản thực nhận', icon: BriefcaseBusiness },
      { to: '/assets', label: 'Tài sản & đầu tư', detail: 'Danh mục & hiệu quả đầu tư', icon: ChartNoAxesCombined }
    ].map(({ to, label, detail, icon: Icon }) => <Link key={to} to={to}><Icon size={19} strokeWidth={1.75} aria-hidden="true" /><span><strong>{label}</strong><small>{detail}</small></span><ArrowUpRight size={15} aria-hidden="true" /></Link>)}
  </nav>;
}
