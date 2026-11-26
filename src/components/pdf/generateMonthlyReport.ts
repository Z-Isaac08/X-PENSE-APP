import jsPDF from 'jspdf';
import autoTable, { type CellHookData, type RowInput, type Styles } from 'jspdf-autotable';
import logoImage from '../../assets/logo.png';
import { formatCurrency } from '../../utils';
import { formatPeriodLabel, getPeriodKey } from '../../utils/period';
import { buildPeriodReport, type PeriodReport, type PeriodReportInput } from './buildPeriodReport';

export type { PeriodReportInput } from './buildPeriodReport';

/**
 * Rapport PDF d'une période : un relevé du grand livre (§3.1, §9.3).
 * Hiérarchie : le Reste à Vivre d'abord, puis le calcul qui y mène, puis le détail.
 * Lisible imprimé en noir et blanc : le sens passe par les signes, la graisse et les filets,
 * jamais par la couleur seule.
 */

// Valeurs des tokens de l'app (src/index.css), en hex pour jsPDF
const INK = '#171717'; // foreground
const MUTED = '#707070'; // muted-foreground (oklch 53 %)
const RULE = '#e5e5e5'; // border
const BRAND = '#3170dd'; // primary
const SUCCESS = '#007a55'; // success (emerald-700)
const DANGER = '#c70036'; // danger (rose-700)

const PAGE_MARGIN = 18;
const MINUS = '–'; // tiret demi-cadratin : le signe moins U+2212 n'existe pas dans les polices jsPDF

const money = (value: number) => formatCurrency(Math.abs(value));
const signed = (value: number) => (value < 0 ? `${MINUS} ${money(value)}` : `+ ${money(value)}`);
const day = (date: Date) => date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const fullDate = (date: Date) =>
  date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

