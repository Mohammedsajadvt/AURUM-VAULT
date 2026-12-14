import PDFDocument from 'pdfkit';

export interface DebtReceiptPdfPaymentItem {
  date: string;
  amount: number;
  paidTotalAfter: number;
  remainingAfter: number;
  receiptRef: string;
  transactionId?: string;
  paymentMethod?: string;
  paymentApp?: string;
}

export interface DebtReceiptPdfParams {
  personOrEntity: string;
  whatsappNumber?: string;
  direction: 'OWED' | 'LENT';
  paidNow: number;
  totalAmount: number;
  paidTotal: number;
  remaining: number;
  status: 'ACTIVE' | 'SETTLED';
  currencySymbol: string;
  payerName: string;
  vaultName?: string;
  date: string;
  receiptRef: string;
  transactionId?: string;
  paymentMethod?: string;
  paymentApp?: string;
  proofImageDataUrl?: string;
  recentPayments?: DebtReceiptPdfPaymentItem[];
  isStatementOnly?: boolean;
}

function pdfCurrencyPrefix(symbol: string): string {
  if (!symbol || symbol === '₹') return 'Rs. ';
  if (symbol === '€') return 'EUR ';
  if (symbol === '£') return 'GBP ';
  return symbol;
}

function formatPdfMoney(amount: number, symbol: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(safe);
  return `${pdfCurrencyPrefix(symbol)}${formatted}`;
}

