import jsPDF from "jspdf";
import autoTable, { type Styles } from "jspdf-autotable";
import logoImage from "../../assets/logo.png";
import type { BudgetInterface } from "../../stores/budgetStore";
import type { ExpenseInterface } from "../../stores/expenseStore";
import type { FixedChargeInterface } from "../../stores/fixedChargeStore";
import type { IncomeInterface } from "../../stores/incomeStore";
import type { TransferInterface } from "../../stores/transferStore";
import { formatCurrency } from "../../utils";
import {
  calculateLivingAllowance,
  getNextFixedChargeDueDate,
} from "../../utils/livingAllowanceCalculator";
import {
  filterByPeriod,
  formatPeriodLabel,
  getPeriodKey,
  type PeriodType,
} from "../../utils/period";

export interface PeriodReportInput {
  period: PeriodType;
  expenses: ExpenseInterface[];
  incomes: IncomeInterface[];
  transfers: TransferInterface[];
  fixedCharges: FixedChargeInterface[];
  budgets: BudgetInterface[];
  initialBalance: number;
  ledgerStartDate?: string;
}

// Refined color palette - more sophisticated and cohesive
const COLORS = {
  primary: "#2563EB", // Refined blue
  primaryDark: "#1E40AF", // Darker blue for accents
  primaryLight: "#DBEAFE", // Light blue for backgrounds
  success: "#059669", // Refined green
  successLight: "#D1FAE5", // Light green
  danger: "#DC2626", // Refined red
  dangerLight: "#FEE2E2", // Light red
  text: "#1F2937", // Dark gray for text
  textMuted: "#6B7280", // Muted gray
  border: "#E5E7EB", // Light border
  background: "#F9FAFB", // Off-white background
  white: "#FFFFFF",
};

// Load image as Base64
const loadImage = async (src: string): Promise<string> => {
  try {
    const response = await fetch(src);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error("Error loading image:", error);
    throw error;
  }
};

/**
 * Rapport PDF d'une période budgétaire (§3.2, §9.3).
 * Il reflète l'état des données au moment de la génération : un ajout rétroactif
 * ultérieur ne modifie pas un PDF déjà exporté.
 */
