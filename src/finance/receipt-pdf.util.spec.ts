import { describe, expect, it } from 'vitest';
import { buildDebtReceiptPdfBuffer } from './receipt-pdf.util.js';

describe('buildDebtReceiptPdfBuffer', () => {
  it('generates a compact single-page PDF sized to content rather than a vast A4 sheet', async () => {
    const compactPdf = await buildDebtReceiptPdfBuffer({
      personOrEntity: 'Grandma',
      whatsappNumber: '+919544008390',
      direction: 'OWED',
      paidNow: 2000,
      totalAmount: 40000,
      paidTotal: 2000,
      remaining: 38000,
      status: 'ACTIVE',
      currencySymbol: '₹',
      payerName: 'Mohammed',
      vaultName: 'Personal Vault',
      date: '2026-12-14',
      receiptRef: 'AV-DEBT-20261214-0001',
      transactionId: '434918273645',
      paymentMethod: 'UPI',
      paymentApp: 'Google Pay',
    });

    const text = compactPdf.toString('latin1');
    expect(text.startsWith('%PDF-')).toBe(true);
    // Single page (/Count 1)
    expect(text).toMatch(/\/Count\s+1\b/);
    // MediaBox height is content-sized (~350-450pt), well below A4's 841.89pt
    const mediaBoxMatch = text.match(/\/MediaBox\s*\[\s*0\s+0\s+560\s+(\d+(?:\.\d+)?)\s*\]/);
    expect(mediaBoxMatch).not.toBeNull();
    const pageHeight = Number(mediaBoxMatch?.[1]);
    expect(pageHeight).toBeGreaterThan(300);
    expect(pageHeight).toBeLessThan(550);
  });
});
