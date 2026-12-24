import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const memory = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => memory.set(k, v),
    removeItem: (k: string) => memory.delete(k),
  };
});

import { useCurrencyStore } from './stores/currencyStore';
import { amountInputMode, cleanAmountInput, formatAmountInput, formatCurrency } from './utils';

describe('affichage des montants', () => {
  it('EUR : centimes conservés, deux chiffres quand il y en a', () => {
    useCurrencyStore.setState({ currency: 'EUR' });
    expect(formatCurrency(57.51)).toBe('57,51 €');
    expect(formatCurrency(57.5)).toBe('57,50 €');
    expect(formatCurrency(58)).toBe('58 €');
    expect(formatCurrency(7.18875)).toBe('7,19 €');
    expect(formatCurrency(1234.5)).toBe('1 234,50 €');
  });
  it('FCFA : entier arrondi', () => {
    useCurrencyStore.setState({ currency: 'FCFA' });
    expect(formatCurrency(88456.4)).toBe('88 456 FCFA');
  });
});

describe('saisie des montants en FCFA (entiers, points pour les milliers)', () => {
  it('formate et relit sans changement par rapport à avant', () => {
    expect(formatAmountInput('1500000', 'FCFA')).toBe('1.500.000');
    expect(cleanAmountInput('1.500.000', 'FCFA')).toBe(1500000);
  });
  it('ignore virgules et lettres', () => {
    expect(formatAmountInput('12,5a', 'FCFA')).toBe('125');
  });
  it('clavier numérique', () => {
    expect(amountInputMode('FCFA')).toBe('numeric');
  });
});

describe('saisie des montants en euros (décimales)', () => {
  it('accepte la virgule et le point comme séparateur décimal', () => {
    expect(formatAmountInput('12,5', 'EUR')).toBe('12,5');
    expect(formatAmountInput('12.5', 'EUR')).toBe('12,5');
    expect(cleanAmountInput('12,5', 'EUR')).toBe(12.5);
  });
  it('groupe les milliers avec une espace et limite à 2 décimales', () => {
    expect(formatAmountInput('1234,567', 'EUR')).toBe('1 234,56');
    expect(cleanAmountInput('1 234,56', 'EUR')).toBe(1234.56);
  });
  it('garde la virgule tapée en dernier pour continuer la saisie', () => {
    expect(formatAmountInput('12,', 'EUR')).toBe('12,');
    expect(formatAmountInput(',5', 'EUR')).toBe('0,5');
  });
  it('un seul séparateur décimal', () => {
    expect(formatAmountInput('1,2,3', 'EUR')).toBe('1,23');
  });
  it('relit un montant enregistré (nombre JavaScript)', () => {
    expect(formatAmountInput(String(1234.5), 'EUR')).toBe('1 234,5');
    expect(formatAmountInput(String(80), 'EUR')).toBe('80');
  });
  it('clavier décimal (avec la virgule sur mobile)', () => {
    expect(amountInputMode('EUR')).toBe('decimal');
  });
  it('champ vide', () => {
    expect(formatAmountInput('', 'EUR')).toBe('');
    expect(cleanAmountInput('', 'EUR')).toBe(0);
  });
});