export const generateMonthlyReport = async ({
  period,
  expenses,
  incomes,
  transfers,
  fixedCharges,
  budgets,
  initialBalance,
  ledgerStartDate,
}: PeriodReportInput) => {
  const now = new Date();
  const monthNameCapitalized = `Période : ${formatPeriodLabel(period)}`;

  // Filter data
  const currentMonthExpenses = filterByPeriod(expenses, period);
  const currentMonthIncomes = filterByPeriod(incomes, period);

  // Reste à Vivre réel en fin de période (ou à aujourd'hui pour la période en cours) :
  // le grand livre jusqu'à cette date, avec le même moteur que le Dashboard.
  const cutoff = period.end < now ? period.end : now;
  const upTo = <T extends { date: string }>(items: T[]) =>
    items.filter((item) => new Date(item.date) <= cutoff);
  const { livingAllowance } = calculateLivingAllowance(
    initialBalance,
    period,
    upTo(incomes),
    upTo(expenses),
    upTo(transfers),
    fixedCharges,
    budgets,
    ledgerStartDate,
  );
  const livingAllowanceLabel =
    period.end < now ? "Reste à Vivre (fin de période)" : "Reste à Vivre (aujourd'hui)";

  // Charges fixes dues dans la période
  const ledgerStart = ledgerStartDate ? new Date(ledgerStartDate) : null;
  const fixedChargeRows = fixedCharges
    .map((charge) => {
      const anchors = [period.start, ledgerStart, charge.createdAt ? new Date(charge.createdAt) : null]
        .filter((date): date is Date => date !== null && !Number.isNaN(date.getTime()));
      const from = new Date(Math.max(...anchors.map((date) => date.getTime())));
      const endedAt = charge.endedAt ? new Date(charge.endedAt) : null;
      const until = endedAt && endedAt < period.end ? endedAt : period.end;
      const dueDate = getNextFixedChargeDueDate(charge.dueDay, from, until);
      return dueDate ? { charge, dueDate } : null;
    })
    .filter((row): row is { charge: FixedChargeInterface; dueDate: Date } => row !== null);
  const totalFixedCharges = fixedChargeRows.reduce((sum, row) => sum + row.charge.amount, 0);

  // Mouvements d'épargne de la période
  const savingsIds = new Set(budgets.filter((b) => b.type === "savings").map((b) => b.id));
  const periodTransfers = filterByPeriod(transfers, period).filter((t) => savingsIds.has(t.budgetId));
  const deposits = periodTransfers
    .filter((t) => t.direction === "pot_to_envelope")
    .reduce((sum, t) => sum + t.amount, 0);
  const withdrawals = periodTransfers
    .filter((t) => t.direction === "envelope_to_pot")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpenses = currentMonthExpenses.reduce(
    (sum, e) => sum + e.amount,
    0,
  );
  const totalIncomes = currentMonthIncomes.reduce(
    (sum, i) => sum + i.amount,
    0,
  );
  const balance = livingAllowance;

  const expenseByCategory: Record<string, number> = {};
  currentMonthExpenses.forEach((e) => {
    const category = budgets.find((b) => b.id === e.budget)?.name || "Sans catégorie";
    expenseByCategory[category] = (expenseByCategory[category] || 0) + e.amount;
  });

  const incomeByCategory: Record<string, number> = {};
  currentMonthIncomes.forEach((i) => {
    const key = i.source || "Revenu";
    incomeByCategory[key] = (incomeByCategory[key] || 0) + i.amount;
  });

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  // Refined table styles
  const tableStyles: Partial<Styles> = {
    font: "helvetica",
    fontSize: 9,
    cellPadding: 4,
    lineColor: COLORS.border,
    lineWidth: 0.1,
    textColor: COLORS.text,
    fillColor: COLORS.white,
    halign: "left",
    valign: "middle",
  };

  const headStyles: Partial<Styles> = {
    fillColor: COLORS.primaryLight,
    textColor: COLORS.primaryDark,
    fontStyle: "bold",
    fontSize: 9,
    cellPadding: 4,
    halign: "left",
  };

  // Page break check
  const checkPageBreak = (y: number, requiredSpace: number): number => {
    if (y + requiredSpace > pageHeight - 25) {
      doc.addPage();
      return 20;
    }
    return y;
  };

  // ========== HEADER SECTION ==========
  // Subtle gradient-like header with rounded bottom corners
  doc.setFillColor(COLORS.primary);
  doc.rect(0, 0, pageWidth, 38, "F");

  // Decorative accent line
  doc.setFillColor(COLORS.primaryDark);
  doc.rect(0, 38, pageWidth, 2, "F");

  // Logo with white background
  try {
    const logoDataUrl = await loadImage(logoImage);
    doc.setFillColor(COLORS.white);
    doc.roundedRect(margin, 10, 20, 20, 4, 4, "F");
    doc.addImage(logoDataUrl, "PNG", margin + 2.5, 12.5, 15, 15);
  } catch (err) {
    console.warn("Logo non chargé :", err);
  }

  // Title
  doc.setFontSize(22);
  doc.setTextColor(COLORS.white);
  doc.setFont("helvetica", "bold");
  doc.text("Rapport Financier", margin + 26, 20);

  // Month subtitle
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(monthNameCapitalized, margin + 26, 28);

  // Generation date on the right
  doc.setFontSize(8);
  doc.setTextColor(COLORS.white);
  const generatedText = `Données au ${now.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })}`;
  doc.text(generatedText, pageWidth - margin, 28, { align: "right" });

  // ========== SUMMARY CARDS ==========
  let y = 50;

  // Section title
  doc.setFontSize(12);
  doc.setTextColor(COLORS.text);
  doc.setFont("helvetica", "bold");
  doc.text("Résumé de la période", margin, y);
  y += 8;

  const cardWidth = (contentWidth - 8) / 3;
  const cardHeight = 28;
  const cardData = [
    {
      label: "Revenus",
      value: totalIncomes,
      color: COLORS.success,
      lightColor: COLORS.successLight,
    },
    {
      label: "Dépenses",
      value: totalExpenses,
      color: COLORS.danger,
      lightColor: COLORS.dangerLight,
    },
    {
      label: livingAllowanceLabel,
      value: balance,
      color: balance >= 0 ? COLORS.success : COLORS.danger,
      lightColor: balance >= 0 ? COLORS.successLight : COLORS.dangerLight,
    },
  ];

  cardData.forEach((card, index) => {
    const cardX = margin + index * (cardWidth + 4);

    // Card background with subtle border
    doc.setFillColor(COLORS.white);
    doc.setDrawColor(COLORS.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(cardX, y, cardWidth, cardHeight, 3, 3, "FD");

    // Colored accent on left side
    doc.setFillColor(card.color);
    doc.roundedRect(cardX, y, 3, cardHeight, 3, 0, "F");
    doc.rect(cardX + 1.5, y, 1.5, cardHeight, "F"); // Fill the right edge of the rounded part

    // Label
    doc.setFontSize(9);
    doc.setTextColor(COLORS.textMuted);
    doc.setFont("helvetica", "normal");
    doc.text(card.label, cardX + 10, y + 10);

    // Value
    doc.setFontSize(14);
    doc.setTextColor(card.color);
    doc.setFont("helvetica", "bold");
    doc.text(formatCurrency(card.value), cardX + 10, y + 20);
  });

  y += cardHeight + 15;

  // ========== FIXED CHARGES & SAVINGS ==========
  y = checkPageBreak(y, 40);
  doc.setFillColor(COLORS.primaryLight);
  doc.roundedRect(margin, y, contentWidth, 10, 2, 2, "F");
  doc.setFontSize(10);
  doc.setTextColor(COLORS.primaryDark);
  doc.setFont("helvetica", "bold");
  doc.text("Charges fixes et épargne", margin + 4, y + 7);
  y += 14;

  const movementRows = [
    ...fixedChargeRows.map(({ charge, dueDate }) => [
      `Charge fixe · ${charge.name} (le ${dueDate.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })})`,
      formatCurrency(-charge.amount),
    ]),
    ["Total charges fixes", formatCurrency(-totalFixedCharges)],
    ["Versements vers l'épargne", formatCurrency(-deposits)],
    ["Retraits de l'épargne", formatCurrency(withdrawals)],
  ];

  autoTable(doc, {
    startY: y,
    head: [["Mouvement", "Effet sur le Reste à Vivre"]],
    body: movementRows,
    styles: tableStyles,
    headStyles,
    columnStyles: {
      0: { cellWidth: contentWidth * 0.65 },
      1: { cellWidth: contentWidth * 0.35, halign: "right" },
    },
    alternateRowStyles: { fillColor: COLORS.background },
    margin: { left: margin, right: margin },
  });
  y =
    (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable
      ?.finalY || y;
  y += 12;

  // ========== EXPENSES TABLE ==========
  y = checkPageBreak(y, 40);

  // Section header with icon-like decoration
  doc.setFillColor(COLORS.dangerLight);
  doc.roundedRect(margin, y, contentWidth, 10, 2, 2, "F");
  doc.setFontSize(10);
  doc.setTextColor(COLORS.danger);
  doc.setFont("helvetica", "bold");
  doc.text("Dépenses par catégorie", margin + 4, y + 7);
  y += 14;

  if (Object.keys(expenseByCategory).length > 0) {
    const expenseData = Object.entries(expenseByCategory)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, val]) => [cat, formatCurrency(val)]);

    autoTable(doc, {
      startY: y,
      head: [["Catégorie", "Montant"]],
      body: expenseData,
      styles: tableStyles,
      headStyles: {
        ...headStyles,
        fillColor: COLORS.dangerLight,
        textColor: COLORS.danger,
      },
      columnStyles: {
        0: { cellWidth: contentWidth * 0.65 },
        1: { cellWidth: contentWidth * 0.35, halign: "right" },
      },
      alternateRowStyles: { fillColor: COLORS.background },
      margin: { left: margin, right: margin },
      didDrawPage: (data) => {
        y = data.cursor?.y || y + 10;
      },
    });
    y =
      (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable
        ?.finalY || y;
  } else {
    doc.setFontSize(9);
    doc.setTextColor(COLORS.textMuted);
    doc.setFont("helvetica", "italic");
    doc.text("Aucune dépense enregistrée sur cette période", margin + 4, y + 5);
    y += 12;
  }

  y += 12;

  // ========== INCOMES TABLE ==========
  y = checkPageBreak(y, 40);

  // Section header
  doc.setFillColor(COLORS.successLight);
  doc.roundedRect(margin, y, contentWidth, 10, 2, 2, "F");
  doc.setFontSize(10);
  doc.setTextColor(COLORS.success);
  doc.setFont("helvetica", "bold");
  doc.text("Revenus par source", margin + 4, y + 7);
  y += 14;

  if (Object.keys(incomeByCategory).length > 0) {
    const incomeData = Object.entries(incomeByCategory)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, val]) => [cat, formatCurrency(val)]);

    autoTable(doc, {
      startY: y,
      head: [["Source", "Montant"]],
      body: incomeData,
      styles: tableStyles,
      headStyles: {
        ...headStyles,
        fillColor: COLORS.successLight,
        textColor: COLORS.success,
      },
      columnStyles: {
        0: { cellWidth: contentWidth * 0.65 },
        1: { cellWidth: contentWidth * 0.35, halign: "right" },
      },
      alternateRowStyles: { fillColor: COLORS.background },
      margin: { left: margin, right: margin },
      didDrawPage: (data) => {
        y = data.cursor?.y || y + 10;
      },
    });
  } else {
    doc.setFontSize(9);
    doc.setTextColor(COLORS.textMuted);
    doc.setFont("helvetica", "italic");
    doc.text("Aucun revenu enregistré sur cette période", margin + 4, y + 5);
  }

  // ========== FOOTER ==========
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);

    // Footer line
    doc.setDrawColor(COLORS.border);
    doc.setLineWidth(0.5);
    doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);

    // Export note (§9.3): the PDF is a snapshot, not regenerated afterwards
    doc.setFontSize(7);
    doc.setTextColor(COLORS.textMuted);
    doc.setFont("helvetica", "normal");
    doc.text(
      `Ce rapport reflète vos données au ${now.toLocaleDateString("fr-FR")}. Une transaction ajoutée ensuite n'y figure pas.`,
      pageWidth / 2,
      pageHeight - 18,
      { align: "center" },
    );

    // Copyright
    doc.setFontSize(7);
    doc.setTextColor(COLORS.textMuted);
    doc.setFont("helvetica", "normal");
    doc.text(
      `© ${new Date().getFullYear()} Xpense - Votre gestionnaire financier`,
      pageWidth / 2,
      pageHeight - 10,
      { align: "center" },
    );

    // Page number
    doc.text(`${i} / ${pageCount}`, pageWidth - margin, pageHeight - 10, {
      align: "right",
    });
  }

  doc.save(`rapport-xpense-${getPeriodKey(period)}.pdf`);
};
