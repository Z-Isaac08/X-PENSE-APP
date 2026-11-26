import { create } from "zustand";

export type NumberFormatType = "space" | "comma";
export type DateFormatType = "DD/MM/YYYY" | "MM/DD/YYYY";
export type ProfileType = "student" | "young_pro";

interface PreferencesStore {
  numberFormat: NumberFormatType;
  dateFormat: DateFormatType;
  fiscalMonthStart: number;
  notificationsEnabled: boolean;
  hasCompletedOnboarding: boolean;
  initialBalance: number;
  profileType: ProfileType;
  ledgerStartDate?: string;
  setNumberFormat: (format: NumberFormatType) => void;
  setDateFormat: (format: DateFormatType) => void;
  setFiscalMonthStart: (day: number) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setHasCompletedOnboarding: (completed: boolean) => void;
  setInitialBalance: (amount: number) => void;
  setProfileType: (type: ProfileType) => void;
  setLedgerStartDate: (date: string) => void;
}

export const usePreferencesStore = create<PreferencesStore>((set) => {
  const savedNumberFormat = (localStorage.getItem("pref_numberFormat") as NumberFormatType) || "space";
  const savedDateFormat = (localStorage.getItem("pref_dateFormat") as DateFormatType) || "DD/MM/YYYY";
  const savedFiscalMonthStart = parseInt(localStorage.getItem("pref_fiscalMonthStart") || "1", 10);
  const savedNotificationsEnabled = localStorage.getItem("pref_notificationsEnabled") === "true";
  const savedOnboarding = localStorage.getItem("pref_hasCompletedOnboarding") === "true";
  const savedInitialBalance = parseFloat(localStorage.getItem("pref_initialBalance") || "0");
  const savedProfileType = (localStorage.getItem("pref_profileType") as ProfileType) || "student";
  const savedLedgerStartDate = localStorage.getItem("pref_ledgerStartDate") || undefined;

  return {
    numberFormat: savedNumberFormat,
    dateFormat: savedDateFormat,
    fiscalMonthStart: savedFiscalMonthStart,
    notificationsEnabled: savedNotificationsEnabled,
    hasCompletedOnboarding: savedOnboarding,
    initialBalance: isNaN(savedInitialBalance) ? 0 : savedInitialBalance,
    profileType: savedProfileType,
    ledgerStartDate: savedLedgerStartDate,

    setNumberFormat: (format: NumberFormatType) => {
      localStorage.setItem("pref_numberFormat", format);
      set({ numberFormat: format });
    },
    setDateFormat: (format: DateFormatType) => {
      localStorage.setItem("pref_dateFormat", format);
      set({ dateFormat: format });
    },
    setFiscalMonthStart: (day: number) => {
      localStorage.setItem("pref_fiscalMonthStart", day.toString());
      set({ fiscalMonthStart: day });
    },
    setNotificationsEnabled: (enabled: boolean) => {
      localStorage.setItem("pref_notificationsEnabled", enabled.toString());
      set({ notificationsEnabled: enabled });
    },
    setHasCompletedOnboarding: (completed: boolean) => {
      localStorage.setItem("pref_hasCompletedOnboarding", completed.toString());
      set({ hasCompletedOnboarding: completed });
    },
    setInitialBalance: (amount: number) => {
      localStorage.setItem("pref_initialBalance", amount.toString());
      set({ initialBalance: amount });
    },
    setProfileType: (type: ProfileType) => {
      localStorage.setItem("pref_profileType", type);
      set({ profileType: type });
    },
    setLedgerStartDate: (date: string) => {
      localStorage.setItem("pref_ledgerStartDate", date);
      set({ ledgerStartDate: date });
    },
  };
});
