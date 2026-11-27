import { beforeEach, describe, expect, it, vi } from 'vitest';

const firestore = vi.hoisted(() => {
  // preferencesStore reads localStorage when it is created
  const memory = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => memory.set(k, v),
    removeItem: (k: string) => memory.delete(k),
  };
  return {
    updateDoc: vi.fn(async () => {}),
    deleteDoc: vi.fn(async () => {}),
    addDoc: vi.fn(async () => ({ id: 'auto' })),
  };
});

vi.mock('../firebase', () => ({
  db: {},
  doc: (...path: unknown[]) => path.slice(1).join('/'),
  collection: vi.fn(),
  addDoc: firestore.addDoc,
  getDocs: vi.fn(),
  updateDoc: firestore.updateDoc,
  deleteDoc: firestore.deleteDoc,
}));

import { useBudgetStore } from '../stores/budgetStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useTransferStore, type TransferInterface } from '../stores/transferStore';
import {
  deleteCategory,
  deleteExpenseWithLinks,
  deleteTransferWithLinks,
  SavingsNotEmptyError,
  withdrawAllAndDeleteSavings,
} from './ledgerActions';

const date = new Date(2026, 8, 10).toISOString();
const transfer = (t: Partial<TransferInterface> & Pick<TransferInterface, 'id'>): TransferInterface => ({
  amount: 4000,
  direction: 'envelope_to_pot',
  budgetId: 'pc',
  date,
  ...t,
});

beforeEach(() => {
  firestore.updateDoc.mockClear();
  firestore.deleteDoc.mockClear();
  useBudgetStore.setState({
    budgets: [
      { id: 'fun', name: 'Loisirs', type: 'capped', amount: 20000 },
      { id: 'pc', name: 'Ordinateur', type: 'savings', amount: 200000 },
    ],
  });
  useExpenseStore.setState({
    expenses: [
      { id: 'e1', name: 'Ciné', amount: 3000, budget: 'fun', date },
      { id: 'e2', name: 'Courses', amount: 4000, budget: 'fun', date },
    ],
  });
  useTransferStore.setState({ transfers: [] });
});

describe('deleteCategory', () => {
  it('keeps the expenses, uncategorised', async () => {
    await deleteCategory('u', 'fun');
    const { expenses } = useExpenseStore.getState();
    expect(expenses).toHaveLength(2);
    expect(expenses.every(e => e.budget === '')).toBe(true);
    expect(useBudgetStore.getState().budgets.map(b => b.id)).toEqual(['pc']);
  });

  it('refuses to delete a savings budget that still holds money', async () => {
    useTransferStore.setState({
      transfers: [transfer({ id: 't1', amount: 10000, direction: 'pot_to_envelope' })],
    });
    await expect(deleteCategory('u', 'pc')).rejects.toBeInstanceOf(SavingsNotEmptyError);
    expect(useBudgetStore.getState().budgets).toHaveLength(2);
  });

  it('deletes an empty savings budget', async () => {
    useTransferStore.setState({
      transfers: [
        transfer({ id: 't1', amount: 10000, direction: 'pot_to_envelope' }),
        transfer({ id: 't2', amount: 10000, direction: 'envelope_to_pot' }),
      ],
    });
    await deleteCategory('u', 'pc');
    expect(useBudgetStore.getState().budgets.map(b => b.id)).toEqual(['fun']);
  });

  it('withdraws the whole balance to the pot, then deletes the savings budget', async () => {
    useTransferStore.setState({
      transfers: [
        transfer({ id: 't1', amount: 10000, direction: 'pot_to_envelope' }),
        transfer({ id: 't2', amount: 2500, direction: 'envelope_to_pot' }),
      ],
    });
    const withdrawn = await withdrawAllAndDeleteSavings('u', 'pc');
    expect(withdrawn).toBe(7500);
    const last = useTransferStore.getState().transfers.slice(-1)[0];
    expect(last).toMatchObject({ amount: 7500, direction: 'envelope_to_pot', budgetId: 'pc' });
    // versements − retraits = 0 : le Reste à Vivre récupère exactement le solde
    expect(useTransferStore.getState().getEnvelopeBalance('pc')).toBe(0);
    expect(useBudgetStore.getState().budgets.map(b => b.id)).toEqual(['fun']);
  });
});

describe('withdraw + spend links', () => {
  beforeEach(() => {
    useTransferStore.setState({ transfers: [transfer({ id: 't1', linkedExpenseId: 'e2' })] });
  });

  it('deleting the expense also deletes its withdrawal', async () => {
    await deleteExpenseWithLinks('u', 'e2');
    expect(useExpenseStore.getState().expenses.map(e => e.id)).toEqual(['e1']);
    expect(useTransferStore.getState().transfers).toHaveLength(0);
  });

  it('deleting the withdrawal also deletes its expense', async () => {
    await deleteTransferWithLinks('u', 't1');
    expect(useTransferStore.getState().transfers).toHaveLength(0);
    expect(useExpenseStore.getState().expenses.map(e => e.id)).toEqual(['e1']);
  });

  it('a plain expense deletes nothing else', async () => {
    await deleteExpenseWithLinks('u', 'e1');
    expect(useTransferStore.getState().transfers).toHaveLength(1);
  });
});
