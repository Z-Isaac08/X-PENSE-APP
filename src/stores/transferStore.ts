import { create } from 'zustand';
import { addDoc, collection, db, deleteDoc, doc, getDocs, updateDoc } from '../firebase';
import { useBudgetStore } from './budgetStore';
import { type ExpenseInterface } from './expenseStore';
import { usePreferencesStore } from './preferencesStore';
import { isInLedger } from '../utils/period';

/**
 * Transferts (§5) : l'épargne est la seule enveloppe. Un transfert déplace de l'argent
 * entre le pot commun (Reste à Vivre) et une épargne (`savings`), ou entre deux épargnes.
 * Les noms de direction historiques sont conservés pour lire les données existantes :
 * - 'pot_to_envelope'      : versement du pot vers une épargne (RAV −)
 * - 'envelope_to_pot'      : retrait d'une épargne vers le pot (RAV +)
 * - 'envelope_to_envelope' : d'une épargne à une autre (RAV inchangé)
 */
export interface TransferInterface {
  id: string;
  amount: number;
  direction: 'pot_to_envelope' | 'envelope_to_pot' | 'envelope_to_envelope';
  budgetId: string; // Envelope that receives or gives money
  targetBudgetId?: string; // Used only for envelope_to_envelope
  linkedExpenseId?: string; // For "withdraw then immediately spend" compound operation
  description?: string; // Optional note
  date: string; // ISO format
}

export const calculateNetEnvelopeTransfers = (
  budgetId: string,
  transfers: TransferInterface[],
  ledgerStartDate?: string
) => {
  return transfers.reduce((net, transfer) => {
    if (!isInLedger(transfer.date, ledgerStartDate)) {
      return net;
    }
    if (transfer.budgetId === budgetId) {
      if (transfer.direction === 'pot_to_envelope') return net + transfer.amount;
      if (
        transfer.direction === 'envelope_to_pot' ||
        transfer.direction === 'envelope_to_envelope'
      ) {
        return net - transfer.amount;
      }
    }
    if (transfer.targetBudgetId === budgetId && transfer.direction === 'envelope_to_envelope') {
      return net + transfer.amount;
    }
    return net;
  }, 0);
};

export const getEnvelopeAllocation = (
  budgetId: string,
  budgets: ReturnType<typeof useBudgetStore.getState>['budgets'],
  transfers: TransferInterface[],
  ledgerStartDate?: string
) => {
  const budget = budgets.find(item => item.id === budgetId);
  if (budget?.type !== 'savings') return 0;
  const savingsTransfers = transfers.filter(transfer => {
    const source = budgets.find(item => item.id === transfer.budgetId);
    const target = transfer.targetBudgetId
      ? budgets.find(item => item.id === transfer.targetBudgetId)
      : undefined;
    return (
      source?.type === 'savings' &&
      (transfer.direction !== 'envelope_to_envelope' || target?.type === 'savings')
    );
  });
  return calculateNetEnvelopeTransfers(budgetId, savingsTransfers, ledgerStartDate);
};

export const calculateEnvelopeSpent = (
  budgetId: string,
  expenses: ExpenseInterface[],
  ledgerStartDate?: string
) => {
  return expenses
    .filter(expense => expense.budget === budgetId && isInLedger(expense.date, ledgerStartDate))
    .reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
};

interface TransferStore {
  transfers: TransferInterface[];
  addTransfer: (
    userId: string,
    transfer: Omit<TransferInterface, 'id'>
  ) => Promise<TransferInterface>;
  getAllTransfers: (userId: string) => Promise<void>;
  deleteTransfer: (userId: string, transferId: string) => Promise<void>;
  updateTransfer: (
    userId: string,
    transferId: string,
    transfer: Partial<Omit<TransferInterface, 'id'>>
  ) => Promise<void>;
  deleteAllTransfers: (userId: string) => Promise<void>;
  getEnvelopeBalance: (budgetId: string, expenses?: ExpenseInterface[]) => number;
  getEnvelopeAllocation: (budgetId: string) => number;
  getEnvelopeSpent: (budgetId: string, expenses: ExpenseInterface[]) => number;
  getNetTransfersForEnvelope: (budgetId: string) => number;
}

