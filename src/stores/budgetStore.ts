import { create } from 'zustand';
import { addDoc, collection, db, deleteDoc, doc, getDocs, updateDoc } from '../firebase';

export type BudgetType = 'capped' | 'tracking' | 'savings';

export interface BudgetInterface {
  id: string;
  name: string;
  type: BudgetType;
  amount?: number; // Plafond de dépense ou cible d'épargne
  createdAt?: string;
  /** @deprecated Ancien marquage « charge fixe » d'un budget plafonné (avant la V2, §4). */
  isFixedCharge?: boolean;
  iconName?: string;
  colorId?: string;
  colorHex?: string;
}

interface BudgetStore {
  budgets: BudgetInterface[];
  addBudget: (userId: string, budget: Omit<BudgetInterface, 'id'>) => Promise<void>;
  getAllBudgets: (userId: string) => Promise<void>;
  deleteBudget: (userId: string, budgetId: string) => Promise<void>;
  updateBudget: (
    userId: string,
    budgetId: string,
    budget: Partial<Omit<BudgetInterface, 'id' | 'createdAt'>>
  ) => Promise<void>;
  deleteAllBudgets: (userId: string) => Promise<void>;
  getBudgetById: (budgetId: string | undefined) => BudgetInterface | null;
  verifyBudgetName: () => string[];
}

export const useBudgetStore = create<BudgetStore>((set, get) => ({
  budgets: [],

  addBudget: async (userId, budget) => {
    try {
      if (
        (budget.type === 'capped' || budget.type === 'savings') &&
        (budget.amount === undefined || budget.amount === null)
      ) {
        throw new Error('Un montant est obligatoire pour ce type de catégorie');
      }

      const budgetsRef = collection(db, 'users', userId, 'budgets');
      const budgetData: any = {
        name: budget.name || '',
        type: budget.type || 'capped',
        createdAt: new Date().toISOString(),
      };

      // Ajouter amount seulement si défini
      if (budget.amount !== undefined && budget.amount !== null) {
        budgetData.amount = Number(budget.amount);
      }

      const docRef = await addDoc(budgetsRef, budgetData);

      const newBudget: BudgetInterface = {
        ...budget,
        id: docRef.id,
        createdAt: budgetData.createdAt,
      };

      set(state => ({
        budgets: [...state.budgets, newBudget],
      }));
    } catch (error) {
      console.error("Erreur lors de l'ajout du budget:", error);
      throw new Error("Erreur lors de l'ajout du budget");
    }
  },

  getAllBudgets: async userId => {
    try {
      const budgetsSnapshot = await getDocs(collection(db, 'users', userId, 'budgets'));
      const budgets = budgetsSnapshot.docs.map(doc => {
        const data = doc.data();

        // Migration automatique : si pas de type, considérer comme 'capped'
        const type: BudgetType = data.type || 'capped';

        return {
          id: doc.id,
          name: data.name || '',
          type: type,
          amount: data.amount !== undefined ? Number(data.amount) : undefined,
          createdAt: data.createdAt || '',
        };
      });
      set({ budgets });
    } catch (error) {
      console.error('Erreur lors du chargement des budgets:', error);
    }
  },

  deleteBudget: async (userId, budgetId) => {
    try {
      const docRef = doc(db, 'users', userId, 'budgets', budgetId);
      await deleteDoc(docRef);

      set(state => ({
        budgets: state.budgets.filter(budget => budget.id !== budgetId),
      }));
    } catch (error) {
      console.error('Erreur lors de la suppression du budget:', error);
      throw error;
    }
  },

  updateBudget: async (userId, budgetId, updatedBudget) => {
    try {
      if (
        (updatedBudget.type === 'capped' || updatedBudget.type === 'savings') &&
        (updatedBudget.amount === undefined || updatedBudget.amount === null)
      ) {
        throw new Error('Un montant est obligatoire pour ce type de catégorie');
      }

      const docRef = doc(db, 'users', userId, 'budgets', budgetId);

      const budgetData: any = { ...updatedBudget };
      if (budgetData.amount !== undefined && budgetData.amount !== null) {
        budgetData.amount = Number(budgetData.amount);
      }

      await updateDoc(docRef, budgetData);

      set(state => ({
        budgets: state.budgets.map(budget =>
          budget.id === budgetId ? { ...budget, ...budgetData } : budget
        ),
      }));
    } catch (error) {
      console.error('Erreur lors de la mise à jour du budget:', error);
      throw error;
    }
  },

  deleteAllBudgets: async userId => {
    try {
      const budgetsSnapshot = await getDocs(collection(db, 'users', userId, 'budgets'));
      const batchPromises = budgetsSnapshot.docs.map(docItem =>
        deleteDoc(doc(db, 'users', userId, 'budgets', docItem.id))
      );

      await Promise.all(batchPromises);

      set({ budgets: [] });
    } catch (error) {
      console.error('Erreur lors de la suppression de tous les budgets:', error);
      throw new Error('Erreur lors de la suppression de tous les budgets');
    }
  },

  getBudgetById: budgetId => {
    const allBudgets = get().budgets;
    return allBudgets.find(budget => budget.id === budgetId) || null;
  },

  verifyBudgetName: () => {
    const allBudgets = get().budgets;
    return allBudgets.map(budget => budget.name);
  },
}));
