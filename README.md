# NiKo (നികോ)

Budget, accounts, investments, emergency fund and planned purchases in one app for Android and iOS. Everything is stored on the phone: no sign-up, no server, and on Android no internet permission.

The name joins *nidhi* (treasure) and *kosham* (treasury).

<p>
<img src="docs/screenshots/home.png" width="200" alt="Home: net worth divided into banks, cash, emergency fund and investments">
<img src="docs/screenshots/budget.png" width="200" alt="Monthly budget by category">
<img src="docs/screenshots/purchase.png" width="200" alt="A purchase plan with item budgets">
<img src="docs/screenshots/emergency.png" width="200" alt="Emergency fund progress">
</p>

The screenshots use made-up figures. Scope, rules and roadmap are in [docs/PLAN.md](docs/PLAN.md).

## Try it

**Android:** [download NiKo.apk](../../releases/latest/download/NiKo.apk) on the phone and open it. Every version is under [Releases](../../releases). The APK is signed with a public test key, so install it only from this repository.

**iPhone, or Android without installing the APK:** install Expo Go, then run:

```bash
npm install
npx expo start
```

Scan the QR code with the phone's camera (iPhone) or with Expo Go (Android). The phone and computer must be on the same Wi-Fi. Data in Expo Go is separate from an installed NiKo and is **not encrypted**, so use made-up figures there.

## Develop

Needs Node 22.13 or newer.

```bash
npm test            # money rules, database, backup
npm run typecheck
npm run web         # quick look in a browser
```

| Folder | What is in it |
| --- | --- |
| `src/app` | Screens, one file per route |
| `src/components` | Shared interface pieces |
| `src/lib` | Calculations, money, dates, backup. No interface code |
| `src/db` | SQLite schema and migrations |

To change the database, add a migration at the end of `MIGRATIONS` in `src/db/schema.ts`. Never edit one that has shipped.

`npx expo run:android` needs the internet permission to reach your computer. Remove it from `blockedPermissions` in `app.json` while you use that command.

## Release a version

Raise `version` and `android.versionCode` in `app.json`, write `docs/releases/v<version>.md`, and push to `main`. When every check passes, the APK is published under Releases.

## Security

See [SECURITY.md](SECURITY.md) for what is protected, what is not, and how to report a problem.

## Store builds

These need an [Expo account](https://expo.dev), a Google Play developer account and an Apple Developer Program membership:

```bash
npx eas-cli@latest build --platform all
```
