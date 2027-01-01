import type { Minor } from './types';

export type CurrencyCode = 'INR' | 'AED' | 'USD' | 'EUR' | 'GBP' | 'SAR' | 'QAR' | 'SGD';
export const CURRENCIES: Record<CurrencyCode, { symbol: string; name: string }> = {
  INR: { symbol: '₹', name: 'Indian rupee' },
  AED: { symbol: 'AED ', name: 'UAE dirham' },
  SAR: { symbol: 'SAR ', name: 'Saudi riyal' },
  QAR: { symbol: 'QAR ', name: 'Qatari riyal' },
  USD: { symbol: '$', name: 'US dollar' },
  EUR: { symbol: '€', name: 'Euro' },
  GBP: { symbol: '£', name: 'British pound' },
  SGD: { symbol: 'S$', name: 'Singapore dollar' },
};

/** Largest amount accepted, 9,999 crore. Keeps every sum inside safe integers. */
export const MAX_MINOR = 9_999_00_00_000_00;

function group(digits: string, currency: CurrencyCode): string {
  if (currency !== 'INR') return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (digits.length <= 3) return digits;
  const head = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${head},${digits.slice(-3)}`;
}

/** 12345650 -> ₹1,23,456.50. Whole amounts drop the decimals. */
export function formatMoney(minor: Minor, currency: CurrencyCode = 'INR', opts: { sign?: boolean } = {}): string {
  const abs = Math.abs(Math.round(minor));
  const fraction = abs % 100;
  const text = group(String(Math.floor(abs / 100)), currency) + (fraction ? `.${String(fraction).padStart(2, '0')}` : '');
  const sign = minor < 0 ? '−' : opts.sign && minor > 0 ? '+' : '';
  return `${sign}${CURRENCIES[currency].symbol}${text}`;
}

/** Short form for tight spaces: ₹4.2L, ₹1.35Cr, $12.4K. */
export function formatCompact(minor: Minor, currency: CurrencyCode = 'INR'): string {
  const major = Math.abs(minor) / 100;
  const steps: [number, string][] =
    currency === 'INR' ? [[1e7, 'Cr'], [1e5, 'L']] : [[1e9, 'B'], [1e6, 'M'], [1e5, 'K']];
  const step = steps.find(([size]) => major >= size);
  if (!step) return formatMoney(Math.round(minor / 100) * 100, currency);
  const divisor = step[1] === 'K' ? 1e3 : step[0];
  // Truncate, so a balance is never shown as more than it is.
  const value = Math.floor((major / divisor) * 100 + 1e-6) / 100;
  return `${minor < 0 ? '−' : ''}${CURRENCIES[currency].symbol}${value}${step[1]}`;
}

/** Reads what a person types ("1,23,456.5"). Returns null when it is not a valid amount. */
export function parseMoney(text: string): Minor | null {
  const clean = text.replace(/[,\s₹$€£]/g, '');
  if (!/^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(clean)) return null;
  const [whole, fraction = ''] = clean.split('.');
  const minor = Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'));
  return minor <= MAX_MINOR ? minor : null;
}

/** Value for an editable field: 12345650 -> "123456.50". */
export function toInput(minor: Minor): string {
  const abs = Math.abs(minor);
  const fraction = abs % 100;
  return `${Math.floor(abs / 100)}${fraction ? `.${String(fraction).padStart(2, '0')}` : ''}`;
}

export const percent = (n: number): string => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)}%`;
