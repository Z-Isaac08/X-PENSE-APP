import { create } from 'zustand';
import { addDoc, collection, db, deleteDoc, doc, getDocs, updateDoc } from '../firebase';

/**
 * Envelope Model: Incomes flow to the "pot" (global remaining budget), never to a budget/category.
 * source: Free text describing where money comes from (e.g., "Salary", "Uncle", "Freelance project")
 * name & budget: kept as optional for backward compatibility
 */
export interface IncomeInterface {
  id: string;
  source: string; // "Salary", "Bourse", "Aid", "Job", etc. (free text)
  name?: string; // Optional alias for backward compatibility
  amount: number;
  date: string; // ISO format
  budget?: string; // Optional legacy field
}

interface IncomeStore {
  incomes: IncomeInterface[];
  addIncome: (
    userId: string,
    income: { source?: string; name?: string; amount: number; date: string; budget?: string }
  ) => Promise<IncomeInterface>;
  getAllIncomes: (userId: string) => Promise<void>;
  deleteIncome: (userId: string, incomeId: string) => Promise<void>;
  updateIncome: (
    userId: string,
    incomeId: string,
    income: Partial<Omit<IncomeInterface, 'id'>>
  ) => Promise<void>;
  deleteAllIncomes: (userId: string) => Promise<void>;
  getTotalIncomes: (incomesArray?: IncomeInterface[]) => number;
  getIncomeBudget: (budgetId: string) => number;
  deleteIncomesByBudget: (userId: string, budgetId: string) => Promise<void>;
}

export const useIncomeStore = create<IncomeStore>((set, get) => ({
  incomes: [],

  addIncome: async (userId, income): Promise<IncomeInterface> => {
    try {
      const sourceText = income.source || income.name || 'Revenu';
      const incomesRef = collection(db, 'users', userId, 'incomes');
      const dataToSave = {
        source: sourceText,
        name: sourceText,
        amount: Number(income.amount),
        date: income.date || new Date().toISOString(),
        ...(income.budget ? { budget: income.budget } : {}),
      };

      const docRef = await addDoc(incomesRef, dataToSave);
      const createdIncome: IncomeInterface = { ...dataToSave, id: docRef.id };

      set(state => ({
        incomes: [createdIncome, ...state.incomes],
      }));

      return createdIncome;
    } catch (error) {
      console.error('Error adding income:', error);
      throw new Error('Could not add income');
    }
  },

  getAllIncomes: async userId => {
    try {
      const incomesSnapshot = await getDocs(collection(db, 'users', userId, 'incomes'));
      const incomes = incomesSnapshot.docs.map(docItem => {
        const data = docItem.data();
        const sourceText = data.source || data.name || 'Revenu';
        return {
          id: docItem.id,
          ...data,
          source: sourceText,
          name: sourceText,
          amount: Number(data.amount) || 0,
        } as IncomeInterface;
      });
      set({ incomes });
    } catch (error) {
      console.error('Error loading incomes:', error);
    }
  },

  deleteIncome: async (userId, incomeId) => {
    try {
      const incomeRef = doc(db, 'users', userId, 'incomes', incomeId);
      await deleteDoc(incomeRef);

      set(state => ({
        incomes: state.incomes.filter(income => income.id !== incomeId),
      }));
    } catch (error) {
      console.error('Error deleting income:', error);
      throw error;
    }
  },

  updateIncome: async (userId, incomeId, updatedIncome) => {
    try {
      const incomeRef = doc(db, 'users', userId, 'incomes', incomeId);
      const dataToUpdate = { ...updatedIncome };
      if (dataToUpdate.source) {
        dataToUpdate.name = dataToUpdate.source;
      }

      await updateDoc(incomeRef, dataToUpdate);

      set(state => ({
        incomes: state.incomes.map(income =>
          income.id === incomeId ? { ...income, ...dataToUpdate } : income
        ),
      }));
    } catch (error) {
      console.error('Error updating income:', error);
      throw error;
    }
  },

  deleteAllIncomes: async userId => {
    try {
      const incomesSnapshot = await getDocs(collection(db, 'users', userId, 'incomes'));
      const batchPromises = incomesSnapshot.docs.map(docItem =>
        deleteDoc(doc(db, 'users', userId, 'incomes', docItem.id))
      );

      await Promise.all(batchPromises);
      set({ incomes: [] });
    } catch (error) {
      console.error('Error deleting all incomes:', error);
      throw new Error('Error deleting all incomes');
    }
  },

  getTotalIncomes: (incomesArray?: IncomeInterface[]) => {
    const incomes = incomesArray ?? get().incomes;
    return incomes.reduce((sum, income) => sum + (income.amount || 0), 0);
  },

  getIncomeBudget: (budgetId: string) => {
    const incomes = get().incomes;
    return incomes
      .filter(inc => inc.budget === budgetId)
      .reduce((sum, inc) => sum + (inc.amount || 0), 0);
  },

  deleteIncomesByBudget: async (userId: string, budgetId: string) => {
    try {
      const incomesToDelete = get().incomes.filter(inc => inc.budget === budgetId);
      const deletePromises = incomesToDelete.map(inc =>
        deleteDoc(doc(db, 'users', userId, 'incomes', inc.id))
      );
      await Promise.all(deletePromises);

      set(state => ({
        incomes: state.incomes.filter(inc => inc.budget !== budgetId),
      }));
    } catch (error) {
      console.error('Error deleting incomes by budget:', error);
    }
  },
}));
