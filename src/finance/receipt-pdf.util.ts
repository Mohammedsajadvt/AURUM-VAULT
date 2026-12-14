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
  dueDate?: string;
  note?: string;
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
 * Generates a content-sized Aurum Vault PDF invoice/receipt matching the
 * exact layout of the web Invoice PDF (no wasted blank page space).
 */
export async function buildDebtReceiptPdfBuffer(
  params: DebtReceiptPdfParams,
): Promise<Buffer> {
  const padX = 28;
  const pageWidth = 560;
  const contentW = pageWidth - padX * 2;
  const fmt = (v: number) => formatPdfMoney(v, params.currencySymbol);
  const pct = Math.min(
    100,
    Math.round((params.paidTotal / Math.max(1, params.totalAmount)) * 100),
  );
  const previousPaid = Math.max(0, params.paidTotal - params.paidNow);
  const modeLabel =
    params.paymentApp || params.paymentMethod || 'Manual Payment';

  const detailRows: Array<[string, string, boolean?]> = [
    [
      params.direction === 'OWED' ? 'Paid By' : 'Received By',
      `${params.payerName} (${params.vaultName || 'Personal Vault'})`,
    ],
    [
      params.direction === 'OWED' ? 'Counterparty (Paid To)' : 'Counterparty',
      params.personOrEntity,
    ],
    ...(params.whatsappNumber
      ? [['WhatsApp Number', params.whatsappNumber] as [string, string]]
      : []),
    ...(params.transactionId
      ? [
          ['Transaction ID / UTR', params.transactionId, true] as [
            string,
            string,
            boolean,
          ],
        ]
      : []),
    ...(params.paidNow > 0
      ? [
          ['Payment Mode', modeLabel] as [string, string],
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
    ...(params.dueDate
      ? [['Target Due Date', params.dueDate] as [string, string]]
      : []),
    ...(params.note ? [['Notes', params.note] as [string, string]] : []),
  ];

  const history = [...(params.recentPayments ?? [])].reverse().slice(0, 6);
  const proofBuffer = parseProofImageBuffer(params.proofImageDataUrl);

  // Compute exact content height so the PDF fits its content with zero blank bottom space
  const headerBlockH = 66;
  const kpiBlockH = 54;
  const rowH = 21;
  const detailsSectionH = 24 + detailRows.length * rowH;
  const ledgerSectionH =
    history.length > 0 ? 24 + 20 + history.length * 20 : 0;
  const proofH = proofBuffer ? 24 + 135 : 0;
  const footerH = 38;
  const totalContentHeight =
    26 +
    headerBlockH +
    14 +
    kpiBlockH +
    16 +
    detailsSectionH +
    (ledgerSectionH > 0 ? 14 + ledgerSectionH : 0) +
    (proofH > 0 ? 14 + proofH : 0) +
    16 +
    footerH +
    18;

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: [pageWidth, Math.max(320, totalContentHeight)],
      margin: 0,
      info: {
        Title: `Aurum Vault Bill - ${params.receiptRef}`,
        Author: 'Aurum Vault Personal Finance',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Crisp white sheet
    doc.rect(0, 0, pageWidth, doc.page.height).fill('#ffffff');

    let y = 26;

    // 1. Header matching web Invoice (Brand + Gold Bottom Rule + Meta + Status Pill)
    doc
      .fillColor('#09090b')
      .font('Helvetica-Bold')
      .fontSize(15)
      .text(
        params.isStatementOnly
          ? 'AURUM VAULT · DEBT STATEMENT & BILL'
          : 'AURUM VAULT · PAYMENT RECEIPT BILL',
        padX,
        y,
        { width: contentW - 175, lineBreak: false },
      );

    doc
      .fillColor('#52525b')
      .font('Helvetica')
      .fontSize(9.5)
      .text(
        `${params.vaultName || 'Personal Vault'} · ${
          params.direction === 'OWED' ? 'Debt Repayment' : 'Receivable'
        }`,
        padX,
        y + 21,
        { width: contentW - 175, lineBreak: false },
      );

    // Right metadata
    doc
      .fillColor('#3f3f46')
      .font('Helvetica')
      .fontSize(8.5)
      .text(`Ref: ${params.receiptRef}`, padX + contentW - 170, y, {
        width: 170,
        align: 'right',
        lineBreak: false,
      });
    doc.text(`Date: ${params.date}`, padX + contentW - 170, y + 13, {
      width: 170,
      align: 'right',
      lineBreak: false,
    });

    const badgeText =
      params.status === 'SETTLED' ? 'SETTLED IN FULL' : 'ACTIVE';
    const badgeW = params.status === 'SETTLED' ? 92 : 52;
    const badgeX = padX + contentW - badgeW;
    doc
      .roundedRect(badgeX, y + 28, badgeW, 16, 8)
      .fillAndStroke('#fef3c7', '#d4af37');
    doc
      .fillColor('#92400e')
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .text(badgeText, badgeX, y + 32, {
        width: badgeW,
        align: 'center',
        lineBreak: false,
      });

    y += headerBlockH - 6;
    doc
      .moveTo(padX, y)
      .lineTo(padX + contentW, y)
      .lineWidth(2)
      .strokeColor('#d4af37')
      .stroke();
    doc.lineWidth(1);

    // 2. 4-KPI Row matching web Invoice
    y += 14;
    const kpiGap = 8;
    const kpiW = (contentW - kpiGap * 3) / 4;
    const kpis: Array<{ label: string; value: string; accent?: boolean }> = [
      { label: 'TOTAL PRINCIPAL', value: fmt(params.totalAmount) },
      {
        label: params.paidNow > 0 && !params.isStatementOnly ? 'PAID NOW' : 'PAID TO DATE',
        value: fmt(
          params.paidNow > 0 && !params.isStatementOnly
            ? params.paidNow
            : params.paidTotal,
        ),
        accent: params.paidNow > 0 && !params.isStatementOnly,
      },
      { label: 'REMAINING', value: fmt(params.remaining) },
      { label: 'COMPLETION', value: `${pct}% (${fmt(params.paidTotal)})` },
    ];

    for (let i = 0; i < kpis.length; i++) {
      const kpi = kpis[i];
      const kx = padX + i * (kpiW + kpiGap);
      doc
        .roundedRect(kx, y, kpiW, kpiBlockH, 6)
        .fillAndStroke(
          kpi.accent ? '#fffbeb' : '#fafafa',
          kpi.accent ? '#d4af37' : '#e4e4e7',
        );
      doc
        .fillColor('#71717a')
        .font('Helvetica-Bold')
        .fontSize(7)
        .text(kpi.label, kx + 9, y + 10, {
          width: kpiW - 18,
          lineBreak: false,
        });
      doc
        .fillColor('#09090b')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(kpi.value, kx + 9, y + 26, {
          width: kpiW - 18,
          lineBreak: false,
        });
    }

    y += kpiBlockH + 16;

    // 3. Details Section (gold left-bar title + clean striped table)
    doc.rect(padX, y, 3, 13).fill('#d4af37');
    doc
      .fillColor('#09090b')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text('ACCOUNT & TRANSACTION DETAILS', padX + 9, y + 1, {
        lineBreak: false,
      });
    y += 20;

    for (let i = 0; i < detailRows.length; i++) {
      const [label, value, highlight] = detailRows[i];
      const bg = i % 2 === 0 ? '#f4f4f5' : '#ffffff';
      doc.rect(padX, y, 165, rowH).fillAndStroke(bg, '#e4e4e7');
      doc.rect(padX + 165, y, contentW - 165, rowH).fillAndStroke('#ffffff', '#e4e4e7');
      doc
        .fillColor('#52525b')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text(label, padX + 8, y + 6.5, { width: 150, lineBreak: false });
      doc
        .fillColor('#09090b')
        .font(highlight ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8.5)
        .text(value, padX + 173, y + 6.5, {
          width: contentW - 181,
          lineBreak: false,
        });
      y += rowH;
    }

    // 4. Payment Installment Ledger
    if (history.length > 0) {
      y += 14;
      doc.rect(padX, y, 3, 13).fill('#d4af37');
      doc
        .fillColor('#09090b')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('PAYMENT INSTALLMENT LEDGER', padX + 9, y + 1, {
          lineBreak: false,
        });
      y += 20;

      doc.rect(padX, y, contentW, 20).fillAndStroke('#f4f4f5', '#e4e4e7');
      doc.fillColor('#52525b').font('Helvetica-Bold').fontSize(7.5);
      doc.text('DATE', padX + 7, y + 6.5, { width: 65, lineBreak: false });
      doc.text('RECEIPT REF', padX + 74, y + 6.5, { width: 105, lineBreak: false });
      doc.text('TXN ID / UTR', padX + 182, y + 6.5, { width: 112, lineBreak: false });
      doc.text('MODE', padX + 297, y + 6.5, { width: 65, lineBreak: false });
      doc.text('PAID', padX + 365, y + 6.5, {
        width: 68,
        align: 'right',
        lineBreak: false,
      });
      doc.text('BALANCE', padX + 436, y + 6.5, {
        width: 61,
        align: 'right',
        lineBreak: false,
      });
      y += 20;

      for (const item of history) {
        doc.rect(padX, y, contentW, 20).fillAndStroke('#ffffff', '#e4e4e7');
        doc.fillColor('#18181b').font('Helvetica').fontSize(7.8);
        doc.text(item.date, padX + 7, y + 6.5, { width: 65, lineBreak: false });
        doc.text(item.receiptRef, padX + 74, y + 6.5, {
          width: 105,
          lineBreak: false,
        });
        doc.text(item.transactionId || '—', padX + 182, y + 6.5, {
          width: 112,
          lineBreak: false,
        });
        doc.text(
          item.paymentApp || item.paymentMethod || 'MANUAL',
          padX + 297,
          y + 6.5,
          { width: 65, lineBreak: false },
        );
        doc
          .font('Helvetica-Bold')
          .text(fmt(item.amount), padX + 365, y + 6.5, {
            width: 68,
            align: 'right',
            lineBreak: false,
          });
        doc
          .font('Helvetica')
          .text(fmt(item.remainingAfter), padX + 436, y + 6.5, {
            width: 61,
            align: 'right',
            lineBreak: false,
          });
        y += 20;
      }
    }

    // 5. Attached UPI / Bank Proof
    if (proofBuffer) {
      y += 14;
      doc.rect(padX, y, 3, 13).fill('#d4af37');
      doc
        .fillColor('#09090b')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('ATTACHED PAYMENT PROOF', padX + 9, y + 1, {
          lineBreak: false,
        });
      y += 20;
      try {
        doc.image(proofBuffer, padX, y, { fit: [210, 125] });
        y += 130;
      } catch {
        // ignore unsupported image decode errors
      }
    }

    // 6. Footer directly below content
    y += 14;
    doc
      .moveTo(padX, y)
      .lineTo(padX + contentW, y)
      .strokeColor('#e4e4e7')
      .stroke();
    y += 8;
    doc
      .fillColor('#71717a')
      .font('Helvetica')
      .fontSize(8)
      .text(
        'Generated from Aurum Vault Personal Finance',
        padX,
        y,
        { width: 280, lineBreak: false },
      );
    doc.text(`Bill Reference: ${params.receiptRef}`, padX + contentW - 210, y, {
      width: 210,
      align: 'right',
      lineBreak: false,
    });

    doc.end();
  });
}
