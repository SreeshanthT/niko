import type { AccountType, InvestmentKind } from './types';

export const ACCOUNT_TYPES: Record<AccountType, { label: string; plural: string; icon: string }> = {
  bank: { label: 'Bank account', plural: 'Banks', icon: 'bank-outline' },
  cash: { label: 'Cash', plural: 'Cash in hand', icon: 'cash' },
  wallet: { label: 'Wallet', plural: 'Wallets', icon: 'wallet-outline' },
  card: { label: 'Credit card', plural: 'Credit cards', icon: 'credit-card-outline' },
};
export const INVESTMENT_KINDS: Record<InvestmentKind, { label: string; icon: string }> = {
  mutual_fund: { label: 'Mutual fund', icon: 'chart-line' },
  stocks: { label: 'Stocks', icon: 'finance' },
  fixed_deposit: { label: 'Fixed deposit', icon: 'safe' },
  recurring_deposit: { label: 'Recurring deposit', icon: 'calendar-sync-outline' },
  gold: { label: 'Gold', icon: 'gold' },
  provident_fund: { label: 'EPF or PPF', icon: 'shield-account-outline' },
  pension: { label: 'NPS or pension', icon: 'umbrella-outline' },
  chit_fund: { label: 'Chit fund', icon: 'account-cash-outline' },
  crypto: { label: 'Crypto', icon: 'bitcoin' },
  other: { label: 'Other', icon: 'treasure-chest-outline' },
};
export const CATEGORY_ICONS = [
  'basket-outline', 'silverware-fork-knife', 'coffee-outline', 'home-outline', 'lightning-bolt-outline', 'water-outline', 'wifi',
  'cellphone', 'bus', 'gas-station-outline', 'motorbike', 'car-outline', 'airplane', 'heart-pulse', 'pill', 'bank-outline',
  'account-group-outline', 'baby-carriage', 'school-outline', 'book-open-outline', 'shopping-outline', 'tshirt-crew-outline',
  'movie-open-outline', 'music', 'dumbbell', 'gift-outline', 'hands-pray', 'paw-outline', 'flower-outline', 'hammer-screwdriver',
  'printer-3d', 'laptop', 'briefcase-outline', 'storefront-outline', 'percent-outline', 'cash-plus', 'tag-outline', 'dots-horizontal',
];
