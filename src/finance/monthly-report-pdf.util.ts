import PDFDocument from 'pdfkit';

export interface MonthlyReportPdfUser {
  name?: string;
  email?: string;
}

export interface MonthlyReportDashboardPayload {
  month: string;
  profile: {
    ownerName?: string;
    currencySymbol?: string;
    currentSalary?: number;
    currentBankBalance?: number;
    monthlySavingsTarget?: number;
  };
  emis: Array<{
    title: string;
    lender?: string;
    monthlyAmount: number;
    remainingMonths?: number;
    paidCurrentMonth?: boolean;
  }>;
  bills: Array<{
    title: string;
    category?: string;
    amount: number;
    dueDay?: number;
    paidCurrentMonth?: boolean;
  }>;
  debts: Array<{
    personOrEntity: string;
    direction: string;
    totalAmount: number;
    paidAmount: number;
    status: string;
  }>;
  homeAllowances: Array<{
    title?: string;
    recipient?: string;
    recipientName?: string;
    amount: number;
    sentThisMonth?: boolean;
  }>;
  expenses: Array<{
    title: string;
    category: string;
    amount: number;
    date: string;
    paymentMethod?: string;
  }>;
  earnings?: Array<{
    title: string;
    category: string;
    amount: number;
    date: string;
  }>;
  savingsGoals: Array<{
    title: string;
    savedAmount: number;
    targetAmount: number;
  }>;
  summary: {
    currentSalary: number;
    currentBankBalance: number;
    totalMonthlyEmi: number;
    totalMonthlyBills: number;
    totalHomeAllowance: number;
    totalMonthExpenses: number;
    totalMonthEarnings?: number;
    projectedMonthlySavings: number;
    savingsRatePercent: number;
    totalGoalSaved: number;
    totalGoalTarget: number;
  };
}

function pdfCurrencyPrefix(symbol: string): string {
  if (!symbol || symbol === '₹') return 'Rs. ';
  if (symbol === '€') return 'EUR ';
  if (symbol === '£') return 'GBP ';
  return symbol;
}

function formatMoney(amount: number, symbol: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(safe);
  return `${pdfCurrencyPrefix(symbol)}${formatted}`;
}

/**
 * Generates an A4 multi-page PDF Buffer containing the user's complete
 * Aurum Vault Monthly Financial Report (KPIs, Goals, Debts, EMIs/Bills, Expenses).
 */
