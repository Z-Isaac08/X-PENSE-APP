import { create } from 'zustand';
import { addDoc, collection, db, deleteDoc, doc, getDocs, updateDoc } from '../firebase';

export interface FixedChargeInterface {
  id: string;
  name: string; // "Loyer", "Forfait mobile", "Netflix", etc.
  amount: number;
  dueDay: number; // Jour du mois où la charge est prélevée (1-31 ; mois plus court : dernier jour)
  isPaid?: boolean; // Ancien champ (jamais remis à zéro) : remplacé par paidPeriods
  paidPeriods?: string[]; // Clés des périodes où la charge est payée (getPeriodKey)
  category?: string; // Catégorie d'affichage / rapport
  createdAt?: string;
  // Date de clôture : les échéances passées restent dans le grand livre, plus aucune ensuite.
  // Supprimer ou modifier le montant d'une charge ne doit jamais réécrire le passé.
  endedAt?: string;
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
  endFixedCharge: (userId: string, chargeId: string) => Promise<void>;
  replaceFixedCharge: (
    userId: string,
    chargeId: string,
    charge: Pick<FixedChargeInterface, 'name' | 'amount' | 'dueDay'>
  ) => Promise<FixedChargeInterface>;
  deleteAllFixedCharges: (userId: string) => Promise<void>;
}

export const useFixedChargeStore = create<FixedChargeStore>((set, get) => ({
  fixedCharges: [],

  addFixedCharge: async (userId, charge) => {
    try {
      const chargesRef = collection(db, 'users', userId, 'fixedCharges');
      const dataToSave = {
        ...charge,
        amount: Number(charge.amount),
        dueDay: Math.max(1, Math.min(31, Number(charge.dueDay) || 1)),
        paidPeriods: charge.paidPeriods ?? [],
        // Une charge créée après son échéance peut partir du début de la période (échéance à déduire)
        createdAt: charge.createdAt ?? new Date().toISOString(),
      };

      const docRef = await addDoc(
        chargesRef,
        Object.fromEntries(Object.entries(dataToSave).filter(([, v]) => v !== undefined))
      );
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
        dataToUpdate.dueDay = Math.max(1, Math.min(31, Number(dataToUpdate.dueDay)));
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

  endFixedCharge: async (userId, chargeId) => {
    const endedAt = new Date().toISOString();
    await updateDoc(doc(db, 'users', userId, 'fixedCharges', chargeId), { endedAt });
    set(state => ({
      fixedCharges: state.fixedCharges.map(c => (c.id === chargeId ? { ...c, endedAt } : c)),
    }));
  },

  // Nouveau montant ou nouveau jour : l'ancienne charge est clôturée, une nouvelle prend le relais
  replaceFixedCharge: async (userId, chargeId, charge) => {
    const previous = get().fixedCharges.find(c => c.id === chargeId);
    await get().endFixedCharge(userId, chargeId);
    return get().addFixedCharge(userId, {
      ...charge,
      category: previous?.category,
      paidPeriods: previous?.paidPeriods ?? [],
    });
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

}));

export const isFixedChargePaidForPeriod = (charge: FixedChargeInterface, periodKey: string) =>
  (charge.paidPeriods ?? []).includes(periodKey);

export const isFixedChargeActive = (charge: FixedChargeInterface) => !charge.endedAt;
