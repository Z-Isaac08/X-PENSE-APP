import { create } from 'zustand';
import { addDoc, collection, db, deleteDoc, doc, getDocs, updateDoc } from '../firebase';

export interface FixedChargeInterface {
  id: string;
  name: string; // "Loyer", "Forfait mobile", "Netflix", etc.
  amount: number;
  dueDay: number; // Jour du mois où la charge est prélevée (1-28)
  isPaid?: boolean; // Ancien champ (jamais remis à zéro) : remplacé par paidPeriods
  paidPeriods?: string[]; // Clés des périodes où la charge est payée (getPeriodKey)
  category?: string; // Catégorie d'affichage / rapport
  createdAt?: string;
}

interface FixedChargeStore {
  fixedCharges: FixedChargeInterface[];
  addFixedCharge: (
    userId: string,
    charge: Omit<FixedChargeInterface, 'id'>
  ) => Promise<FixedChargeInterface>;
  getAllFixedCharges: (userId: string) => Promise<void>;
  deleteFixedCharge: (userId: string, chargeId: string) => Promise<void>;
  updateFixedCharge: (
    userId: string,
    chargeId: string,
    charge: Partial<Omit<FixedChargeInterface, 'id'>>
  ) => Promise<void>;
  togglePaidStatus: (userId: string, chargeId: string, periodKey: string) => Promise<void>;
  deleteAllFixedCharges: (userId: string) => Promise<void>;
  getTotalFixedCharges: () => number;
}

export const useFixedChargeStore = create<FixedChargeStore>((set, get) => ({
  fixedCharges: [],

  addFixedCharge: async (userId, charge) => {
    try {
      const chargesRef = collection(db, 'users', userId, 'fixedCharges');
      const dataToSave = {
        ...charge,
        amount: Number(charge.amount),
        dueDay: Math.max(1, Math.min(28, Number(charge.dueDay) || 1)),
        paidPeriods: charge.paidPeriods ?? [],
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(chargesRef, dataToSave);
      const newCharge: FixedChargeInterface = {
        ...dataToSave,
        id: docRef.id,
      };

      set(state => ({
        fixedCharges: [...state.fixedCharges, newCharge],
      }));

      return newCharge;
    } catch (error) {
      console.error('Erreur lors de l’ajout de la charge fixe:', error);
      throw new Error('Impossible d’ajouter la charge fixe');
    }
  },

  getAllFixedCharges: async userId => {
    try {
      const snapshot = await getDocs(collection(db, 'users', userId, 'fixedCharges'));
      const fixedCharges = snapshot.docs.map(
        docItem =>
          ({
            id: docItem.id,
            ...docItem.data(),
          }) as FixedChargeInterface
      );
      set({ fixedCharges });
    } catch (error) {
      console.error('Erreur lors du chargement des charges fixes:', error);
    }
  },

  deleteFixedCharge: async (userId, chargeId) => {
    try {
      const chargeRef = doc(db, 'users', userId, 'fixedCharges', chargeId);
      await deleteDoc(chargeRef);

      set(state => ({
        fixedCharges: state.fixedCharges.filter(c => c.id !== chargeId),
      }));
    } catch (error) {
      console.error('Erreur lors de la suppression de la charge fixe:', error);
      throw error;
    }
  },

  updateFixedCharge: async (userId, chargeId, updatedCharge) => {
    try {
      const chargeRef = doc(db, 'users', userId, 'fixedCharges', chargeId);
      const dataToUpdate = { ...updatedCharge };
      if (dataToUpdate.amount !== undefined) {
        dataToUpdate.amount = Number(dataToUpdate.amount);
      }
      if (dataToUpdate.dueDay !== undefined) {
        dataToUpdate.dueDay = Math.max(1, Math.min(28, Number(dataToUpdate.dueDay)));
      }

      await updateDoc(chargeRef, dataToUpdate);

      set(state => ({
        fixedCharges: state.fixedCharges.map(c =>
          c.id === chargeId ? { ...c, ...dataToUpdate } : c
        ),
      }));
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la charge fixe:', error);
      throw error;
    }
  },

  // Le statut « payée » vaut pour une période donnée : il repart à zéro à la suivante
  togglePaidStatus: async (userId, chargeId, periodKey) => {
    const charge = get().fixedCharges.find(c => c.id === chargeId);
    if (!charge) return;

    try {
      const current = charge.paidPeriods ?? [];
      const paidPeriods = current.includes(periodKey)
        ? current.filter(key => key !== periodKey)
        : [...current, periodKey];
      const chargeRef = doc(db, 'users', userId, 'fixedCharges', chargeId);
      await updateDoc(chargeRef, { paidPeriods });

      set(state => ({
        fixedCharges: state.fixedCharges.map(c => (c.id === chargeId ? { ...c, paidPeriods } : c)),
      }));
    } catch (error) {
      console.error('Erreur lors du basculement du statut de paiement:', error);
      throw error;
    }
  },

  deleteAllFixedCharges: async userId => {
    try {
      const snapshot = await getDocs(collection(db, 'users', userId, 'fixedCharges'));
      const deletePromises = snapshot.docs.map(docItem =>
        deleteDoc(doc(db, 'users', userId, 'fixedCharges', docItem.id))
      );

      await Promise.all(deletePromises);
      set({ fixedCharges: [] });
    } catch (error) {
      console.error('Erreur lors de la suppression de toutes les charges fixes:', error);
      throw new Error('Erreur lors de la suppression de toutes les charges fixes');
    }
  },

  getTotalFixedCharges: () => {
    return get().fixedCharges.reduce((sum, c) => sum + (c.amount || 0), 0);
  },
}));

export const isFixedChargePaidForPeriod = (charge: FixedChargeInterface, periodKey: string) =>
  (charge.paidPeriods ?? []).includes(periodKey);
