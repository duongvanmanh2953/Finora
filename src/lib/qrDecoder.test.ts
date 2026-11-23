import { describe, it, expect } from 'vitest';
import { decodeQrFromImageData } from './qrDecoder';
import {
  setPendingPayment,
  getPendingPayment,
  clearPendingPayment,
  type PendingPaymentItem
} from './banking/pendingPaymentManager';

describe('QR Decoder Engine', () => {
  it('returns null on blank/empty image buffer', () => {
    // 50x50 empty buffer
    const dummyBuffer = new Uint8ClampedArray(50 * 50 * 4);
    const imgData = {
      data: dummyBuffer,
      width: 50,
      height: 50,
      colorSpace: 'srgb'
    } as ImageData;

    const result = decodeQrFromImageData(imgData);
    expect(result).toBeNull();
  });
});

describe('Pending Payment Manager', () => {
  it('stores, retrieves and clears pending payments with 30-min window', () => {
    const item: PendingPaymentItem = {
      id: 'test_pay_1',
      sourceType: 'vietqr',
      amount: 150000,
      name: 'Highlands Coffee',
      note: 'Thanh toan cafe',
      date: '2026-11-19',
      bankName: 'Vietcombank',
      accountNumber: '0011002345678',
      payingBankId: 'vcb',
      payingBankName: 'VCB Digibank',
      createdAt: Date.now()
    };

    setPendingPayment(item);
    const retrieved = getPendingPayment();
    expect(retrieved).not.toBeNull();
    expect(retrieved?.amount).toBe(150000);
    expect(retrieved?.name).toBe('Highlands Coffee');

    clearPendingPayment();
    expect(getPendingPayment()).toBeNull();
  });

  it('expires items older than 30 minutes', () => {
    const expiredItem: PendingPaymentItem = {
      id: 'test_pay_old',
      sourceType: 'receipt',
      amount: 50000,
      name: 'Circle K',
      date: '2026-11-19',
      createdAt: Date.now() - (35 * 60 * 1000) // 35 minutes ago
    };

    setPendingPayment(expiredItem);
    const retrieved = getPendingPayment();
    expect(retrieved).toBeNull();
  });
});
