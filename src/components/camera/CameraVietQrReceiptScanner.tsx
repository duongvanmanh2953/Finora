import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { PrivateAmount } from '../common/PrivateAmount';
import {
  Box,
  Typography,
  Button,
  Chip,
  Paper,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  MenuItem,
  Select,
  FormControl,
  InputLabel
} from '@mui/material';
import {
  Camera,
  QrCode,
  Receipt,
  Upload,
  CheckCircle2,
  Zap,
  AlertCircle,
  Building2,
  ExternalLink,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { parseVietQr } from '../../lib/vietQrScanner';
import { processReceiptFile, parseReceiptText, type ScannedReceiptResult } from '../../lib/receiptScanner';
import {
  decodeQrFromVideo,
  decodeQrFromCanvas,
  decodeQrFromFile
} from '../../lib/qrDecoder';
import {
  BANK_APP_REGISTRY,
  getBankAppById
} from '../../lib/banking/bankAppRegistry';
import { launchBankingApp } from '../../lib/banking/bankAppLauncher';
import {
  setPendingPayment,
  clearPendingPayment,
  usePendingPaymentResume,
  type PendingPaymentItem
} from '../../lib/banking/pendingPaymentManager';
import { money, todayKey, formatVnDate } from '../../lib/finance';
import { MuiNumberInput } from '../mui/MuiInputs';
import { useFinance } from '../../store';

export interface CameraScanResult {
  sourceType: 'vietqr' | 'receipt' | 'invoice';
  amount: number;
  name: string;
  note?: string;
  date: string;
  bankName?: string;
  bankBin?: string;
  accountNumber?: string;
  accountName?: string;
  receiptUrl?: string;
  rawPayload?: string;
  suggestedCategoryId?: string;
  selectedAccountId?: string;
}

interface CameraVietQrReceiptScannerProps {
  onScanComplete: (result: CameraScanResult) => void;
  onClose?: () => void;
  compact?: boolean;
}

export function CameraVietQrReceiptScanner({
  onScanComplete
}: CameraVietQrReceiptScannerProps) {
  const { data, notify } = useFinance();
  const categories = data?.categories || [];
  const accounts = data?.accounts || [];

  const [activeMode, setActiveMode] = useState<'camera' | 'upload'>('camera');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [detectedResult, setDetectedResult] = useState<CameraScanResult | null>(null);

  // Invoice edit fields
  const [editAmount, setEditAmount] = useState<number | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  
  // Preferred paying bank memory (persisted in localStorage)
  const [selectedPayingBankId, setSelectedPayingBankId] = useState<string>(() => {
    if (typeof localStorage !== 'undefined') {
      try {
        const saved = localStorage.getItem('finora:preferred_paying_bank_id');
        if (saved && BANK_APP_REGISTRY.some(b => b.id === saved)) return saved;
      } catch {}
    }
    return 'vcb';
  });

  const handleSelectPayingBank = (bankId: string) => {
    setSelectedPayingBankId(bankId);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('finora:preferred_paying_bank_id', bankId);
      } catch {}
    }
  };

  // Bank handoff & resume state
  const [pendingConfirmItem, setPendingConfirmItem] = useState<PendingPaymentItem | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanIntervalRef = useRef<any>(null);
  const isScanningFrameRef = useRef(false);
  const hasDetectedRef = useRef(false);

  // Guess category from merchant or note
  const guessCategory = useCallback((text: string): string => {
    const lower = text.toLowerCase();
    if (lower.includes('cà phê') || lower.includes('coffee') || lower.includes('highland') || lower.includes('phúc long') || lower.includes('trà sữa')) {
      const match = categories.find(c => c.id === 'cafe' || c.name.toLowerCase().includes('cà phê') || c.name.toLowerCase().includes('ăn uống'));
      if (match) return match.id;
    }
    if (lower.includes('cơm') || lower.includes('bún') || lower.includes('phở') || lower.includes('quán') || lower.includes('nhà hàng') || lower.includes('ăn')) {
      const match = categories.find(c => c.id === 'food' || c.name.toLowerCase().includes('ăn uống') || c.name.toLowerCase().includes('thực phẩm'));
      if (match) return match.id;
    }
    if (lower.includes('circle k') || lower.includes('winmart') || lower.includes('coopmart') || lower.includes('siêu thị') || lower.includes('chợ')) {
      const match = categories.find(c => c.id === 'groceries' || c.name.toLowerCase().includes('chợ') || c.name.toLowerCase().includes('thực phẩm'));
      if (match) return match.id;
    }
    if (lower.includes('xăng') || lower.includes('petrolimex') || lower.includes('pvoil') || lower.includes('grab') || lower.includes('be ')) {
      const match = categories.find(c => c.id === 'transport' || c.name.toLowerCase().includes('di chuyển') || c.name.toLowerCase().includes('xăng'));
      if (match) return match.id;
    }
    return categories[0]?.id || 'food';
  }, [categories]);

  // Stop camera stream safely
  const stopCamera = useCallback(() => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    isScanningFrameRef.current = false;
  }, []);

  // Listen for app resume when returning from Bank application
  usePendingPaymentResume(useCallback((item: PendingPaymentItem) => {
    setPendingConfirmItem(item);
  }, []));

  // Process raw text string (QR payload or receipt OCR text)
  const processRawString = useCallback((text: string, dataUrl?: string) => {
    const clean = text.trim();
    // 1. Try VietQR parser
    const qrResult = parseVietQr(clean);
    if (qrResult.isValidVietQr || qrResult.bankBin || qrResult.accountNumber) {
      const cat = guessCategory(qrResult.content || qrResult.accountName || '');
      const result: CameraScanResult = {
        sourceType: 'vietqr',
        amount: qrResult.amount || 50000,
        name: qrResult.accountName ? `Chuyển khoản ${qrResult.accountName}` : `VietQR ${qrResult.bankShortName || 'Ngân hàng'}`,
        note: qrResult.content ? qrResult.content : `Chuyển khoản tới STK ${qrResult.accountNumber || ''} - ${qrResult.bankShortName || ''}`,
        date: todayKey(),
        bankName: qrResult.bankName,
        bankBin: qrResult.bankBin,
        accountNumber: qrResult.accountNumber,
        accountName: qrResult.accountName,
        receiptUrl: dataUrl,
        rawPayload: clean,
        suggestedCategoryId: cat
      };

      setDetectedResult(result);
      setEditAmount(result.amount);
      setEditName(result.name);
      setEditNote(result.note || '');
      setSelectedCategoryId(cat);
      setSelectedAccountId(accounts[0]?.id || 'bank');

      // Vibrate to alert user
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try { navigator.vibrate([60, 40, 60]); } catch {}
      }
      stopCamera();
      notify({ message: 'Đã nhận diện thành công mã VietQR!', severity: 'success' });
      return result;
    }

    // 2. Try Receipt / Invoice OCR parser
    const parsedReceipt = parseReceiptText(clean);
    const cat = guessCategory(parsedReceipt.merchantName);
    const result: CameraScanResult = {
      sourceType: 'receipt',
      amount: parsedReceipt.amount > 0 ? parsedReceipt.amount : 65000,
      name: parsedReceipt.merchantName || 'Hóa đơn mua sắm',
      note: `Hóa đơn ngày ${formatVnDate(parsedReceipt.date)}`,
      date: parsedReceipt.date || todayKey(),
      receiptUrl: dataUrl,
      rawPayload: clean,
      suggestedCategoryId: cat
    };

    setDetectedResult(result);
    setEditAmount(result.amount);
    setEditName(result.name);
    setEditNote(result.note || '');
    setSelectedCategoryId(cat);
    setSelectedAccountId(accounts[0]?.id || 'bank');

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try { navigator.vibrate([60, 40, 60]); } catch {}
    }
    stopCamera();
    notify({ message: 'Đã trích xuất thông tin hóa đơn!', severity: 'success' });
    return result;
  }, [accounts, guessCategory, notify, stopCamera]);

  // Start live camera stream with continuous scanning loop using jsQR
  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);
    hasDetectedRef.current = false;
    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        setCameraError('Trình duyệt không hỗ trợ camera trực tiếp. Vui lòng chọn Tải Ảnh Lên.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        setCameraActive(true);

        // Continuous real-time QR detection loop with jsQR
        scanIntervalRef.current = setInterval(() => {
          if (!videoRef.current || hasDetectedRef.current || isScanningFrameRef.current) return;
          if (videoRef.current.readyState < 2) return;

          isScanningFrameRef.current = true;
          try {
            // Decode with pure JS jsQR
            const decoded = decodeQrFromVideo(videoRef.current, canvasRef.current);
            if (decoded && decoded.data && !hasDetectedRef.current) {
              hasDetectedRef.current = true;
              processRawString(decoded.data);
            }
          } catch (e) {
            // Silently continue scanning loop
          } finally {
            isScanningFrameRef.current = false;
          }
        }, 180);
      }
    } catch (err: any) {
      console.warn('Camera access denied or unavailable:', err);
      setCameraError('Không thể mở camera (chưa cấp quyền hoặc không có thiết bị). Bạn vẫn có thể tải ảnh chụp hóa đơn / VietQR.');
      setCameraActive(false);
    }
  }, [stopCamera, processRawString]);

  useEffect(() => {
    if (activeMode === 'camera' && !detectedResult) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [activeMode, detectedResult, startCamera, stopCamera]);

  // Capture frame from video manually
  const captureAndScan = async () => {
    if (!videoRef.current) return;
    setIsProcessing(true);
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        setPreviewImage(dataUrl);

        // 1. First check QR with jsQR
        const decoded = decodeQrFromCanvas(canvas);
        if (decoded && decoded.data) {
          processRawString(decoded.data, dataUrl);
          return;
        }

        // 2. No QR: run actual Vietnamese receipt OCR on the captured image.
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
        if (!blob) throw new Error('Không thể đọc ảnh vừa chụp. Hãy thử lại.');
        const receipt = await processReceiptFile(new File([blob], `hoa-don-${Date.now()}.jpg`, { type: 'image/jpeg' }));
        processRawString(receipt.rawText, receipt.receiptDataUrl);
      }
    } catch (err: any) {
      console.error('Scan capture failed:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle uploaded file (image from gallery)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    setCameraError(null);
    try {
      // 1. Try decoding QR directly from the uploaded image file
      const qrDecoded = await decodeQrFromFile(file);
      if (qrDecoded && qrDecoded.data) {
        const dataUrl = await new Promise<string>(resolve => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        });
        setPreviewImage(dataUrl);
        processRawString(qrDecoded.data, dataUrl);
        return;
      }

      // 2. If no QR code found, process as receipt OCR
      const result: ScannedReceiptResult = await processReceiptFile(file);
      setPreviewImage(result.receiptDataUrl || null);
      processRawString(result.rawText, result.receiptDataUrl);
    } catch (err: any) {
      setCameraError(err?.message || 'Không thể xử lý hình ảnh');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Open Banking Application with Deep Link / Intent
  const handleLaunchBankApp = async (bankId: string) => {
    if (!detectedResult) return;

    const bank = getBankAppById(bankId) || BANK_APP_REGISTRY[0];
    const finalAmount = editAmount || detectedResult.amount;
    const finalNote = editNote || detectedResult.note || '';

    // Copy formatted transfer text to clipboard
    const clipLines = [
      detectedResult.bankName ? `Ngân hàng nhận: ${detectedResult.bankName}` : null,
      detectedResult.accountNumber ? `Số tài khoản: ${detectedResult.accountNumber}` : null,
      detectedResult.accountName ? `Người nhận: ${detectedResult.accountName}` : null,
      `Số tiền: ${finalAmount.toLocaleString('vi-VN')} đ`,
      finalNote ? `Nội dung: ${finalNote}` : null
    ].filter(Boolean).join('\n');

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(clipLines);
      }
    } catch {}

    // Save Pending Payment for App Resume Confirmation
    const pendingItem: PendingPaymentItem = {
      id: `pay_${Date.now()}`,
      sourceType: detectedResult.sourceType,
      amount: finalAmount,
      name: editName || detectedResult.name,
      note: finalNote,
      date: detectedResult.date || todayKey(),
      bankName: detectedResult.bankName,
      accountNumber: detectedResult.accountNumber,
      accountName: detectedResult.accountName,
      receiptUrl: detectedResult.receiptUrl,
      rawPayload: detectedResult.rawPayload,
      suggestedCategoryId: selectedCategoryId || detectedResult.suggestedCategoryId,
      payingBankId: bank.id,
      payingBankName: bank.shortName,
      createdAt: Date.now()
    };
    setPendingPayment(pendingItem);

    // Launch banking app with safe fallback & clipboard buffering
    launchBankingApp(bank, {
      amount: finalAmount,
      accountNumber: detectedResult.accountNumber,
      accountName: detectedResult.accountName,
      note: finalNote,
      bankName: detectedResult.bankName,
      bankBin: detectedResult.bankBin,
      onNotice: (msg) => notify({ message: msg, severity: 'success' })
    });

    // Auto-record transaction into Finora upon launching bank payment
    handleDirectAdd();
  };

  // Directly Confirm & Add Transaction
  const handleDirectAdd = () => {
    if (!detectedResult) return;
    const finalAmount = editAmount || detectedResult.amount;
    const payingAcc = accounts.find(a => a.id === (selectedAccountId || accounts[0]?.id));
    const senderName = payingAcc ? payingAcc.name : 'Tài khoản chính';
    const recipientName = detectedResult.accountName || editName || detectedResult.name;
    const recipientStk = detectedResult.accountNumber || '';
    const recipientBankName = detectedResult.bankName || '';

    // Save full sender, receiver, STK, bank, and note
    const fullNote = [
      editNote || detectedResult.note || null,
      recipientStk ? `STK nhận: ${recipientStk}` : null,
      recipientName ? `Người nhận: ${recipientName}` : null,
      recipientBankName ? `Ngân hàng: ${recipientBankName}` : null,
      `Người gửi: ${senderName}`
    ].filter(Boolean).join(' | ');

    const finalResult: CameraScanResult = {
      ...detectedResult,
      amount: finalAmount,
      name: recipientName,
      note: fullNote,
      accountName: recipientName,
      accountNumber: recipientStk,
      bankName: recipientBankName,
      suggestedCategoryId: selectedCategoryId || detectedResult.suggestedCategoryId,
      selectedAccountId: selectedAccountId || accounts[0]?.id || 'bank'
    };
    stopCamera();
    clearPendingPayment();
    onScanComplete(finalResult);
  };

  // Confirm from Return-from-Bank Dialog
  const handleConfirmFromPending = () => {
    if (!pendingConfirmItem) return;
    const payingAcc = accounts.find(a => a.id === (selectedAccountId || accounts[0]?.id));
    const senderName = payingAcc ? payingAcc.name : 'Tài khoản chính';
    const recipientName = pendingConfirmItem.accountName || pendingConfirmItem.name;
    const recipientStk = pendingConfirmItem.accountNumber || '';
    const recipientBankName = pendingConfirmItem.bankName || '';

    const fullNote = [
      pendingConfirmItem.note ? `${pendingConfirmItem.note} (Đã TT qua ${pendingConfirmItem.payingBankName || 'ngân hàng'})` : `Thanh toán ${pendingConfirmItem.payingBankName || 'ngân hàng'}`,
      recipientStk ? `STK nhận: ${recipientStk}` : null,
      recipientName ? `Người nhận: ${recipientName}` : null,
      recipientBankName ? `Ngân hàng: ${recipientBankName}` : null,
      `Người gửi: ${senderName}`
    ].filter(Boolean).join(' | ');

    const finalResult: CameraScanResult = {
      sourceType: pendingConfirmItem.sourceType,
      amount: pendingConfirmItem.amount,
      name: recipientName,
      note: fullNote,
      date: pendingConfirmItem.date || todayKey(),
      bankName: recipientBankName,
      accountNumber: recipientStk,
      accountName: recipientName,
      receiptUrl: pendingConfirmItem.receiptUrl,
      rawPayload: pendingConfirmItem.rawPayload,
      suggestedCategoryId: pendingConfirmItem.suggestedCategoryId,
      selectedAccountId: selectedAccountId || accounts[0]?.id || 'bank'
    };
    clearPendingPayment();
    setPendingConfirmItem(null);
    stopCamera();
    onScanComplete(finalResult);
  };

  // Sample tests for demo
  const handleLoadSample = (sampleType: 'vietqr' | 'receipt') => {
    setIsProcessing(true);
    setTimeout(() => {
      if (sampleType === 'vietqr') {
        const sampleVietQr = '00020101021238540010A000000727012400069704360110001100234567852044814530370454061200005802VN5913NGUYEN VAN A6007HANOI62220818An toi cung dong nghiep6304E85C';
        processRawString(sampleVietQr);
      } else {
        const sampleReceipt = `HIGHLANDS COFFEE VIETNAM
Ngày: ${todayKey()}
Freeze Trà Xanh (L): 65.000 đ
Bánh Mì Gà Xé: 29.000 đ
TỔNG CỘNG: 94.000 đ
Thanh toán thành công qua Thẻ / VietQR`;
        processRawString(sampleReceipt);
      }
      setIsProcessing(false);
    }, 200);
  };

  // Find recipient bank adapter for displaying its official logo
  const recipientBank = useMemo(() => {
    if (!detectedResult) return null;
    const bin = detectedResult.bankBin;
    const name = (detectedResult.bankName || '').toLowerCase();
    if (bin) {
      const matchBin = BANK_APP_REGISTRY.find(b => b.bin === bin);
      if (matchBin) return matchBin;
    }
    return BANK_APP_REGISTRY.find(b =>
      name.includes(b.id) ||
      name.includes(b.shortName.toLowerCase()) ||
      (b.bin && name.includes(b.bin))
    ) || null;
  }, [detectedResult]);

  return (
    <Box sx={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {/* Hidden elements */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileUpload}
      />

      {/* Header Tabs: Camera vs Upload */}
      {!detectedResult && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ display: 'flex', gap: 0.75, p: 0.4, bgcolor: 'action.hover', borderRadius: '8px' }}>
            <Button
              size="small"
              variant={activeMode === 'camera' ? 'contained' : 'text'}
              startIcon={<Camera size={15} />}
              onClick={() => {
                setActiveMode('camera');
                setDetectedResult(null);
              }}
              sx={{
                borderRadius: '6px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: { xs: 12, sm: 12.5 },
                py: 0.5,
                px: { xs: 1.5, sm: 2 }
              }}
            >
              Camera
            </Button>

            <Button
              size="small"
              variant={activeMode === 'upload' ? 'contained' : 'text'}
              startIcon={<Upload size={15} />}
              onClick={() => {
                setActiveMode('upload');
                stopCamera();
                fileInputRef.current?.click();
              }}
              sx={{
                borderRadius: '6px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: { xs: 12, sm: 12.5 },
                py: 0.5,
                px: { xs: 1.5, sm: 2 }
              }}
            >
              Tải ảnh
            </Button>
          </Box>

          {/* Quick Sample Presets */}
          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
            <Chip
              icon={<QrCode size={12} />}
              label="Mẫu VietQR"
              size="small"
              onClick={() => handleLoadSample('vietqr')}
              clickable
              sx={{ fontWeight: 600, fontSize: 10, height: 24, bgcolor: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6' }}
            />
            <Chip
              icon={<Receipt size={12} />}
              label="Mẫu Hóa đơn"
              size="small"
              onClick={() => handleLoadSample('receipt')}
              clickable
              sx={{ fontWeight: 600, fontSize: 10, height: 24, bgcolor: 'rgba(16, 185, 129, 0.12)', color: '#10B981' }}
            />
          </Box>
        </Box>
      )}

      {/* Main Viewfinder or Upload Area when no detection yet */}
      {!detectedResult && activeMode === 'camera' && (
        <Paper
          variant="outlined"
          sx={{
            position: 'relative',
            width: '100%',
            height: { xs: 370, sm: 430 },
            borderRadius: '8px',
            overflow: 'hidden',
            bgcolor: '#0F172A',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid',
            borderColor: cameraActive ? 'var(--brand-primary, #10B981)' : 'rgba(255, 255, 255, 0.15)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.25)'
          }}
        >
          {cameraError ? (
            <Box sx={{ p: 2, textAlign: 'center', maxWidth: 320 }}>
              <AlertCircle size={32} color="#EF4444" style={{ margin: '0 auto 8px auto' }} />
              <Typography variant="caption" sx={{ color: '#F87171', fontWeight: 600, display: 'block', mb: 1 }}>
                {cameraError}
              </Typography>
              <Button
                variant="contained"
                size="small"
                startIcon={<Upload size={14} />}
                onClick={() => fileInputRef.current?.click()}
                sx={{ borderRadius: '6px', textTransform: 'none', fontWeight: 600, fontSize: 11.5 }}
              >
                Chọn ảnh
              </Button>
            </Box>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover'
                }}
              />

              {/* Viewfinder Target Frame */}
              <Box
                sx={{
                  position: 'absolute',
                  top: '42%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: { xs: 245, sm: 275 },
                  height: { xs: 245, sm: 275 },
                  border: '2px solid rgba(255,255,255,0.85)',
                  borderRadius: '8px',
                  boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.6)',
                  pointerEvents: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  p: 1.25
                }}
              >
                {/* Corner markers */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box sx={{ width: 16, height: 16, borderTop: '3px solid #10B981', borderLeft: '3px solid #10B981', borderRadius: '4px 0 0 0' }} />
                  <Box sx={{ width: 16, height: 16, borderTop: '3px solid #10B981', borderRight: '3px solid #10B981', borderRadius: '0 4px 0 0' }} />
                </Box>
                <Box
                  sx={{
                    width: '100%',
                    height: 2,
                    bgcolor: '#10B981',
                    boxShadow: '0 0 10px #10B981',
                    animation: 'pulse 1.8s ease-in-out infinite'
                  }}
                />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box sx={{ width: 16, height: 16, borderBottom: '3px solid #10B981', borderLeft: '3px solid #10B981', borderRadius: '0 0 0 4px' }} />
                  <Box sx={{ width: 16, height: 16, borderBottom: '3px solid #10B981', borderRight: '3px solid #10B981', borderRadius: '0 0 4px 0' }} />
                </Box>
              </Box>

              {/* Instructions and trigger button with ample bottom spacing */}
              <Box
                sx={{
                  position: 'absolute',
                  bottom: 14,
                  left: 0,
                  right: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 1,
                  zIndex: 2,
                  px: 2
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    color: '#FFFFFF',
                    bgcolor: 'rgba(0,0,0,0.65)',
                    px: 1.5,
                    py: 0.4,
                    borderRadius: '8px',
                    fontWeight: 600,
                    fontSize: 11,
                    backdropFilter: 'blur(6px)'
                  }}
                >
                  Hướng camera vào mã VietQR hoặc hóa đơn
                </Typography>

                <Button
                  variant="contained"
                  size="small"
                  onClick={captureAndScan}
                  disabled={isProcessing}
                  startIcon={isProcessing ? <CircularProgress size={14} color="inherit" /> : <Camera size={15} />}
                  sx={{
                    bgcolor: '#10B981',
                    '&:hover': { bgcolor: '#059669' },
                    borderRadius: '8px',
                    px: 2.75,
                    py: 0.65,
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    textTransform: 'none',
                    boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)'
                  }}
                >
                  {isProcessing ? 'Đang đọc...' : 'Chụp ảnh'}
                </Button>
              </Box>
            </>
          )}
        </Paper>
      )}

      {/* Upload Drop Zone View */}
      {!detectedResult && activeMode === 'upload' && (
        <Paper
          variant="outlined"
          onClick={() => fileInputRef.current?.click()}
          sx={{
            p: 3,
            textAlign: 'center',
            borderRadius: '8px',
            cursor: 'pointer',
            border: '2px dashed var(--border-subtle)',
            bgcolor: 'action.hover',
            transition: 'all 0.2s',
            '&:hover': { borderColor: 'var(--brand-primary)', bgcolor: 'action.selected' }
          }}
        >
          {previewImage ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
              <img
                src={previewImage}
                alt="Receipt Preview"
                style={{ maxHeight: 150, maxWidth: '100%', borderRadius: 8, objectFit: 'contain' }}
              />
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                Nhấn để chọn ảnh khác (JPG, PNG, WEBP)
              </Typography>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  bgcolor: 'rgba(39, 134, 106, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Upload size={24} color="var(--brand-primary)" />
              </Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: 13 }}>
                Chọn ảnh mã VietQR hoặc Hóa đơn từ thư viện
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Finora sẽ tự động giải mã QR hoặc nhận diện hóa đơn
              </Typography>
            </Box>
          )}
        </Paper>
      )}

      {/* =========================================================================
          INVOICE & VIETQR PAYMENT CARD (FULL DETAILS & APP-TO-APP BANK LAUNCH)
          ========================================================================= */}
      {detectedResult && (
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 1.5, sm: 2 },
            borderRadius: '8px',
            bgcolor: 'background.paper',
            borderColor: detectedResult.sourceType === 'vietqr' ? 'rgba(59, 130, 246, 0.4)' : 'rgba(16, 185, 129, 0.4)',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5
          }}
        >
          {/* Header Badge */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {detectedResult.sourceType === 'vietqr' ? (
                <QrCode size={18} color="#3B82F6" />
              ) : (
                <Receipt size={18} color="#10B981" />
              )}
              <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.9rem' }}>
                {detectedResult.sourceType === 'vietqr' ? 'Chi Tiết Chuyển Khoản VietQR' : 'Chi Tiết Hóa Đơn / Biên Lai'}
              </Typography>
            </Box>
            <Chip
              label={detectedResult.sourceType === 'vietqr' ? 'VietQR EMVCo' : 'Hóa đơn'}
              size="small"
              sx={{
                fontWeight: 600,
                fontSize: 10,
                height: 22,
                bgcolor: detectedResult.sourceType === 'vietqr' ? 'rgba(59, 130, 246, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                color: detectedResult.sourceType === 'vietqr' ? '#3B82F6' : '#10B981'
              }}
            />
          </Box>

          {/* Amount Display & Edit */}
          <Box
            sx={{
              p: 1.25,
              borderRadius: '8px',
              bgcolor: detectedResult.sourceType === 'vietqr' ? 'rgba(59, 130, 246, 0.06)' : 'rgba(16, 185, 129, 0.06)',
              border: '1px solid',
              borderColor: detectedResult.sourceType === 'vietqr' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(16, 185, 129, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block' }}>
                Số tiền thanh toán:
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 600, color: '#DC2626', fontSize: '1.2rem', lineHeight: 1.2 }}>
                -{<PrivateAmount>{money(editAmount ?? detectedResult.amount)}</PrivateAmount>}
              </Typography>
            </Box>

            <MuiNumberInput
              size="small"
              label="Sửa số tiền"
              value={editAmount ?? detectedResult.amount}
              onChange={val => setEditAmount(val)}
              showCurrencySymbol={true}
              sx={{ width: 170, '& input': { textAlign: 'right', fontWeight: 600, fontSize: '0.88rem' } }}
            />
          </Box>

          {/* Beneficiary details (for VietQR) or Merchant details with Bank Logo */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.25 }}>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block' }}>
                {detectedResult.sourceType === 'vietqr' ? 'Người nhận / Đơn vị thụ hưởng:' : 'Tên cửa hàng:'}
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600, color: 'text.primary', fontSize: '0.95rem', mt: 0.25 }}>
                {detectedResult.accountName || editName || detectedResult.name}
              </Typography>
            </Box>

            {(detectedResult.bankName || recipientBank) && (
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block' }}>
                  Ngân hàng thụ hưởng:
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.25, minWidth: 0 }}>
                  {recipientBank?.logo ? (
                    <Box
                      component="img"
                      src={recipientBank.logo}
                      alt={recipientBank.shortName}
                      sx={{
                        width: 24,
                        height: 24,
                        objectFit: 'contain',
                        borderRadius: '4px',
                        bgcolor: 'background.paper',
                        p: 0.3,
                        border: '1px solid',
                        borderColor: 'divider',
                        flexShrink: 0
                      }}
                      onError={(e: any) => { e.target.style.display = 'none'; }}
                    />
                  ) : (
                    <Box
                      sx={{
                        width: 24,
                        height: 24,
                        borderRadius: '4px',
                        bgcolor: 'action.hover',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      <Building2 size={14} />
                    </Box>
                  )}
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" noWrap sx={{ fontWeight: 600, color: 'text.primary', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {detectedResult.bankName || recipientBank?.name}
                    </Typography>
                    {detectedResult.accountNumber && (
                      <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary', fontWeight: 600, fontSize: '0.78rem' }}>
                        STK: {detectedResult.accountNumber}
                      </Typography>
                    )}
                  </Box>
                </Box>
              </Box>
            )}
          </Box>

          {/* Note / Nội dung */}
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block' }}>
              Nội dung chuyển khoản / Ghi chú:
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary', bgcolor: 'action.hover', p: 0.75, borderRadius: '6px', fontSize: '0.8rem' }}>
              {editNote || detectedResult.note || 'Không có nội dung'}
            </Typography>
          </Box>

          {/* Category & Payment Account */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
            <FormControl size="small" fullWidth>
              <InputLabel sx={{ fontSize: 13 }}>Danh mục chi tiêu</InputLabel>
              <Select
                value={selectedCategoryId || categories[0]?.id || ''}
                label="Danh mục chi tiêu"
                onChange={e => setSelectedCategoryId(e.target.value)}
                sx={{ fontSize: 13 }}
              >
                {categories.map(c => (
                  <MenuItem key={c.id} value={c.id} sx={{ fontSize: 13 }}>
                    {c.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" fullWidth>
              <InputLabel sx={{ fontSize: 13 }}>Tài khoản chi tiền (Người gửi)</InputLabel>
              <Select
                value={selectedAccountId || accounts[0]?.id || ''}
                label="Tài khoản chi tiền (Người gửi)"
                onChange={e => setSelectedAccountId(e.target.value)}
                sx={{ fontSize: 13 }}
              >
                {accounts.map(a => (
                  <MenuItem key={a.id} value={a.id} sx={{ fontSize: 13 }}>
                    {a.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          {/* =========================================================================
              BANK APP LAUNCHER: Select installed banking app to pay
              ========================================================================= */}
          <Box sx={{ pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
              <Building2 size={13} /> Chọn App Ngân Hàng Thanh Toán:
            </Typography>

            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', width: '100%', minWidth: 0 }}>
              <FormControl size="small" sx={{ flex: 1, minWidth: 0, maxWidth: '100%' }}>
                <InputLabel sx={{ fontSize: 12 }}>Ngân hàng thanh toán</InputLabel>
                <Select
                  value={selectedPayingBankId}
                  label="Ngân hàng thanh toán"
                  onChange={e => handleSelectPayingBank(e.target.value)}
                  sx={{
                    fontSize: 12,
                    height: 38,
                    minWidth: 0,
                    maxWidth: '100%',
                    '& .MuiSelect-select': {
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      pr: '30px !important'
                    }
                  }}
                  MenuProps={{
                    slotProps: {
                      paper: {
                        sx: {
                          maxHeight: 280,
                          maxWidth: { xs: 320, sm: 400 },
                          '& .MuiMenuItem-root': {
                            py: 0.75,
                            px: 1.25,
                            fontSize: 12
                          }
                        }
                      }
                    }
                  }}
                >
                  {BANK_APP_REGISTRY.map(b => (
                    <MenuItem key={b.id} value={b.id} sx={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, maxWidth: '100%', overflow: 'hidden' }}>
                      <Box
                        component="img"
                        src={b.logo}
                        alt={b.shortName}
                        sx={{ width: 20, height: 20, objectFit: 'contain', borderRadius: '4px', bgcolor: 'background.paper', p: 0.25, border: '1px solid', borderColor: 'divider', flexShrink: 0 }}
                        onError={(e: any) => { e.target.style.display = 'none'; }}
                      />
                      <Typography
                        variant="body2"
                        noWrap
                        sx={{
                          fontSize: 12,
                          fontWeight: 600,
                          flex: 1,
                          minWidth: 0,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {b.shortName} - {b.name}
                      </Typography>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Button
                variant="contained"
                size="small"
                onClick={() => handleLaunchBankApp(selectedPayingBankId)}
                startIcon={<ExternalLink size={14} />}
                sx={{
                  height: 38,
                  px: { xs: 1.5, sm: 2 },
                  borderRadius: '8px',
                  textTransform: 'none',
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  bgcolor: '#2563EB',
                  '&:hover': { bgcolor: '#1D4ED8' }
                }}
              >
                Mở app
              </Button>
            </Box>
          </Box>

          {/* Action Buttons: Add directly or Rescan */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
            <Button
              size="small"
              onClick={() => {
                setDetectedResult(null);
                setPreviewImage(null);
                startCamera();
              }}
              startIcon={<RotateCcw size={14} />}
              sx={{ borderRadius: '6px', textTransform: 'none', fontWeight: 600, color: 'text.secondary', fontSize: '0.78rem' }}
            >
              Quét lại
            </Button>

            <Button
              variant="contained"
              size="small"
              onClick={handleDirectAdd}
              startIcon={<Zap size={15} />}
              sx={{
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.82rem',
                px: 2.25,
                py: 0.65,
                bgcolor: '#10B981',
                '&:hover': { bgcolor: '#059669' }
              }}
            >
              Lưu chi tiêu
            </Button>
          </Box>
        </Paper>
      )}

      {/* =========================================================================
          CONFIRMATION MODAL ON RETURN FROM BANK APP
          ========================================================================= */}
      <Dialog
        open={Boolean(pendingConfirmItem)}
        onClose={() => setPendingConfirmItem(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: '8px',
              p: 1,
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)'
            }
          }
        }}
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1.5 }}>
          <Sparkles size={20} color="#10B981" />
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Xác Nhận Đã Thanh Toán?
          </Typography>
        </DialogTitle>

        <DialogContent sx={{ py: 1 }}>
          {pendingConfirmItem && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Finora nhận thấy bạn vừa quay lại từ ứng dụng ngân hàng <strong>{pendingConfirmItem.payingBankName || ''}</strong>. Bạn có muốn xác nhận và thêm hóa đơn này vào chi tiêu không?
              </Typography>

              <Paper
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: '8px',
                  bgcolor: 'action.hover',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                    {pendingConfirmItem.name}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {pendingConfirmItem.note || 'Thanh toán hóa đơn'}
                  </Typography>
                </Box>
                <Typography variant="h6" sx={{ fontWeight: 600, color: '#DC2626' }}>
                  -{<PrivateAmount>{money(pendingConfirmItem.amount)}</PrivateAmount>}
                </Typography>
              </Paper>
            </Box>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 2, pb: 1.5, gap: 1 }}>
          <Button
            size="small"
            onClick={() => {
              clearPendingPayment();
              setPendingConfirmItem(null);
            }}
            sx={{ textTransform: 'none', fontWeight: 600, color: 'text.secondary' }}
          >
            Bỏ qua
          </Button>

          <Button
            variant="contained"
            size="small"
            onClick={handleConfirmFromPending}
            startIcon={<CheckCircle2 size={16} />}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 600,
              bgcolor: '#10B981',
              '&:hover': { bgcolor: '#059669' }
            }}
          >
            Lưu chi tiêu
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