export const useTransferStore = create<TransferStore>((set, get) => ({
  transfers: [],

  addTransfer: async (userId, transfer): Promise<TransferInterface> => {
    try {
      const budgets = useBudgetStore.getState().budgets;
      const sourceBudget = budgets.find(budget => budget.id === transfer.budgetId);
      const targetBudget = transfer.targetBudgetId
        ? budgets.find(budget => budget.id === transfer.targetBudgetId)
        : undefined;

      if (sourceBudget?.type !== 'savings') {
        throw new Error('Les transferts sont réservés aux cagnottes d’épargne');
      }
      if (transfer.direction === 'envelope_to_envelope' && targetBudget?.type !== 'savings') {
        throw new Error('La catégorie de destination doit être une cagnotte d’épargne');
      }
      if (
        (transfer.direction === 'envelope_to_pot' ||
          transfer.direction === 'envelope_to_envelope') &&
        transfer.amount > get().getEnvelopeBalance(transfer.budgetId)
      ) {
        throw new Error("Le retrait dépasse le solde disponible de l'épargne");
      }

      const transfersRef = collection(db, 'users', userId, 'transfers');
      // Firebase rejects undefined values — strip them out before writing
      const cleanTransfer = Object.fromEntries(
        Object.entries(transfer).filter(([, v]) => v !== undefined)
      );
      const docRef = await addDoc(transfersRef, cleanTransfer);
      const createdTransfer: TransferInterface = { ...transfer, id: docRef.id };

      set(state => ({
        transfers: [...state.transfers, createdTransfer],
      }));

      return createdTransfer;
    } catch (error) {
      console.error('Error adding transfer:', error);
      // Keep validation messages (e.g. "Le retrait dépasse le solde…") so the UI can show them
      throw error instanceof Error ? error : new Error("Impossible d'enregistrer le transfert");
    }
  },

  getAllTransfers: async userId => {
    try {
      const transfersSnapshot = await getDocs(collection(db, 'users', userId, 'transfers'));
      const transfers = transfersSnapshot.docs.map(
        doc => ({ id: doc.id, ...doc.data() }) as TransferInterface
      );
      set({ transfers });
    } catch (error) {
      console.error('Error loading transfers:', error);
    }
  },

  deleteTransfer: async (userId, transferId) => {
    try {
      const transferRef = doc(db, 'users', userId, 'transfers', transferId);
      await deleteDoc(transferRef);

      set(state => ({
        transfers: state.transfers.filter(transfer => transfer.id !== transferId),
      }));
    } catch (error) {
      console.error('Error deleting transfer:', error);
      throw error;
    }
  },

  updateTransfer: async (userId, transferId, updatedTransfer) => {
    try {
      const transferRef = doc(db, 'users', userId, 'transfers', transferId);
      await updateDoc(transferRef, updatedTransfer);

      set(state => ({
        transfers: state.transfers.map(transfer =>
          transfer.id === transferId ? { ...transfer, ...updatedTransfer } : transfer
        ),
      }));
    } catch (error) {
      console.error('Error updating transfer:', error);
      throw error;
    }
  },

  deleteAllTransfers: async userId => {
    try {
      const transfersSnapshot = await getDocs(collection(db, 'users', userId, 'transfers'));
      const batchPromises = transfersSnapshot.docs.map(docItem =>
        deleteDoc(doc(db, 'users', userId, 'transfers', docItem.id))
      );

      await Promise.all(batchPromises);
      set({ transfers: [] });
    } catch (error) {
      console.error('Error deleting all transfers:', error);
      throw new Error('Error deleting all transfers');
    }
  },

  /**
   * Net transfers allocated to an envelope (all incoming minus all outgoing)
   */
  getNetTransfersForEnvelope: (budgetId: string) => {
    const { budgets } = useBudgetStore.getState();
    const { ledgerStartDate } = usePreferencesStore.getState();
    return getEnvelopeAllocation(budgetId, budgets, get().transfers, ledgerStartDate);
  },

  getEnvelopeAllocation: budgetId => {
    const { budgets } = useBudgetStore.getState();
    const { ledgerStartDate } = usePreferencesStore.getState();
    return getEnvelopeAllocation(budgetId, budgets, get().transfers, ledgerStartDate);
  },

  getEnvelopeSpent: (budgetId, expenses) => {
    const { ledgerStartDate } = usePreferencesStore.getState();
    return calculateEnvelopeSpent(budgetId, expenses, ledgerStartDate);
  },

  /**
   * Solde net d'une épargne : versements − retraits − dépenses directes (données héritées)
   * @param expenses - si absent, seul le solde des transferts est renvoyé
   */
  getEnvelopeBalance: (budgetId: string, expenses?: ExpenseInterface[]) => {
    const totalAllocated = get().getEnvelopeAllocation(budgetId);
    const { ledgerStartDate } = usePreferencesStore.getState();

    // Deduct actual spending if expenses provided
    if (expenses) {
      const spent = calculateEnvelopeSpent(budgetId, expenses, ledgerStartDate);
      return totalAllocated - spent;
    }

    return totalAllocated;
  },
}));
