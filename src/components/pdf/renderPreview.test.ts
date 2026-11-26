// Génère un PDF d'exemple quand PDF_PREVIEW_DIR est défini (relecture visuelle du rendu).
import { writeFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const memory = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => memory.set(k, v),
    removeItem: (k: string) => memory.delete(k),
  };
});
vi.mock('../../firebase', () => ({}));
vi.mock('../../assets/logo.png', () => ({ default: '' }));

import { getCurrentPeriod } from '../../utils/period';
import { buildPeriodReport } from './buildPeriodReport';
import { renderPeriodReport } from './generateMonthlyReport';

const iso = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();

describe('PDF report rendering', () => {
  it('renders a complete report without throwing', () => {
    const report = buildPeriodReport(
      {
        period: getCurrentPeriod(5, new Date(2026, 8, 12)),
        initialBalance: 100000,
        ledgerStartDate: iso(2026, 8, 1),
        budgets: [
          { id: 'fun', name: 'Loisirs', type: 'capped', amount: 20000 },
          { id: 'food', name: 'Alimentation', type: 'capped', amount: 60000 },
          { id: 'tr', name: 'Transport', type: 'tracking' },
          { id: 'pc', name: 'Ordinateur', type: 'savings', amount: 200000 },
        ],
        fixedCharges: [
          { id: 'rent', name: 'Loyer', amount: 45000, dueDay: 10, createdAt: iso(2026, 8, 1) },
          { id: 'phone', name: 'Forfait mobile', amount: 5000, dueDay: 20, createdAt: iso(2026, 8, 1) },
        ],
        incomes: [
          { id: 'i1', source: 'Bourse', amount: 75000, date: iso(2026, 8, 20) },
          { id: 'i2', source: 'Job étudiant', amount: 85000, date: iso(2026, 9, 6) },
          { id: 'i3', source: 'Oncle', amount: 20000, date: iso(2026, 9, 9) },
        ],
        expenses: [
          { id: 'e1', name: 'Concert', amount: 22500, budget: 'fun', date: iso(2026, 9, 7) },
          { id: 'e2', name: 'Marché', amount: 18250, budget: 'food', date: iso(2026, 9, 8) },
          { id: 'e3', name: 'Bus', amount: 3500, budget: 'tr', date: iso(2026, 9, 8) },
          { id: 'e4', name: 'Pharmacie', amount: 4200, budget: '', date: iso(2026, 9, 10) },
        ],
        transfers: [
          { id: 't1', amount: 10000, direction: 'pot_to_envelope', budgetId: 'pc', date: iso(2026, 9, 6) },
          { id: 't2', amount: 4000, direction: 'envelope_to_pot', budgetId: 'pc', date: iso(2026, 9, 9) },
        ],
      },
      new Date(2026, 8, 12, 18, 40)
    );
    const doc = renderPeriodReport(report, null);
    expect(doc.getNumberOfPages()).toBeGreaterThan(0);
    if (process.env.PDF_PREVIEW_DIR) {
      writeFileSync(`${process.env.PDF_PREVIEW_DIR}/rapport-exemple.pdf`, Buffer.from(doc.output('arraybuffer')));
    }
  });
});
