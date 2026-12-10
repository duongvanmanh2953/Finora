import { useState, useEffect, useRef } from 'react';
import {
  Box,
  Container,
  Paper,
  Typography,
  Button,
  TextField,
  InputAdornment,
  Chip,
  IconButton,
  Tooltip,
  Snackbar,
  Alert
} from '@mui/material';
import {
  Copy,
  CheckCircle2,
  ExternalLink,
  Search,
  ShieldCheck,
  Smartphone,
  QrCode,
  Info
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  BANK_APP_REGISTRY,
  getBankAppById,
  type BankAppAdapter
} from '../../lib/banking/bankAppRegistry';
import { launchBankingApp } from '../../lib/banking/bankAppLauncher';

export function SmartBankGatewayView() {
  const [searchParams] = useSearchParams();

  // Extract payment details from query params with sensible defaults
  const bankParam = searchParams.get('bank') || 'mb';
  const accParam = searchParams.get('acc') || searchParams.get('account') || '99998888TICHLOC';
  const nameParam = searchParams.get('name') || searchParams.get('beneficiary') || 'TÍCH LỘC TECHNOLOGY';
  const amountParam = parseInt(searchParams.get('amount') || '0', 10);
  const noteParam = searchParams.get('note') || searchParams.get('addInfo') || searchParams.get('content') || 'TICHLOC PRO';

  // Target Bank resolution
  const targetBank = getBankAppById(bankParam) || BANK_APP_REGISTRY[0];
  const [selectedBank, setSelectedBank] = useState<BankAppAdapter>(targetBank);

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');

  // Toast notification
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Generated QR Code data URL
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [showQrModal, setShowQrModal] = useState<boolean>(false);

  // Auto-launch trigger flag
  const hasAutoLaunchedRef = useRef(false);

  // Copy helper
  const handleCopy = (text: string, fieldName: string) => {
    if (!text) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text);
      }
      setCopiedField(fieldName);
      setToastMsg(`Đã sao chép ${fieldName}!`);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      setToastMsg('Không thể sao chép tự động, vui lòng chọn và sao chép thủ công.');
    }
  };

  // Launch bank app handler
  const handleOpenBank = (bank: BankAppAdapter) => {
    // 1. Auto-copy account number to clipboard first
    if (accParam && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(accParam).catch(() => {});
    }

    // 2. Launch
    launchBankingApp(bank, {
      accountNumber: accParam,
      amount: amountParam || undefined,
      accountName: nameParam,
      note: noteParam,
      bankName: bank.shortName,
      onNotice: (msg) => setToastMsg(msg)
    });
  };

  // Auto-dispatch on mobile load
  useEffect(() => {
    if (hasAutoLaunchedRef.current) return;
    hasAutoLaunchedRef.current = true;

    // Auto copy account number on load
    if (accParam && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(accParam).catch(() => {});
    }

    const isMobile = typeof navigator !== 'undefined' && /android|iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isMobile) {
      const timer = setTimeout(() => {
        handleOpenBank(selectedBank);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, []);

  // Generate offline QR code for the current URL so user can scan with other devices
  useEffect(() => {
    try {
      const fullUrl = window.location.href;
      QRCode.toDataURL(fullUrl, {
        width: 260,
        margin: 2,
        color: {
          dark: '#00261C',
          light: '#ffffff'
        }
      }).then(url => setQrDataUrl(url)).catch(() => {});
    } catch {}
  }, []);

  // Filter banks
  const filteredBanks = BANK_APP_REGISTRY.filter(b => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      b.name.toLowerCase().includes(q) ||
      b.shortName.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q) ||
      (b.bin && b.bin.includes(q))
    );
  });

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: '#f8fafc',
        color: '#0f172a',
        py: { xs: 3, sm: 6 },
        px: 2,
        fontFamily: 'var(--font-sans)'
      }}
    >
      <Container maxWidth="sm">
        {/* Top Branding Header */}
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1.5,
              px: 2,
              py: 0.75,
              borderRadius: '8px',
              bgcolor: 'rgba(32, 112, 91, 0.1)',
              color: '#20705B',
              fontWeight: 600,
              fontSize: 13,
              mb: 1.5
            }}
          >
            <ShieldCheck size={18} />
            Cổng Chuyển Hướng Thanh Toán Finora
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 600, color: '#0f172a', mb: 0.5 }}>
            Xác Nhận & Mở App Ngân Hàng
          </Typography>
          <Typography variant="body2" sx={{ color: '#64748b' }}>
            Thông tin chuyển khoản đã sẵn sàng. Bấm để mở app ngân hàng của bạn.
          </Typography>
        </Box>

        {/* Hero Payment Summary Card */}
        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: '8px',
            bgcolor: '#ffffff',
            border: '1px solid #e2e8f0',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.01)',
            mb: 3
          }}
        >
          {/* Destination Header */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2.5, pb: 2, borderBottom: '1px dashed #e2e8f0' }}>
            <Box
              component="img"
              src={selectedBank.logo}
              alt={selectedBank.name}
              sx={{
                width: 54,
                height: 54,
                objectFit: 'contain',
                borderRadius: '8px',
                p: 0.75,
                bgcolor: '#ffffff',
                border: '1px solid #e2e8f0',
                boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
              }}
              onError={(e: any) => {
                e.target.style.display = 'none';
              }}
            />
            <Box sx={{ flex: 1 }}>
              <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                Ngân Hàng Thụ Hưởng
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#0f172a', lineHeight: 1.2 }}>
                {selectedBank.name}
              </Typography>
              <Typography variant="body2" sx={{ color: '#20705B', fontWeight: 600, mt: 0.25 }}>
                {nameParam}
              </Typography>
            </Box>
          </Box>

          {/* Amount Display */}
          {amountParam > 0 && (
            <Box
              sx={{
                p: 2,
                borderRadius: '8px',
                bgcolor: 'rgba(214, 91, 88, 0.08)',
                border: '1px solid rgba(214, 91, 88, 0.2)',
                mb: 2.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <Box>
                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600 }}>
                  Số tiền cần chuyển:
                </Typography>
                <Typography variant="h5" sx={{ fontWeight: 600, color: 'var(--accent-expense)', letterSpacing: '-0.5px' }}>
                  {new Intl.NumberFormat('vi-VN').format(amountParam)} ₫
                </Typography>
              </Box>
              <Button
                size="small"
                variant="outlined"
                startIcon={copiedField === 'amount' ? <CheckCircle2 size={15} /> : <Copy size={15} />}
                onClick={() => handleCopy(amountParam.toString(), 'amount')}
                sx={{
                  borderColor: 'var(--accent-expense)',
                  color: 'var(--accent-expense)',
                  fontWeight: 600,
                  textTransform: 'none',
                  '&:hover': { bgcolor: 'rgba(214, 91, 88, 0.1)', borderColor: 'var(--accent-expense)' }
                }}
              >
                {copiedField === 'amount' ? 'Đã copy' : 'Copy số tiền'}
              </Button>
            </Box>
          )}

          {/* Detail Fields (Account Number & Note) */}
          <Box sx={{ display: 'grid', gap: 1.5, mb: 3 }}>
            {/* Account Number */}
            <Box
              sx={{
                p: 1.5,
                borderRadius: '8px',
                bgcolor: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <Box>
                <Typography variant="caption" sx={{ color: '#64748b', display: 'block', fontWeight: 600 }}>
                  Số tài khoản nhận:
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 600, fontFamily: 'monospace', fontSize: 17, color: '#0f172a' }}>
                  {accParam}
                </Typography>
              </Box>
              <Tooltip title={copiedField === 'acc' ? 'Đã chép STK!' : 'Sao chép STK'}>
                <IconButton
                  color={copiedField === 'acc' ? 'success' : 'primary'}
                  onClick={() => handleCopy(accParam, 'acc')}
                  sx={{ bgcolor: '#ffffff', border: '1px solid #e2e8f0' }}
                >
                  {copiedField === 'acc' ? <CheckCircle2 size={18} color="#15966B" /> : <Copy size={18} />}
                </IconButton>
              </Tooltip>
            </Box>

            {/* Transfer Memo */}
            {noteParam && (
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: '8px',
                  bgcolor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <Box sx={{ maxWidth: '80%' }}>
                  <Typography variant="caption" sx={{ color: '#64748b', display: 'block', fontWeight: 600 }}>
                    Nội dung chuyển khoản (bắt buộc):
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: 'monospace', color: '#0f172a', wordBreak: 'break-all' }}>
                    {noteParam}
                  </Typography>
                </Box>
                <Tooltip title={copiedField === 'note' ? 'Đã chép nội dung!' : 'Sao chép nội dung'}>
                  <IconButton
                    color={copiedField === 'note' ? 'success' : 'primary'}
                    onClick={() => handleCopy(noteParam, 'note')}
                    sx={{ bgcolor: '#ffffff', border: '1px solid #e2e8f0' }}
                  >
                    {copiedField === 'note' ? <CheckCircle2 size={18} color="#15966B" /> : <Copy size={18} />}
                  </IconButton>
                </Tooltip>
              </Box>
            )}
          </Box>

          {/* Primary Big Launch CTA Button */}
          <Button
            fullWidth
            variant="contained"
            size="large"
            onClick={() => handleOpenBank(selectedBank)}
            startIcon={
              <Box
                component="img"
                src={selectedBank.logo}
                alt=""
                sx={{ width: 24, height: 24, borderRadius: '6px', bgcolor: '#ffffff', p: 0.25 }}
                onError={(e: any) => { e.target.style.display = 'none'; }}
              />
            }
            endIcon={<ExternalLink size={18} />}
            sx={{
              py: 1.6,
              borderRadius: '8px',
              bgcolor: selectedBank.brandColor || '#20705B',
              color: '#ffffff',
              fontWeight: 600,
              fontSize: 16,
              textTransform: 'none',
              boxShadow: '0 4px 14px 0 rgba(0,0,0,0.15)',
              '&:hover': {
                bgcolor: selectedBank.brandColor || '#185646',
                filter: 'brightness(0.95)'
              }
            }}
          >
            Mở Ứng Dụng {selectedBank.shortName} Ngay
          </Button>

          {/* Micro Helper */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5, justifyContent: 'center' }}>
            <Info size={14} color="#64748b" />
            <Typography variant="caption" sx={{ color: '#64748b' }}>
              STK đã được tự động lưu vào bộ nhớ tạm để bạn chỉ cần Dán.
            </Typography>
          </Box>
        </Paper>

        {/* Bank Chooser Section: "Hoặc chọn ứng dụng ngân hàng khác của bạn" */}
        <Box sx={{ mb: 4 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 1 }}>
              <Smartphone size={18} color="#20705B" />
              Hoặc mở bằng App Ngân Hàng khác:
            </Typography>
            <Chip label={`${BANK_APP_REGISTRY.length} Ngân hàng & Ví`} size="small" sx={{ fontWeight: 600, fontSize: 11 }} />
          </Box>

          {/* Search Input */}
          <TextField
            fullWidth
            size="small"
            placeholder="Tìm theo tên ngân hàng (VCB, Techcombank, BIDV, MoMo...)"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} color="#94a3b8" />
                  </InputAdornment>
                ),
                sx: { borderRadius: '8px', bgcolor: '#ffffff', mb: 2 }
              }
            }}
          />

          {/* Grid of Bank Cards with Official Logos */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 1.5,
              maxHeight: 460,
              overflowY: 'auto',
              p: 0.5
            }}
          >
            {filteredBanks.map(bank => {
              const isSelected = selectedBank.id === bank.id;
              return (
                <Paper
                  key={bank.id}
                  variant="outlined"
                  onClick={() => {
                    setSelectedBank(bank);
                    handleOpenBank(bank);
                  }}
                  sx={{
                    p: 1.5,
                    borderRadius: '8px',
                    bgcolor: isSelected ? 'rgba(32, 112, 91, 0.05)' : '#ffffff',
                    border: '1px solid',
                    borderColor: isSelected ? '#20705B' : '#e2e8f0',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      borderColor: '#20705B',
                      transform: 'translateY(-1px)',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
                    }
                  }}
                >
                  <Box
                    component="img"
                    src={bank.logo}
                    alt={bank.shortName}
                    sx={{
                      width: 40,
                      height: 40,
                      objectFit: 'contain',
                      borderRadius: '8px',
                      bgcolor: '#ffffff',
                      p: 0.5,
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                    }}
                    onError={(e: any) => {
                      e.target.style.display = 'none';
                    }}
                  />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                      variant="subtitle2"
                      sx={{
                        fontWeight: 600,
                        color: '#0f172a',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                    >
                      {bank.shortName}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{
                        color: '#64748b',
                        display: 'block',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        fontSize: 11
                      }}
                    >
                      {bank.name}
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    variant="text"
                    sx={{
                      minWidth: 40,
                      fontWeight: 600,
                      color: bank.brandColor || '#20705B',
                      fontSize: 12,
                      textTransform: 'none',
                      p: 0.5
                    }}
                  >
                    Mở
                  </Button>
                </Paper>
              );
            })}
          </Box>
        </Box>

        {/* Fallback QR Modal Button (For desktop users who want to scan from phone) */}
        {qrDataUrl && (
          <Box sx={{ textAlign: 'center', mt: 3, pt: 2, borderTop: '1px solid #e2e8f0' }}>
            <Button
              variant="text"
              size="small"
              startIcon={<QrCode size={16} />}
              onClick={() => setShowQrModal(!showQrModal)}
              sx={{ color: '#64748b', fontWeight: 600, textTransform: 'none' }}
            >
              {showQrModal ? 'Ẩn mã QR' : 'Hiển thị mã QR để quét bằng thiết bị khác'}
            </Button>

            {showQrModal && (
              <Box sx={{ mt: 2, p: 2, bgcolor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'inline-block' }}>
                <Box component="img" src={qrDataUrl} alt="QR Code" sx={{ width: 180, height: 180, display: 'block', mx: 'auto' }} />
                <Typography variant="caption" sx={{ display: 'block', mt: 1, color: '#64748b' }}>
                  Quét bằng Camera điện thoại hoặc Zalo để mở trang này
                </Typography>
              </Box>
            )}
          </Box>
        )}
      </Container>

      {/* Global Toast */}
      <Snackbar
        open={Boolean(toastMsg)}
        autoHideDuration={3000}
        onClose={() => setToastMsg(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setToastMsg(null)}
          severity="success"
          sx={{ width: '100%', fontWeight: 600, borderRadius: '8px', boxShadow: 3 }}
        >
          {toastMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
