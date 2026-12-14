import { describe, expect, it } from 'vitest';
import { parseReceiptOcrText } from './receipt-analyzer.service.js';

describe('parseReceiptOcrText', () => {
  it('extracts amount, transaction ID, app, date, and payee from GPay UPI receipt text', () => {
    const sample = `
      Google Pay
      Paid to Grandma
      ₹2,000
      Completed • 14 Dec 2026
      UPI transaction ID: 434918273645
    `;

    const parsed = parseReceiptOcrText(sample);
    expect(parsed.amount).toBe(2000);
    expect(parsed.transactionId).toBe('434918273645');
    expect(parsed.paymentMethod).toBe('UPI');
    expect(parsed.paymentApp).toBe('Google Pay');
    expect(parsed.paymentDate).toBe('2026-12-14');
    expect(parsed.payeeName).toBe('Grandma');
  });

  it('extracts IMPS bank transfer details and UTR reference', () => {
    const sample = `
      HDFC Bank IMPS Transfer Successful
      Amount: INR 1,500.00
      UTR No: HDFC434911223344
      Date: 14/12/2026
    `;

    const parsed = parseReceiptOcrText(sample);
    expect(parsed.amount).toBe(1500);
    expect(parsed.transactionId).toBe('HDFC434911223344');
    expect(parsed.paymentMethod).toBe('BANK');
    expect(parsed.paymentApp).toBe('IMPS Bank Transfer');
    expect(parsed.paymentDate).toBe('2026-12-14');
  });
});
