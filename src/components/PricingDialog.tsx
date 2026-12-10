import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  IconButton,
  Card,
  CardActionArea,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Divider,
  Alert,
  Tabs,
  Tab,
  Tooltip,
  TextField,
  InputAdornment
} from '@mui/material';
import {
  X,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
  Copy,
  ExternalLink,
  Smartphone,
  Search,
  QrCode
} from 'lucide-react';
import QRCode from 'qrcode';
import { useFinance } from '../store';
import { PLAN_OPTIONS, type PlanOption } from '../lib/subscription';
import { TierBadgeIcon } from './subscription/TierBadgeIcon';
import {
  BANK_APP_REGISTRY,
  getBankAppById,
  type BankAppAdapter
} from '../lib/banking/bankAppRegistry';
import { launchBankingApp } from '../lib/banking/bankAppLauncher';

export function PricingDialog({
  open,
  onClose,
  initialFeatureHighlight: _initialFeatureHighlight
}: {
  open: boolean;
  onClose: () => void;
  initialFeatureHighlight?: string;
}) {
  const { data, update, notify } = useFinance();
  const [selectedPlan, setSelectedPlan] = useState<PlanOption>(PLAN_OPTIONS[1]); // Default to Annual
  const [step, setStep] = useState<'compare' | 'checkout'>('compare');
  const [processing, setProcessing] = useState(false);

  // QR Mode: 0 = Universal Smart Link (Camera / Zalo auto open app), 1 = Standard VietQR Napas
  const [qrTab, setQrTab] = useState(0);

  // Copied field feedback
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Generated QR Code Data URL for Smart Gateway
  const [smartQrDataUrl, setSmartQrDataUrl] = useState<string>('');

  // Selector for opening other bank apps
  const [showOtherBanksModal, setShowOtherBanksModal] = useState(false);
  const [bankSearch, setBankSearch] = useState('');

  const userId = data?.user.id || 'user';
  const qrTransferContent = `TICHLOC PRO ${userId.toUpperCase()}`;

  // Smart Gateway link that automatically opens bank app upon scan
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://finora.vn';
  const smartGatewayUrl = `${origin}/open-bank?bank=mb&acc=99998888TICHLOC&amount=${selectedPlan.price}&name=TICHLOC%20PREMIUM&note=${encodeURIComponent(qrTransferContent)}`;

  // Napas VietQR Image endpoint
  const vietQrImageUrl = `https://api.vietqr.io/image/970422-99998888TICHLOC-compact2.jpg?amount=${selectedPlan.price}&addInfo=${encodeURIComponent(
    qrTransferContent
  )}&accountName=TICHLOC%20PREMIUM`;

  // Generate Smart QR on step change or plan change
  useEffect(() => {
    if (step === 'checkout') {
      QRCode.toDataURL(smartGatewayUrl, {
        width: 240,
        margin: 2,
        color: {
          dark: '#00261C',
          light: '#ffffff'
        }
      })
        .then(url => setSmartQrDataUrl(url))
        .catch(() => {});
    }
  }, [step, selectedPlan.price, smartGatewayUrl]);

  const handleCopyText = (text: string, fieldName: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text);
      }
      setCopiedField(fieldName);
      notify(`Đã sao chép ${fieldName}!`);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      notify('Không thể sao chép tự động, vui lòng chọn và copy thủ công.');
    }
  };

  const handleOpenBankApp = (bank: BankAppAdapter) => {
    launchBankingApp(bank, {
      accountNumber: '99998888TICHLOC',
      amount: selectedPlan.price,
      accountName: 'TÍCH LỘC TECHNOLOGY',
      note: qrTransferContent,
      bankName: 'MBBank',
      bankBin: '970422',
      onNotice: (msg) => notify(msg)
    });
  };

  const handleActivatePro = async () => {
    setProcessing(true);
    await update(d => ({
      ...d,
      user: {
        ...d.user,
        plan: 'pro',
        proExpiresAt:
          selectedPlan.id === 'lifetime'
            ? '2099-12-31'
            : selectedPlan.id === 'year'
            ? new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)
            : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
      }
    }));
    setProcessing(false);
    notify(`Chúc mừng bạn đã nâng cấp thành công gói ${selectedPlan.name}!`);
    setStep('compare');
    onClose();
  };

  const featureComparisons = [
    { name: 'Số lượng Tài khoản (/accounts)', free: 'Tối đa 2', pro: 'Không giới hạn + Thẻ tín dụng' },
    { name: 'Danh mục Đầu tư theo Mã & PnL', free: 'Tối đa 2 mã', pro: 'Chứng khoán, Vàng, Coin không giới hạn' },
    { name: 'AI Command Bar (5 Intents) & WebMCP', free: '5 lần / ngày', pro: 'Không giới hạn + Lệnh tự nhiên' },
    { name: 'Cảnh báo Rủi ro & Bù ngân sách ', free: 'Cơ bản', pro: 'Đa tầng (Critical / Warning) + Rebalancer' },
    { name: 'Chia tiền nhóm & Trả góp thẻ', free: 'Thủ công', pro: 'Tự động tính & đẩy vào Sổ nợ' },
    { name: 'Thu nhập Thụ động & Tự do Tài chính', free: 'Không hỗ trợ', pro: 'Thước đo Tự do & Runway tháng' },
    { name: 'Mẫu nhập 1-Chạm & Gói Kinh doanh', free: 'Tối đa 3 mẫu', pro: 'Không giới hạn + Trích giá vốn' },
    { name: 'Tự động chạy định kỳ (Auto-Execute)', free: 'Thủ công bấm tay', pro: 'Tự động ngầm mỗi ngày' },
  ];

  const mbBank = getBankAppById('mb') || BANK_APP_REGISTRY[0];

  const filteredBanks = BANK_APP_REGISTRY.filter(b => {
    const q = bankSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      b.name.toLowerCase().includes(q) ||
      b.shortName.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        fullWidth
        maxWidth="lg"
        slotProps={{
          paper: {
            sx: {
              borderRadius: '8px',
              p: 1,
              overflow: 'hidden'
            }
          }
        }}
      >
        <DialogTitle
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            p: { xs: 1.5, sm: 2.5 },
            pb: { xs: 1, sm: 1.5 }
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <TierBadgeIcon tier="gold" size={42} iconSize={22} showTooltip={false} />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                {step === 'compare' ? 'Nâng cấp Finora Pro' : 'Thanh Toán & Kích Hoạt'}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
                {step === 'compare'
                  ? 'Khai phóng toàn bộ sức mạnh quản lý tài sản, đầu tư & tự động hóa'
                  : `Gói: ${selectedPlan.name} (${new Intl.NumberFormat('vi-VN').format(selectedPlan.price)} ₫)`}
              </Typography>
            </Box>
          </Box>
          <IconButton onClick={onClose} size="small" sx={{ color: 'text.secondary' }}>
            <X size={20} />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
          {step === 'compare' ? (
            <>
              {/* Plan Selection Cards */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
                  gap: { xs: 1.25, sm: 1.5 },
                  mb: 3
                }}
              >
                {PLAN_OPTIONS.map(plan => {
                  const isSelected = selectedPlan.id === plan.id;
                  return (
                    <Card
                      key={plan.id}
                      variant="outlined"
                      sx={{
                        borderRadius: '8px',
                        position: 'relative',
                        borderWidth: isSelected ? 2 : 1,
                        borderColor: isSelected ? 'primary.main' : 'divider',
                        bgcolor: isSelected ? 'action.selected' : 'background.paper',
                        transition: 'all 0.2s ease',
                        '&:hover': {
                          borderColor: 'primary.main',
                          transform: 'translateY(-2px)'
                        }
                      }}
                    >
                      {plan.badge && (
                        <Chip
                          label={plan.badge}
                          size="small"
                          color={plan.popular ? 'primary' : 'default'}
                          sx={{
                            position: 'absolute',
                            top: 10,
                            right: 10,
                            fontSize: 10,
                            fontWeight: 600,
                            height: 20
                          }}
                        />
                      )}
                      <CardActionArea
                        onClick={() => setSelectedPlan(plan)}
                        sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1, minWidth: 0 }}>
                          <TierBadgeIcon
                            tier={plan.id === 'lifetime' ? 'elite' : plan.id === 'year' ? 'gold' : 'pro'}
                            size={28}
                            iconSize={15}
                            showTooltip={false}
                          />
                          <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.primary', minWidth: 0, overflowWrap: 'anywhere' }}>
                            {plan.name}
                          </Typography>
                        </Box>
                        <Typography variant="h5" sx={{ fontWeight: 600, color: 'text.primary', mb: 0.5, fontSize: { xs: 18, sm: 20 } }}>
                          {new Intl.NumberFormat('vi-VN').format(plan.price)} ₫
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary', mb: 1.5, minHeight: 32 }}>
                          {plan.billing}
                        </Typography>
                        <Button
                          fullWidth
                          size="small"
                          variant={isSelected ? 'contained' : 'outlined'}
                          color="primary"
                          sx={{ mt: 'auto', pointerEvents: 'none' }}
                        >
                          {isSelected ? 'Đang chọn' : 'Chọn gói'}
                        </Button>
                      </CardActionArea>
                    </Card>
                  );
                })}
              </Box>

              {/* Feature Table */}
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Sparkles size={16} color="#20705B" /> So sánh đặc quyền gói Free vs Pro
              </Typography>
              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '8px', overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: { xs: 460, sm: '100%' } }}>
                  <TableHead sx={{ bgcolor: 'action.hover' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Tính năng / Giới hạn</TableCell>
                      <TableCell sx={{ fontWeight: 600, width: '28%' }}>Gói Free</TableCell>
                      <TableCell sx={{ fontWeight: 600, width: '35%', color: 'primary.main' }}>Finora Pro</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {featureComparisons.map((row, index) => (
                      <TableRow key={index} hover>
                        <TableCell sx={{ fontSize: 13, fontWeight: 500 }}>{row.name}</TableCell>
                        <TableCell sx={{ fontSize: 12, color: 'text.secondary' }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <XCircle size={14} color="#A4AEA8" />
                            <span>{row.free}</span>
                          </Box>
                        </TableCell>
                        <TableCell sx={{ fontSize: 13, fontWeight: 600, color: 'primary.main' }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <CheckCircle2 size={15} color="#15966B" />
                            <span>{row.pro}</span>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          ) : (
            /* Checkout View with Smart Bank Launcher */
            <Box sx={{ py: 1 }}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: '300px 1fr' },
                  gap: 3,
                  alignItems: 'start'
                }}
              >
                {/* QR Code Container with Mode Switcher */}
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    p: 2,
                    bgcolor: '#ffffff',
                    borderRadius: '8px',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
                    border: '1px solid #e2e8f0',
                    textAlign: 'center'
                  }}
                >
                  <Tabs
                    value={qrTab}
                    onChange={(_, val) => setQrTab(val)}
                    variant="fullWidth"
                    sx={{ width: '100%', mb: 1.5, minHeight: 36 }}
                  >
                    <Tab
                      label="Quét Mở App Bank"
                      icon={<Smartphone size={14} />}
                      iconPosition="start"
                      sx={{ fontSize: 11, fontWeight: 600, minHeight: 36, textTransform: 'none' }}
                    />
                    <Tab
                      label="VietQR Napas"
                      icon={<QrCode size={14} />}
                      iconPosition="start"
                      sx={{ fontSize: 11, fontWeight: 600, minHeight: 36, textTransform: 'none' }}
                    />
                  </Tabs>

                  {/* QR Image Display */}
                  <Box
                    sx={{
                      width: 230,
                      height: 230,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      bgcolor: '#ffffff',
                      p: 1,
                      borderRadius: '8px',
                      border: '1px solid #f1f5f9'
                    }}
                  >
                    {qrTab === 0 ? (
                      smartQrDataUrl ? (
                        <Box
                          component="img"
                          src={smartQrDataUrl}
                          alt="Quét mở app ngân hàng"
                          sx={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                      ) : (
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>Đang sinh mã QR...</Typography>
                      )
                    ) : (
                      <Box
                        component="img"
                        src={vietQrImageUrl}
                        alt="VietQR Chuyển khoản"
                        sx={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        onError={(e: any) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    )}
                  </Box>

                  <Typography variant="caption" sx={{ mt: 1.5, fontWeight: 600, color: '#0f172a' }}>
                    {qrTab === 0
                      ? 'Quét bằng Camera iPhone/Android hoặc Zalo để mở app ngân hàng'
                      : 'Quét từ chức năng quét QR trong App Ngân Hàng của bạn'}
                  </Typography>
                </Box>

                {/* Transfer Details & Quick Action Buttons */}
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.5 }}>
                    Thông tin thanh toán ({selectedPlan.name})
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
                    Chuyển khoản chính xác số tiền và nội dung để hệ thống tự động kích hoạt tức thì.
                  </Typography>

                  {/* Transfer Details Paper */}
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: '8px', bgcolor: 'action.hover', mb: 2 }}>
                    <Box sx={{ display: 'grid', gap: 1.25, fontSize: 13 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Ngân hàng:</span>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box
                            component="img"
                            src={mbBank.logo}
                            alt="MBBank"
                            sx={{ width: 22, height: 22, borderRadius: '4px', objectFit: 'contain', bgcolor: '#ffffff', p: 0.35, border: '1px solid rgba(0,0,0,0.06)' }}
                          />
                          <strong>MBBank (Ngân hàng Quân Đội)</strong>
                        </Box>
                      </Box>

                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Số tài khoản:</span>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <strong style={{ fontFamily: 'monospace', fontSize: 16, color: '#20705B' }}>
                            99998888TICHLOC
                          </strong>
                          <Tooltip title="Sao chép số tài khoản">
                            <IconButton
                              size="small"
                              onClick={() => handleCopyText('99998888TICHLOC', 'Số tài khoản')}
                              sx={{ p: 0.5 }}
                            >
                              {copiedField === 'Số tài khoản' ? (
                                <CheckCircle2 size={16} color="#15966B" />
                              ) : (
                                <Copy size={16} />
                              )}
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>

                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Tên thụ hưởng:</span>
                        <strong>TÍCH LỘC TECHNOLOGY</strong>
                      </Box>

                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Số tiền:</span>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <strong style={{ color: 'var(--accent-expense)', fontSize: 16 }}>
                            {new Intl.NumberFormat('vi-VN').format(selectedPlan.price)} ₫
                          </strong>
                          <Tooltip title="Sao chép số tiền">
                            <IconButton
                              size="small"
                              onClick={() => handleCopyText(selectedPlan.price.toString(), 'Số tiền')}
                              sx={{ p: 0.5 }}
                            >
                              {copiedField === 'Số tiền' ? (
                                <CheckCircle2 size={16} color="#15966B" />
                              ) : (
                                <Copy size={16} />
                              )}
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>

                      <Divider sx={{ my: 0.5 }} />

                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Nội dung CK:</span>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Chip
                            label={qrTransferContent}
                            size="small"
                            color="primary"
                            sx={{ fontWeight: 600, fontFamily: 'monospace' }}
                          />
                          <Tooltip title="Sao chép nội dung">
                            <IconButton
                              size="small"
                              onClick={() => handleCopyText(qrTransferContent, 'Nội dung')}
                              sx={{ p: 0.5 }}
                            >
                              {copiedField === 'Nội dung' ? (
                                <CheckCircle2 size={16} color="#15966B" />
                              ) : (
                                <Copy size={16} />
                              )}
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>
                    </Box>
                  </Paper>

                  {/* 1-Tap App Launcher Buttons */}
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, mb: 2 }}>
                    <Button
                      fullWidth
                      variant="contained"
                      onClick={() => handleOpenBankApp(mbBank)}
                      startIcon={
                        <Box
                          component="img"
                          src={mbBank.logo}
                          alt=""
                          sx={{ width: 22, height: 22, borderRadius: '4px', bgcolor: '#ffffff', p: 0.25 }}
                        />
                      }
                      endIcon={<ExternalLink size={16} />}
                      sx={{
                        py: 1.25,
                        bgcolor: '#1039bb',
                        color: '#ffffff',
                        fontWeight: 600,
                        borderRadius: '8px',
                        textTransform: 'none',
                        '&:hover': { bgcolor: '#0b2b8c' }
                      }}
                    >
                      Mở App MBBank Chuyển Khoản Ngay
                    </Button>

                    <Button
                      fullWidth
                      variant="outlined"
                      onClick={() => setShowOtherBanksModal(true)}
                      startIcon={<Smartphone size={16} />}
                      sx={{
                        py: 1,
                        fontWeight: 600,
                        borderRadius: '8px',
                        textTransform: 'none',
                        borderColor: '#cbd5e1',
                        color: 'text.primary'
                      }}
                    >
                      Mở Ứng Dụng Ngân Hàng Khác ({BANK_APP_REGISTRY.length} Ngân Hàng Có Sẵn)
                    </Button>
                  </Box>

                  <Alert severity="info" icon={<ShieldCheck size={18} />} sx={{ borderRadius: '6px', fontSize: 12 }}>
                    Sau khi bấm mở app ngân hàng, số tài khoản đã được tự động sao chép vào bộ nhớ tạm để bạn chỉ cần Dán (Paste).
                  </Alert>
                </Box>
              </Box>
            </Box>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 2.5, gap: 1 }}>
          {step === 'compare' ? (
            <>
              <Button onClick={onClose} color="inherit">
                Để sau
              </Button>
              <Button
                variant="contained"
                color="primary"
                onClick={() => setStep('checkout')}
                startIcon={<Zap size={14} />}
                endIcon={<ArrowRight size={14} />}
                sx={{
                  px: 2,
                  py: 0.75,
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  borderRadius: '6px',
                  textTransform: 'none'
                }}
              >
                Tiến hành thanh toán ({new Intl.NumberFormat('vi-VN').format(selectedPlan.price)} ₫)
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => setStep('compare')} color="inherit">
                Quay lại
              </Button>
              <Button
                variant="contained"
                color="success"
                onClick={handleActivatePro}
                disabled={processing}
                startIcon={<Sparkles size={16} />}
                sx={{ px: 2, py: 0.75, fontSize: '0.82rem', fontWeight: 600, borderRadius: '6px', textTransform: 'none' }}
              >
                {processing ? 'Đang kích hoạt...' : 'Tôi đã thanh toán (Demo kích hoạt Pro ngay)'}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>

      {/* Other Banks Selector Sub-Dialog */}
      <Dialog
        open={showOtherBanksModal}
        onClose={() => setShowOtherBanksModal(false)}
        fullWidth
        maxWidth="sm"
        slotProps={{
          paper: { sx: { borderRadius: '8px', p: 1 } }
        }}
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Smartphone size={20} color="#20705B" />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Chọn Ứng Dụng Ngân Hàng Của Bạn
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setShowOtherBanksModal(false)}>
            <X size={18} />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers sx={{ p: 2 }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Tìm theo tên ngân hàng (Vietcombank, Techcombank, BIDV, MoMo...)"
            value={bankSearch}
            onChange={e => setBankSearch(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} color="#94a3b8" />
                  </InputAdornment>
                ),
                sx: { borderRadius: '8px', mb: 2 }
              }
            }}
          />

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, maxHeight: 420, overflowY: 'auto' }}>
            {filteredBanks.map(bank => (
              <Paper
                key={bank.id}
                variant="outlined"
                onClick={() => {
                  handleOpenBankApp(bank);
                  setShowOtherBanksModal(false);
                }}
                sx={{
                  p: 1.5,
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  '&:hover': {
                    borderColor: '#20705B',
                    bgcolor: 'rgba(32, 112, 91, 0.04)',
                    transform: 'translateY(-1px)'
                  }
                }}
              >
                <Box
                  component="img"
                  src={bank.logo}
                  alt={bank.shortName}
                  sx={{
                    width: 38,
                    height: 38,
                    objectFit: 'contain',
                    borderRadius: '8px',
                    bgcolor: '#ffffff',
                    p: 0.5,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
                  }}
                  onError={(e: any) => {
                    e.target.style.display = 'none';
                  }}
                />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {bank.shortName}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {bank.name}
                  </Typography>
                </Box>
                <Button size="small" variant="text" sx={{ minWidth: 40, fontWeight: 600, textTransform: 'none', color: bank.brandColor || 'primary.main' }}>
                  Mở
                </Button>
              </Paper>
            ))}
          </Box>
        </DialogContent>

        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setShowOtherBanksModal(false)} color="inherit">
            Đóng
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