export async function buildMonthlyReportPdfBuffer(
  dashboard: MonthlyReportDashboardPayload,
  user: MonthlyReportPdfUser = {},
): Promise<Buffer> {
  const symbol = dashboard.profile?.currencySymbol || '₹';
  const fmt = (val: number) => formatMoney(val, symbol);
  const summary = dashboard.summary;
  const ownerName =
    user.name || dashboard.profile?.ownerName || 'Aurum Vault Member';
  const ownerEmail = user.email || '';
  const generatedAt = new Date().toISOString().replace('T', ' ').slice(0, 16);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 36,
      info: {
        Title: `Aurum Vault Monthly Report - ${dashboard.month}`,
        Author: 'Aurum Vault',
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const margin = 36;
    const contentW = pageW - margin * 2;

    const ensureSpace = (needed: number) => {
      if (doc.y + needed > doc.page.height - margin) {
        doc.addPage();
      }
    };

    const sectionTitle = (title: string) => {
      ensureSpace(36);
      doc.moveDown(0.5);
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#0E33F3')
        .text(title.toUpperCase(), margin, doc.y);
      const lineY = doc.y + 2;
      doc
        .moveTo(margin, lineY)
        .lineTo(pageW - margin, lineY)
        .lineWidth(0.75)
        .strokeColor('#CBD5E1')
        .stroke();
      doc.y = lineY + 8;
    };

    const drawTableRow = (
      cols: Array<{ text: string; width: number; align?: 'left' | 'right' }>,
      options?: { header?: boolean; zebra?: boolean },
    ) => {
      ensureSpace(20);
      const y = doc.y;
      if (options?.header) {
        doc.rect(margin, y - 2, contentW, 18).fill('#0F1B26');
      } else if (options?.zebra) {
        doc.rect(margin, y - 2, contentW, 17).fill('#F8FAFC');
      }
      let x = margin + 6;
      for (const col of cols) {
        doc
          .font(options?.header ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(options?.header ? 8.5 : 8.5)
          .fillColor(options?.header ? '#FFFFFF' : '#1E293B')
          .text(col.text, x, y + 2, {
            width: Math.max(10, col.width - 10),
            align: col.align ?? 'left',
            ellipsis: true,
            lineBreak: false,
          });
        x += col.width;
      }
      doc.y = y + 18;
    };

    // Header Banner
    doc.rect(0, 0, pageW, 86).fill('#0F1B26');
    doc
      .font('Helvetica-Bold')
      .fontSize(18)
      .fillColor('#FFFFFF')
      .text('AURUM VAULT', margin, 22);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#A0CCF8')
      .text(`Monthly Financial Statement · ${dashboard.month}`, margin, 46);
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#CBD5E1')
      .text(
        `${ownerName}${ownerEmail ? ` (${ownerEmail})` : ''}\nGenerated: ${generatedAt} UTC`,
        margin,
        24,
        { width: contentW, align: 'right' },
      );

    doc.y = 104;

    // 4 KPI Cards
    const kpiW = (contentW - 24) / 4;
    const kpis: Array<[string, string, string]> = [
      ['Salary', fmt(summary.currentSalary), '#0F1B26'],
      ['Bank Balance', fmt(summary.currentBankBalance), '#0E33F3'],
      ['Month Expenses', fmt(summary.totalMonthExpenses), '#B91C1C'],
      [
        `Projected Savings (${Math.round(summary.savingsRatePercent)}%)`,
        fmt(summary.projectedMonthlySavings),
        summary.projectedMonthlySavings >= 0 ? '#047857' : '#B91C1C',
      ],
    ];
    const kpiY = doc.y;
    kpis.forEach(([label, val, accent], idx) => {
      const x = margin + idx * (kpiW + 8);
      doc
        .roundedRect(x, kpiY, kpiW, 54, 6)
        .fillAndStroke('#F8FAFC', '#CBD5E1');
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor('#64748B')
        .text(label.toUpperCase(), x + 8, kpiY + 9, { width: kpiW - 16 });
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor(accent)
        .text(val, x + 8, kpiY + 26, { width: kpiW - 16 });
    });
    doc.y = kpiY + 66;

    // Monthly Snapshot Metrics
    sectionTitle('Monthly Snapshot');
    const completedGoals = dashboard.savingsGoals.filter(
      (g) => g.savedAmount >= g.targetAmount,
    ).length;
    const settledDebts = dashboard.debts.filter(
      (d) => d.status === 'SETTLED',
    ).length;
    const paidEmis = dashboard.emis.filter((e) => e.paidCurrentMonth).length;
    const paidBills = dashboard.bills.filter((b) => b.paidCurrentMonth).length;
    const sentAllowances = dashboard.homeAllowances.filter(
      (h) => h.sentThisMonth,
    ).length;

    drawTableRow(
      [
        { text: 'Metric', width: contentW * 0.55 },
        { text: 'Status / Value', width: contentW * 0.45, align: 'right' },
      ],
      { header: true },
    );
    const snapshotRows: Array<[string, string]> = [
      ['EMIs Committed / Paid', `${fmt(summary.totalMonthlyEmi)} (${paidEmis}/${dashboard.emis.length} paid)`],
      ['Bills Committed / Paid', `${fmt(summary.totalMonthlyBills)} (${paidBills}/${dashboard.bills.length} paid)`],
      ['Home Support / Sent', `${fmt(summary.totalHomeAllowance)} (${sentAllowances}/${dashboard.homeAllowances.length} sent)`],
      ['Savings Goals Progress', `${fmt(summary.totalGoalSaved)} / ${fmt(summary.totalGoalTarget)} (${completedGoals}/${dashboard.savingsGoals.length} done)`],
      ['Debts Settled', `${settledDebts} / ${dashboard.debts.length} settled`],
      ['Extra Earnings & Cashback', fmt(summary.totalMonthEarnings ?? 0)],
    ];
    snapshotRows.forEach(([k, v], i) => {
      drawTableRow(
        [
          { text: k, width: contentW * 0.55 },
          { text: v, width: contentW * 0.45, align: 'right' },
        ],
        { zebra: i % 2 === 1 },
      );
    });

    // Personal Expenses
    if (dashboard.expenses.length > 0) {
      sectionTitle(`Personal Expenses (${dashboard.expenses.length})`);
      drawTableRow(
        [
          { text: 'Date', width: contentW * 0.16 },
          { text: 'Title', width: contentW * 0.36 },
          { text: 'Category', width: contentW * 0.22 },
          { text: 'Mode', width: contentW * 0.1 },
          { text: 'Amount', width: contentW * 0.16, align: 'right' },
        ],
        { header: true },
      );
      dashboard.expenses.forEach((exp, i) => {
        drawTableRow(
          [
            { text: exp.date || dashboard.month, width: contentW * 0.16 },
            { text: exp.title, width: contentW * 0.36 },
            { text: exp.category, width: contentW * 0.22 },
            { text: exp.paymentMethod || 'UPI', width: contentW * 0.1 },
            { text: fmt(exp.amount), width: contentW * 0.16, align: 'right' },
          ],
          { zebra: i % 2 === 1 },
        );
      });
    }

    // Savings Goals
    if (dashboard.savingsGoals.length > 0) {
      sectionTitle(`Savings Goals (${dashboard.savingsGoals.length})`);
      drawTableRow(
        [
          { text: 'Goal', width: contentW * 0.44 },
          { text: 'Saved', width: contentW * 0.2, align: 'right' },
          { text: 'Target', width: contentW * 0.2, align: 'right' },
          { text: 'Progress', width: contentW * 0.16, align: 'right' },
        ],
        { header: true },
      );
      dashboard.savingsGoals.forEach((g, i) => {
        const pct = Math.min(
          100,
          Math.round((g.savedAmount / Math.max(1, g.targetAmount)) * 100),
        );
        drawTableRow(
          [
            { text: g.title, width: contentW * 0.44 },
            { text: fmt(g.savedAmount), width: contentW * 0.2, align: 'right' },
            { text: fmt(g.targetAmount), width: contentW * 0.2, align: 'right' },
            { text: `${pct}%`, width: contentW * 0.16, align: 'right' },
          ],
          { zebra: i % 2 === 1 },
        );
      });
    }

    // Debts
    if (dashboard.debts.length > 0) {
      sectionTitle(`Debts (${dashboard.debts.length})`);
      drawTableRow(
        [
          { text: 'Person / Entity', width: contentW * 0.34 },
          { text: 'Type', width: contentW * 0.14 },
          { text: 'Paid', width: contentW * 0.18, align: 'right' },
          { text: 'Total', width: contentW * 0.18, align: 'right' },
          { text: 'Status', width: contentW * 0.16, align: 'right' },
        ],
        { header: true },
      );
      dashboard.debts.forEach((d, i) => {
        drawTableRow(
          [
            { text: d.personOrEntity, width: contentW * 0.34 },
            { text: d.direction, width: contentW * 0.14 },
            { text: fmt(d.paidAmount), width: contentW * 0.18, align: 'right' },
            { text: fmt(d.totalAmount), width: contentW * 0.18, align: 'right' },
            { text: d.status, width: contentW * 0.16, align: 'right' },
          ],
          { zebra: i % 2 === 1 },
        );
      });
    }

    // EMIs & Bills
    if (dashboard.emis.length > 0 || dashboard.bills.length > 0) {
      sectionTitle('EMIs & Monthly Bills');
      drawTableRow(
        [
          { text: 'Commitment', width: contentW * 0.44 },
          { text: 'Kind', width: contentW * 0.18 },
          { text: 'Amount', width: contentW * 0.2, align: 'right' },
          { text: 'Month Status', width: contentW * 0.18, align: 'right' },
        ],
        { header: true },
      );
      const rows = [
        ...dashboard.emis.map((e) => ({
          title: e.lender ? `${e.title} (${e.lender})` : e.title,
          kind: 'EMI',
          amount: e.monthlyAmount,
          paid: Boolean(e.paidCurrentMonth),
        })),
        ...dashboard.bills.map((b) => ({
          title: b.title,
          kind: b.category || 'BILL',
          amount: b.amount,
          paid: Boolean(b.paidCurrentMonth),
        })),
      ];
      rows.forEach((r, i) => {
        drawTableRow(
          [
            { text: r.title, width: contentW * 0.44 },
            { text: r.kind, width: contentW * 0.18 },
            { text: fmt(r.amount), width: contentW * 0.2, align: 'right' },
            { text: r.paid ? 'PAID' : 'DUE', width: contentW * 0.18, align: 'right' },
          ],
          { zebra: i % 2 === 1 },
        );
      });
    }

    doc.end();
  });
}
