# NiKo plan

NiKo (നികോ) takes its name from *nidhi*, treasure, and *kosham*, treasury. One app answers four questions: what do I have, where does it go, what am I saving for, and am I safe if my income stops?

## Decisions

| Decision | Choice | Why |
| --- | --- | --- |
| Framework | React Native with Expo and TypeScript | One codebase for Android and iOS, and iPhone testing without a Mac |
| Storage | Encrypted SQLite on the phone, no server | Works offline, has no running cost, and financial data stays with its owner |
| Amounts | Whole paise, never decimals | No rounding errors |
| Backup | A password-protected file the user keeps, plus CSV export | Protects against a lost phone until sync exists |
| Bank links | None. Entries are typed in | Reading bank data in India needs a licensed Account Aggregator partner |

## What version 1 does

- **Accounts**: any number of bank accounts, wallets and credit cards, plus cash in hand. Move money between them and correct a balance that has drifted.
- **Entries**: spent, received, moved, invested. Monthly view and search across all months.
- **Budget**: a monthly limit per category that repeats until changed, with what is left per day.
- **Investments**: funds, stocks, deposits, gold, EPF, NPS, chit funds and more. Money in, money out, current value and gain.
- **Emergency fund**: a target in months of essential spending, and money set aside inside existing accounts or deposits.
- **Purchases**: a plan with an overall budget and items with their own budgets. Buying an item records the expense.
- **Safety**: app lock, backup and restore.

## Rules the numbers follow

1. Balance = opening balance + every entry. Nothing else changes it.
2. Moving money, investing and correcting a balance are not spending.
3. Spending on a card counts on the day of purchase. Paying the card bill is a move, so it is not counted twice.
4. Net worth = everything owned − everything owed. The emergency fund is part of it, not extra.
5. Free to use = bank, wallet and cash − emergency fund − card dues.
6. Money set aside never counts for more than what is really there.
7. An investment is worth the last value entered, plus money moved since that day.
8. Essential spending is the average of up to three finished months, and the essential budgets until then.

These rules live in `src/lib/calc.ts` and are tested in `src/__tests__/core.test.ts`.

## Data

`accounts`, `categories`, `transactions`, `budgets`, `investments`, `earmarks` (money set aside), `plans`, `planItems`, `settings`. An expense points to the planned item it paid for, so "bought" is never stored separately and cannot disagree with the entries.

## Next

1. Repeating entries: salary, rent, EMI, SIP, with reminders
2. Automatic encrypted backup to Google Drive or iCloud
3. Charts: spending by month, net worth over time
4. Malayalam interface
5. Budget month that starts on salary day
6. Store release: signing keys, privacy policy, store listings