function parseProofImageBuffer(dataUrl?: string): Buffer | null {
  if (!dataUrl) return null;
  const match = dataUrl
    .trim()
    .match(/^data:image\/(?:png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match?.[1]) return null;
  const buf = Buffer.from(match[1], 'base64');
  return buf.byteLength > 0 ? buf : null;
}

/**
 * Generates an official Aurum Vault Debt Payment Receipt / Invoice PDF buffer
 * ready to be attached and sent directly as a WhatsApp document.
 */
export async function buildDebtReceiptPdfBuffer(
  params: DebtReceiptPdfParams,
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
      info: {
        Title: `Aurum Vault Invoice - ${params.receiptRef}`,
        Author: 'Aurum Vault Personal Finance',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width - 80; // 515pt printable width on A4
    const leftX = 40;
    const fmt = (v: number) => formatPdfMoney(v, params.currencySymbol);
    const pct = Math.min(
      100,
      Math.round((params.paidTotal / Math.max(1, params.totalAmount)) * 100),
    );
    const previousPaid = Math.max(0, params.paidTotal - params.paidNow);
    const modeLabel =
      params.paymentApp || params.paymentMethod || 'Manual Payment';

    // 1. Dark & Gold Header Banner
    doc.rect(leftX, 36, pageW, 76).fill('#09090b');
    doc.rect(leftX, 110, pageW, 3).fill('#d4af37');

    doc
      .fillColor('#d4af37')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text('AURUM VAULT', leftX + 18, 50);

    doc
      .fillColor('#e4e4e7')
      .font('Helvetica')
      .fontSize(9.5)
      .text(
        params.isStatementOnly
          ? 'OFFICIAL DEBT STATEMENT & BILL'
          : 'OFFICIAL DEBT PAYMENT RECEIPT',
        leftX + 18,
        72,
      );

    if (params.vaultName) {
      doc
        .fillColor('#a1a1aa')
        .fontSize(8.5)
        .text(params.vaultName, leftX + 18, 86);
    }

    // Header right metadata
    doc
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text(`Receipt No: ${params.receiptRef}`, leftX + pageW - 220, 50, {
        width: 202,
        align: 'right',
      });
    doc
      .fillColor('#d4d4d8')
      .font('Helvetica')
      .fontSize(9)
      .text(`Date: ${params.date}`, leftX + pageW - 220, 65, {
        width: 202,
        align: 'right',
      });
    doc
      .fillColor(params.status === 'SETTLED' ? '#34d399' : '#d4af37')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(
        params.status === 'SETTLED' ? 'STATUS: SETTLED IN FULL' : 'STATUS: ACTIVE',
        leftX + pageW - 220,
        82,
        { width: 202, align: 'right' },
      );

    // 2. Three Summary Cards (Paid By | Paid To | Amount Paid)
    let y = 128;
    const cardGap = 10;
    const cardW = (pageW - cardGap * 2) / 3;
    const cardH = 66;

    // Card 1: Payer / Receiver
    doc.roundedRect(leftX, y, cardW, cardH, 6).fillAndStroke('#fafafa', '#e4e4e7');
    doc
      .fillColor('#71717a')
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .text(
        params.direction === 'OWED' ? 'PAID BY' : 'RECEIVED BY',
        leftX + 10,
        y + 10,
      );
    doc
      .fillColor('#09090b')
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text(params.payerName, leftX + 10, y + 24, { width: cardW - 20 });
    doc
      .fillColor('#52525b')
      .font('Helvetica')
      .fontSize(8)
      .text('Aurum Vault Account', leftX + 10, y + 42, { width: cardW - 20 });

    // Card 2: Counterparty
    const c2X = leftX + cardW + cardGap;
    doc.roundedRect(c2X, y, cardW, cardH, 6).fillAndStroke('#fafafa', '#e4e4e7');
    doc
      .fillColor('#71717a')
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .text(
        params.direction === 'OWED' ? 'PAID TO' : 'PAID BY',
        c2X + 10,
        y + 10,
      );
    doc
      .fillColor('#09090b')
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text(params.personOrEntity, c2X + 10, y + 24, { width: cardW - 20 });
    doc
      .fillColor('#52525b')
      .font('Helvetica')
      .fontSize(8)
      .text(params.whatsappNumber || 'WhatsApp', c2X + 10, y + 42, {
        width: cardW - 20,
      });

    // Card 3: Amount Highlight
    const c3X = leftX + (cardW + cardGap) * 2;
    doc.roundedRect(c3X, y, cardW, cardH, 6).fillAndStroke('#fffbeb', '#d4af37');
    doc
      .fillColor('#92400e')
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .text(
        params.isStatementOnly ? 'REMAINING BALANCE' : 'AMOUNT PAID NOW',
        c3X + 10,
        y + 10,
      );
    doc
      .fillColor('#09090b')
      .font('Helvetica-Bold')
      .fontSize(13.5)
      .text(
        fmt(params.isStatementOnly ? params.remaining : params.paidNow),
        c3X + 10,
        y + 23,
        { width: cardW - 20 },
      );
    doc
      .fillColor('#78350f')
      .font('Helvetica')
      .fontSize(8)
      .text(modeLabel, c3X + 10, y + 43, { width: cardW - 20 });

    y += cardH + 18;

    // 3. Transaction & Bill Breakdown Table
    doc
      .fillColor('#09090b')
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text('BILL & TRANSACTION BREAKDOWN', leftX, y);
    y += 16;

    const rows: Array<[string, string, boolean?]> = [
      ['Transaction ID / UTR', params.transactionId || 'Not provided', true],
      ['Payment Mode / App', modeLabel],
      ['Total Debt Principal', fmt(params.totalAmount)],
      ...(params.paidNow > 0
        ? [
            ['Previously Paid', fmt(previousPaid)] as [string, string],
            [
              params.isStatementOnly
                ? 'Latest Installment Paid'
                : 'Current Payment Paid',
              fmt(params.paidNow),
              true,
            ] as [string, string, boolean],
          ]
        : []),
      [`Total Paid To Date (${pct}%)`, fmt(params.paidTotal)],
      ['Remaining Balance', fmt(params.remaining), true],
    ];

    const rowH = 22;
    for (let i = 0; i < rows.length; i++) {
      const [label, value, highlight] = rows[i];
      const bg = i % 2 === 0 ? '#ffffff' : '#f8fafc';
      doc.rect(leftX, y, pageW, rowH).fillAndStroke(bg, '#e4e4e7');
      doc
        .fillColor('#3f3f46')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(label, leftX + 10, y + 7, { width: 230 });
      doc
        .fillColor(highlight ? '#09090b' : '#18181b')
        .font(highlight ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(9)
        .text(value, leftX + 245, y + 7, {
          width: pageW - 255,
          align: 'right',
        });
      y += rowH;
    }

    // 4. Installment History Table (up to latest 5)
    const history = [...(params.recentPayments ?? [])].reverse().slice(0, 5);
    if (history.length > 0) {
      y += 18;
      doc
        .fillColor('#09090b')
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text('RECENT PAYMENT INSTALLMENTS', leftX, y);
      y += 15;

      // Table header
      doc.rect(leftX, y, pageW, 20).fill('#09090b');
      doc.fillColor('#d4af37').font('Helvetica-Bold').fontSize(7.5);
      doc.text('DATE', leftX + 8, y + 6, { width: 68 });
      doc.text('TRANSACTION ID / UTR', leftX + 80, y + 6, { width: 145 });
      doc.text('MODE', leftX + 230, y + 6, { width: 95 });
      doc.text('PAID', leftX + 330, y + 6, { width: 85, align: 'right' });
      doc.text('BALANCE LEFT', leftX + 420, y + 6, {
        width: 87,
        align: 'right',
      });
      y += 20;

      for (let i = 0; i < history.length; i++) {
        const item = history[i];
        const bg = i % 2 === 0 ? '#ffffff' : '#f8fafc';
        doc.rect(leftX, y, pageW, 20).fillAndStroke(bg, '#e4e4e7');
        doc.fillColor('#18181b').font('Helvetica').fontSize(8);
        doc.text(item.date, leftX + 8, y + 6, { width: 68 });
        doc.text(item.transactionId || item.receiptRef, leftX + 80, y + 6, {
          width: 145,
        });
        doc.text(
          item.paymentApp || item.paymentMethod || 'MANUAL',
          leftX + 230,
          y + 6,
          { width: 95 },
        );
        doc.font('Helvetica-Bold').text(fmt(item.amount), leftX + 330, y + 6, {
          width: 85,
          align: 'right',
        });
        doc
          .font('Helvetica')
          .text(fmt(item.remainingAfter), leftX + 420, y + 6, {
            width: 87,
            align: 'right',
          });
        y += 20;
      }
    }

    // 5. Attached UPI / Bank Proof Image (when present and fits on page)
    const proofBuffer = parseProofImageBuffer(params.proofImageDataUrl);
    if (proofBuffer && y < 650) {
      y += 16;
      doc
        .fillColor('#09090b')
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text('ATTACHED UPI / BANK PAYMENT PROOF', leftX, y);
      y += 14;
      const availH = Math.min(140, doc.page.height - y - 55);
      if (availH >= 60) {
        try {
          doc.image(proofBuffer, leftX, y, {
            fit: [220, availH],
          });
          y += availH + 8;
        } catch {
          // ignore unsupported image decode errors
        }
      }
    }

    // 6. Footer
    const footerY = doc.page.height - 46;
    doc
      .moveTo(leftX, footerY - 6)
      .lineTo(leftX + pageW, footerY - 6)
      .strokeColor('#e4e4e7')
      .stroke();
    doc
      .fillColor('#71717a')
      .font('Helvetica')
      .fontSize(8)
      .text(
        'Generated automatically by Aurum Vault Personal Finance',
        leftX,
        footerY,
      );
    doc.text(`Ref: ${params.receiptRef}`, leftX + pageW - 200, footerY, {
      width: 200,
      align: 'right',
    });

    doc.end();
  });
}
