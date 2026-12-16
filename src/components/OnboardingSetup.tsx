import { useState } from 'react';
import { Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Typography } from '@mui/material';
import { useFinance } from '../store';
import { useNavigate } from 'react-router-dom';

export function OnboardingSetup() {
  const data = useFinance(s => s.data);
  const update = useFinance(s => s.update);
  const navigate = useNavigate();
  const [household, setHousehold] = useState<'personal' | 'family' | 'group'>('personal');
  const [priorities, setPriorities] = useState<string[]>([]);
  const [wantsSharedFund, setWantsSharedFund] = useState(false);
  if (!data || data.onboardingCompleted) return null;
  const toggle = (key: string) => setPriorities(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key]);
  const finish = async (skip = false) => {
    const saved = await update(current => ({ ...current, onboardingCompleted: true, onboardingProfile: skip ? undefined : { household, priorities, wantsSharedFund } }));
    if (saved && !skip) {
      if (wantsSharedFund || household !== 'personal') navigate('/family');
      else if (priorities.includes('budget')) navigate('/budgets');
      else if (priorities.includes('saving')) navigate('/savings');
    }
  };
  return <Dialog open onClose={() => void finish(true)} fullWidth maxWidth="sm" aria-labelledby="welcome-setup-title"><DialogTitle id="welcome-setup-title">Thiết lập Finora theo cách bạn dùng</DialogTitle><DialogContent><Typography color="text.secondary" sx={{ mb: 2 }}>Trả lời nhanh để ưu tiên đúng công cụ. Tất cả đều có thể đổi sau này.</Typography><Stack spacing={1.5}><Typography sx={{ fontWeight: 700 }}>Bạn muốn quản lý tài chính cho ai?</Typography>{(['personal', 'family', 'group'] as const).map(value => <FormControlLabel key={value} control={<Checkbox checked={household === value} onChange={() => setHousehold(value)} />} label={value === 'personal' ? 'Cá nhân' : value === 'family' ? 'Gia đình hoặc cặp đôi' : 'Nhóm bạn / đồng nghiệp'} />)}<Typography sx={{ fontWeight: 700, mt: 1 }}>Bạn muốn bắt đầu với mục tiêu nào?</Typography>{[['spending','Theo dõi chi tiêu'],['budget','Lập ngân sách'],['debt','Trả nợ / thu hồi tiền ứng hộ'],['saving','Tiết kiệm và quỹ chung'],['assets','Theo dõi tài sản']].map(([key,label]) => <FormControlLabel key={key} control={<Checkbox checked={priorities.includes(key)} onChange={() => toggle(key)} />} label={label} />)}<FormControlLabel control={<Checkbox checked={wantsSharedFund} onChange={e => setWantsSharedFund(e.target.checked)} />} label="Nhắc tôi thiết lập quỹ góp chung hoặc khoản gửi định kỳ" /></Stack></DialogContent><DialogActions><Button onClick={() => void finish(true)}>Bỏ qua</Button><Button variant="contained" onClick={() => void finish()}>Hoàn tất</Button></DialogActions></Dialog>;
}
