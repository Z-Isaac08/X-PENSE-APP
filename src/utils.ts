import { type CurrencyType, useCurrencyStore } from "./stores/currencyStore";

// ✅ Format d'affichage "30 juin 2025"
export function formatDateDisplay(date: Date | string | number): string {
  const d = new Date(date);
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

// ✅ Pour parser une string '2025-06-30' (par exemple depuis un input ou Firestore string brute)
export function parseIsoDate(isoString: string): Date {
  return new Date(isoString);
}

// 🔠 Capitalisation
export function capitalizeFirstLetter(str: string): string {
  if (typeof str !== 'string' || str.length === 0) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

// 💰 Currency formatting
export function formatCurrency(amount: number): string {
  const currency = useCurrencyStore.getState().currency;
  if (currency === 'EUR') {
    // Centimes : \u00ab 58 \u20ac \u00bb pour un montant rond, sinon toujours deux chiffres (\u00ab 57,50 \u20ac \u00bb)
    const cents = Math.round(amount * 100) / 100;
    const digits = Number.isInteger(cents) ? 0 : 2;
    return cents.toLocaleString('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).replace(/[\u00a0\u202f]/g, ' ');
  }
  // En FCFA, pas de décimales : arrondi à l'entier le plus proche
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('fr-FR').replace(/[\u00a0\u202f]/g, ' ')} FCFA`;
}

const activeCurrency = (): CurrencyType => useCurrencyStore.getState().currency;

/**
 * Format d'affichage d'un champ de montant, selon la devise :
 * - FCFA : entiers, points pour les milliers (1.500.000) ;
 * - EUR : décimales autorisées, virgule ou point tapés deviennent une virgule,
 *   2 décimales au plus, espaces pour les milliers (1 234,56).
 */
export function formatAmountInput(value: string, currency: CurrencyType = activeCurrency()): string {
  if (currency !== 'EUR') {
    const rawValue = value.replace(/\D/g, '');
    if (!rawValue) return '';
    return rawValue.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  const cleaned = value.replace(/[^\d.,]/g, '');
  const separator = cleaned.search(/[.,]/);
  const integerDigits = (separator === -1 ? cleaned : cleaned.slice(0, separator)).replace(/^0+(?=\d)/, '');
  const decimals = separator === -1 ? null : cleaned.slice(separator + 1).replace(/[.,]/g, '').slice(0, 2);
  if (!integerDigits && decimals === null) return '';
  const grouped = (integerDigits || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decimals === null ? grouped : `${grouped},${decimals}`;
}

/**
 * Relit un champ de montant formaté et renvoie un nombre (arrondi au centime en euros).
 */
export function cleanAmountInput(value: string, currency: CurrencyType = activeCurrency()): number {
  // \s couvre aussi les espaces insécables (U+00A0, U+202F)
  if (currency !== 'EUR') {
    return parseFloat(value.replace(/[.\s]/g, '')) || 0;
  }
  const normalized = value.replace(/\s/g, '').replace(',', '.');
  return Math.round((parseFloat(normalized) || 0) * 100) / 100;
}

/** Clavier mobile adapté : avec la virgule en euros, chiffres seuls en FCFA. */
export function amountInputMode(currency: CurrencyType = activeCurrency()): 'decimal' | 'numeric' {
  return currency === 'EUR' ? 'decimal' : 'numeric';
}

// 📊 Percentage formatting
export function formatPercentage(value: number): string {
  return `${value.toFixed(1)}%`;
}

/** Exemple affiché dans un champ de montant vide. */
export function amountPlaceholder(currency: CurrencyType = activeCurrency()): string {
  return currency === 'EUR' ? '0,00' : '0';
}