const loadImage = async (src: string): Promise<string | null> => {
  try {
    const blob = await (await fetch(src)).blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const baseTable: Partial<Styles> = {
  font: 'helvetica',
  fontSize: 9,
  textColor: INK,
  cellPadding: { top: 1.6, bottom: 1.6, left: 0, right: 0 },
  lineWidth: 0,
};

/** Dessine le relevé (sans l'enregistrer) : séparé pour pouvoir le relire en test. */
export const renderPeriodReport = (report: PeriodReport, logo: string | null): jsPDF => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  const contentWidth = pageWidth - PAGE_MARGIN * 2;
  const right = pageWidth - PAGE_MARGIN;
  let y = PAGE_MARGIN;

  const lastY = () => (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y;
  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 24) {
      doc.addPage();
      y = PAGE_MARGIN;
    }
  };
  const text = (value: string, x: number, at: number, size: number, opts: { bold?: boolean; color?: string; align?: 'left' | 'right' } = {}) => {
    doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(opts.color ?? INK);
    doc.text(value, x, at, { align: opts.align ?? 'left' });
  };

  // ---------------------------------------------------------------- En-tête
  if (logo) doc.addImage(logo, 'PNG', PAGE_MARGIN, y - 1, 8, 8);
  text('Rapport XPENSE', PAGE_MARGIN + (logo ? 11 : 0), y + 5, 11, { bold: true });
  text(`Période du ${day(report.period.start)} au ${fullDate(report.period.end)}`, right, y + 2, 9, { align: 'right' });
  text(
    `Données au ${report.generatedAt.toLocaleDateString('fr-FR')} à ${report.generatedAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`,
    right,
    y + 6.5,
    8,
    { color: MUTED, align: 'right' }
  );
  y += 11;
  doc.setDrawColor(BRAND);
  doc.setLineWidth(0.8);
  doc.line(PAGE_MARGIN, y, right, y);
  y += 12;

  // ---------------------------------------------------------------- Le chiffre
  text(report.isCurrent ? 'Reste à Vivre aujourd’hui' : `Reste à Vivre au ${day(report.period.end)}`, PAGE_MARGIN, y, 10, { color: MUTED });
  y += 11;
  text(`${report.closing < 0 ? `${MINUS} ` : ''}${money(report.closing)}`, PAGE_MARGIN, y, 30, {
    bold: true,
    color: report.closing < 0 ? DANGER : INK,
  });
  const facts = report.isCurrent
    ? [
        `Jour ${report.daysElapsed} sur ${report.period.daysTotal}`,
        `${report.daysRemaining} jour${report.daysRemaining > 1 ? 's' : ''} restant${report.daysRemaining > 1 ? 's' : ''}, aujourd’hui compris`,
        report.dailyAllowance > 0 ? `${money(report.dailyAllowance)} par jour au maximum` : 'Plus de marge sur cette période',
      ]
    : [`Période terminée, ${report.period.daysTotal} jours`, formatPeriodLabel(report.period)];
  facts.forEach((fact, i) => text(fact, right, y - 14 + i * 5.2, 9, { align: 'right', color: i === 0 ? INK : MUTED }));
  if (report.closing < 0) {
    y += 6;
    text('Le Reste à Vivre est négatif : les dépenses dépassent l’argent disponible.', PAGE_MARGIN, y, 9, { color: DANGER, bold: true });
  }
  y += 12;

  // ---------------------------------------------------------------- Sections
  const section = (title: string, note?: string) => {
    ensureSpace(20);
    text(title, PAGE_MARGIN, y, 12, { bold: true });
    if (note) text(note, right, y, 8, { color: MUTED, align: 'right' });
    y += 2.5;
    doc.setDrawColor(RULE);
    doc.setLineWidth(0.3);
    doc.line(PAGE_MARGIN, y, right, y);
    y += 1.5;
  };
  const empty = (message: string) => {
    text(message, PAGE_MARGIN, y + 5, 9, { color: MUTED });
    y += 12;
  };
  const table = (head: string[] | null, body: RowInput[], columnStyles: Record<number, Partial<Styles>>, hook?: (data: CellHookData) => void) => {
    autoTable(doc, {
      startY: y,
      head: head ? [head] : undefined,
      body,
      theme: 'plain',
      styles: baseTable,
      headStyles: { ...baseTable, fontSize: 8, textColor: MUTED, fontStyle: 'normal' },
      columnStyles,
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
      didParseCell: data => {
        // les titres de colonnes suivent l'alignement de leur colonne
        if (data.section === 'head') data.cell.styles.halign = columnStyles[data.column.index]?.halign ?? 'left';
        hook?.(data);
      },
      didDrawCell: data => {
        // filets fins entre les lignes, comme un relevé
        if (data.section === 'body' && data.column.index === 0) {
          doc.setDrawColor(RULE);
          doc.setLineWidth(0.2);
          doc.line(PAGE_MARGIN, data.cell.y + data.cell.height, right, data.cell.y + data.cell.height);
        }
      },
    });
    y = lastY() + 9;
  };

  // 1. Le calcul : une addition posée
  section('Comment ce montant est calculé');
  const { totals } = report;
  const ledgerRows: [string, number][] = [
    ['Reste à Vivre au début de la période', report.opening],
    ['Revenus', totals.incomes],
    ['Dépenses', -totals.expenses],
    ['Charges fixes', -totals.fixedCharges],
    ['Versements vers l’épargne', -totals.deposits],
    ['Retraits de l’épargne', totals.withdrawals],
  ];
  if (totals.adjustment !== 0) ledgerRows.push(['Ajustement (anciennes données)', totals.adjustment]);
  const totalLabel = report.isCurrent ? 'Reste à Vivre aujourd’hui' : 'Reste à Vivre en fin de période';
  autoTable(doc, {
    startY: y,
    body: [
      ...ledgerRows.map(([label, value], i) => [label, i === 0 ? `${value < 0 ? `${MINUS} ` : ''}${money(value)}` : signed(value)]),
      [totalLabel, `${report.closing < 0 ? `${MINUS} ` : ''}${money(report.closing)}`],
    ],
    theme: 'plain',
    styles: baseTable,
    columnStyles: { 0: { cellWidth: contentWidth * 0.68 }, 1: { halign: 'right' } },
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
    didParseCell: data => {
      const isTotal = data.row.index === ledgerRows.length;
      if (isTotal) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 10.5;
        data.cell.styles.cellPadding = { top: 4, bottom: 2, left: 0, right: 0 };
      } else if (data.column.index === 1 && data.row.index > 0) {
        const value = ledgerRows[data.row.index][1];
        data.cell.styles.textColor = value < 0 ? DANGER : value > 0 ? SUCCESS : MUTED;
      }
      if (data.row.index === 0) data.cell.styles.textColor = MUTED;
    },
    didDrawCell: data => {
      if (data.row.index === ledgerRows.length && data.column.index === 0) {
        // double filet au-dessus du total
        doc.setDrawColor(INK);
        doc.setLineWidth(0.3);
        doc.line(PAGE_MARGIN, data.cell.y + 0.6, right, data.cell.y + 0.6);
        doc.line(PAGE_MARGIN, data.cell.y + 1.4, right, data.cell.y + 1.4);
      }
    },
  });
  y = lastY() + 10;

  // 2. Dépenses par catégorie, comparées aux plafonds
  section('Dépenses par catégorie', `${money(totals.expenses)} au total`);
  if (report.categories.length === 0) {
    empty('Aucune dépense sur cette période.');
  } else {
    table(
      ['Catégorie', 'Dépensé', 'Plafond', 'Situation'],
      report.categories.map(c => [
        c.name,
        money(c.spent),
        c.cap ? money(c.cap) : '',
        c.cap ? (c.spent > c.cap ? `Dépassé de ${money(c.spent - c.cap)}` : `Reste ${money(c.cap - c.spent)}`) : 'Suivi sans plafond',
      ]),
      { 0: { cellWidth: contentWidth * 0.34 }, 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
      data => {
        if (data.section !== 'body' || data.column.index !== 3) return;
        const c = report.categories[data.row.index];
        if (c.cap && c.spent > c.cap) {
          data.cell.styles.textColor = DANGER;
          data.cell.styles.fontStyle = 'bold';
        } else {
          data.cell.styles.textColor = MUTED;
        }
      }
    );
  }

  // 3. Revenus par source
  section('Revenus par source', `${money(totals.incomes)} au total`);
  if (report.incomeSources.length === 0) {
    empty('Aucun revenu sur cette période.');
  } else {
    table(['Source', 'Montant'], report.incomeSources.map(s => [s.name, money(s.amount)]), {
      0: { cellWidth: contentWidth * 0.68 },
      1: { halign: 'right' },
    });
  }

  // 4. Charges fixes
  section('Charges fixes', 'Déduites dès le début de la période');
  if (report.fixedChargeRows.length === 0) {
    empty('Aucune charge fixe due sur cette période.');
  } else {
    table(
      ['Charge', 'Échéance', 'Montant'],
      report.fixedChargeRows.map(r => [r.name, day(r.dueDate), money(r.amount)]),
      { 0: { cellWidth: contentWidth * 0.5 }, 1: { halign: 'right' }, 2: { halign: 'right' } }
    );
  }

  // 5. Épargne
  if (report.savings.length > 0) {
    section('Épargne');
    table(
      ['Épargne', 'Versé', 'Retiré', 'Solde', 'Objectif'],
      report.savings.map(s => [
        s.name,
        s.deposited ? money(s.deposited) : '',
        s.withdrawn ? money(s.withdrawn) : '',
        money(s.balance),
        s.goal ? `${money(s.goal)} (${Math.min(100, Math.round((s.balance / s.goal) * 100))} %)` : '',
      ]),
      { 0: { cellWidth: contentWidth * 0.3 }, 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } }
    );
  }

  // ---------------------------------------------------------------- Pied de page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(RULE);
    doc.setLineWidth(0.3);
    doc.line(PAGE_MARGIN, pageHeight - 16, right, pageHeight - 16);
    text(
      `Ce relevé reflète vos données au ${report.generatedAt.toLocaleDateString('fr-FR')}. Une transaction ajoutée ensuite n’y figure pas.`,
      PAGE_MARGIN,
      pageHeight - 11,
      7.5,
      { color: MUTED }
    );
    text(`Page ${i} sur ${pageCount}`, right, pageHeight - 11, 7.5, { color: MUTED, align: 'right' });
  }

  return doc;
};

export const generateMonthlyReport = async (input: PeriodReportInput) => {
  const report = buildPeriodReport(input);
  const doc = renderPeriodReport(report, await loadImage(logoImage));
  doc.save(`rapport-xpense-${getPeriodKey(report.period)}.pdf`);
};

export type { PeriodReport };
