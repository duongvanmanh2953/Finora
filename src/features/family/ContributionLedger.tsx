import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import { useState } from 'react';
import { Alert, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import type { SharedFund } from '../../types';
import { money, todayKey, uid } from '../../lib/finance';
import { formatDate } from '../../utils/formatDate';
import { MuiCurrencyInput } from '../../components/mui/MuiInputs';

type Entry = SharedFund['contributions'][number];

export function ContributionLedger({ fund, owner, userEmail, save, record, qr }: {
  fund: SharedFund; owner: boolean; userEmail?: string;
  save: (entries: Entry[]) => Promise<boolean>;
  record: (entry: Entry) => void;
  qr: (entry: Entry) => string | undefined;
}) {
  const [member, setMember] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [draft, setDraft] = useState<{id?: string; name: string; date: string; amount: string} | null>(null);
  const [qrId, setQrId] = useState(() => new URLSearchParams(window.location.search).get('qr') || '');
  const [busy, setBusy] = useState(false);
  const filterNames = [...new Set(fund.contributions.map(c=>c.memberName))];
  const entries = fund.contributions.filter(c => (!member || c.memberName === member) && (!from || c.dueDate >= from) && (!to || c.dueDate <= to)).sort((a,b) => a.dueDate.localeCompare(b.dueDate));
  const payment = fund.contributions.find(c => c.id === qrId && !c.paidAt);
  const link = payment && qr(payment);
  const duplicate = draft && fund.contributions.some(c => c.id !== draft.id && c.memberName === draft.name && c.dueDate === draft.date);
  async function submit() {
    if (!owner || !draft || !draft.date || duplicate || !Number.isSafeInteger(Number(draft.amount)) || Number(draft.amount) <= 0) return;
    const source = fund.contributions.find(c => draft.id ? c.id === draft.id : c.memberName === draft.name);
    if (!source || (draft.id && source.transactionId)) return;
    const entry = { ...source, dueDate: draft.date, amount: Number(draft.amount) };
    const next = draft.id ? fund.contributions.map(c => c.id === entry.id ? entry : c) : [...fund.contributions, { ...entry, id: uid(), frequency: 'once' as const, paidAt: undefined, transactionId: undefined, approvalStatus: source.memberEmail ? 'pending' as const : undefined }];
    setBusy(true);
    try { if (await save(next)) setDraft(null); } finally { setBusy(false); }
  }
  return <Card variant="outlined" sx={{p:2}}>
    <Stack direction="row" sx={{justifyContent:'space-between', alignItems:'center', mb:2}}>
      <Typography variant="h6">Sổ đóng góp</Typography>
      {owner && <Button onClick={() => setDraft({name:member || fund.memberNames[0], date:from || todayKey(), amount:''})}>Thêm kỳ góp</Button>}
    </Stack>
<ResponsiveFilterPanel title="Bộ lọc kỳ góp" summary={`${member || 'Tất cả thành viên'}${from || to ? ' · ' + (from || '…') + ' → ' + (to || '…') : ' · Mọi kỳ góp'}`} activeCount={Number(Boolean(member)) + Number(Boolean(from || to))} onReset={() => { setMember(''); setFrom(''); setTo(''); }}>
    <Stack direction={{xs:'column',sm:'row'}} sx={{gap:1,flexWrap:'wrap'}}>
      <TextField size="small" type="month" label="Chọn nhanh tháng" value={from && to && from.slice(0,7) === to.slice(0,7) && from.endsWith('-01') && Number(to.slice(-2)) === new Date(Number(from.slice(0,4)),Number(from.slice(5,7)),0).getDate() ? from.slice(0,7) : ''} onChange={e=>{
        const month=e.target.value;
        const lastDay = new Date(Number(month.slice(0,4)), Number(month.slice(5,7)), 0).getDate();
        setFrom(month ? month+'-01' : '');
        setTo(month ? month+'-'+lastDay : '');
      }} slotProps={{inputLabel:{shrink:true}}}/>
      <TextField select size="small" label="Thành viên" value={member} onChange={e=>setMember(e.target.value)} sx={{minWidth:160}}><MenuItem value="">Tất cả</MenuItem>{filterNames.map(n=><MenuItem key={n} value={n}>{n}</MenuItem>)}</TextField>
      <TextField size="small" type="date" label="Hạn từ ngày" value={from} onChange={e=>setFrom(e.target.value)} slotProps={{inputLabel:{shrink:true}}}/>
      <TextField size="small" type="date" label="Đến ngày" value={to} onChange={e=>setTo(e.target.value)} slotProps={{inputLabel:{shrink:true}}}/>
    </Stack>
</ResponsiveFilterPanel>
    <TableContainer sx={{mt:1}}>
      <Table size="small" aria-label="Danh sách đóng góp">
        <TableHead><TableRow>
          <TableCell>Thành viên / hạn đóng</TableCell><TableCell align="right">Số tiền</TableCell><TableCell align="right">Thao tác</TableCell>
        </TableRow></TableHead>
        <TableBody>{entries.map(c => {
          const ownEntry = Boolean(c.memberEmail && c.memberEmail.toLowerCase() === userEmail?.toLowerCase());
          const canRecord = !c.paidAt && (ownEntry || owner && c.approvalStatus !== 'pending');
          const status = c.paidAt ? 'Đã góp '+formatDate(c.paidAt) : c.dueDate < todayKey() ? 'Quá hạn' : c.dueDate === todayKey() ? 'Đến hạn hôm nay' : 'Chờ góp';
          return <TableRow key={c.id}>
            <TableCell sx={{px:1}}><Typography variant="body2" sx={{fontWeight:650}}>{c.memberName}</Typography><Typography variant="caption">{formatDate(c.dueDate)}</Typography></TableCell>
            <TableCell align="right" sx={{px:1}}><Typography variant="body2" sx={{fontWeight:650,whiteSpace:'nowrap'}}>{money(c.amount)}</Typography><Typography variant="caption" color={c.paidAt ? 'success.main' : 'text.secondary'}>{status}</Typography></TableCell>
            <TableCell align="right" sx={{px:.5}}><Stack direction="row" sx={{flexWrap:'wrap',justifyContent:'flex-end'}}>
              {!c.paidAt && <Button size="small" onClick={()=>setQrId(c.id)}>QR nhắc đóng</Button>}
              {canRecord && <Button size="small" onClick={()=>record(c)}>Ghi nhận góp</Button>}
              {owner && !c.transactionId && <Button size="small" onClick={()=>setDraft({id:c.id,name:c.memberName,date:c.dueDate,amount:String(c.amount)})}>Sửa kỳ</Button>}
            </Stack></TableCell>
          </TableRow>;
        })}</TableBody>
      </Table>
    </TableContainer>
    {!entries.length && <Typography sx={{mt:2}}>Không có kỳ góp khớp bộ lọc.</Typography>}
    <Dialog open={!!draft} onClose={()=>!busy && setDraft(null)} fullWidth maxWidth="xs"><DialogTitle>{draft?.id ? 'Sửa kỳ đóng góp' : 'Thêm kỳ đóng góp'}</DialogTitle>
      {draft && <DialogContent><Stack spacing={2} sx={{pt:1}}>
        <TextField select disabled={!!draft.id} label="Thành viên" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}>{fund.memberNames.map(n=><MenuItem value={n} key={n}>{n}</MenuItem>)}</TextField>
        <TextField type="date" label="Ngày đến hạn" value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/>
        <MuiCurrencyInput label="Số tiền đóng" value={draft.amount} onChange={amount=>setDraft({...draft,amount})}/>
        {duplicate && <Alert severity="warning">Thành viên đã có kỳ góp vào ngày này.</Alert>}
      </Stack></DialogContent>}<DialogActions><Button disabled={busy} onClick={()=>setDraft(null)}>Hủy</Button><Button disabled={busy || !!duplicate || !draft?.date || !(Number(draft.amount)>0)} onClick={()=>void submit()}>Lưu kỳ góp</Button></DialogActions>
    </Dialog>
    <Dialog open={!!payment} onClose={()=>setQrId('')}><DialogTitle>Nhắc đóng · {fund.name}</DialogTitle>{payment && <DialogContent><Typography>{payment.memberName} · {money(payment.amount)} · hạn {formatDate(payment.dueDate)}</Typography>{link ? <Box component="img" src={link} alt="QR chuyển khoản kỳ góp" sx={{width:240,maxWidth:'100%',display:'block',mx:'auto'}}/> : <Alert severity="info">Chủ quỹ cần chọn tài khoản nhận có thông tin ngân hàng và số tài khoản.</Alert>}</DialogContent>}<DialogActions>{link && payment && <Button onClick={()=>void navigator.clipboard.writeText([fund.name,payment.memberName,money(payment.amount),formatDate(payment.dueDate),link].join(' · ')).then(()=>setQrId('')).catch(()=>window.prompt('Sao chép liên kết QR',link))}>Sao chép lời nhắc</Button>}<Button onClick={()=>setQrId('')}>Đóng</Button></DialogActions></Dialog>
  </Card>;
}
