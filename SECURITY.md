# Security

## What protects your data

- **Database**: encrypted with SQLCipher (AES-256). The random key is kept in the Android Keystore or iOS Keychain.
- **Backups**: encrypted with your password by SQLCipher (PBKDF2-HMAC-SHA512 with 256,000 rounds, then AES-256). A changed file is refused. You can choose to skip the password; the file is then readable by anyone.
- **App lock**: fingerprint, face or passcode, asked again after 30 seconds away. The app switcher shows a cover, and Android also blocks screenshots while the lock is on.
- **Network**: NiKo has no server and no tracking. The Android app does not ask for internet access, so it cannot send data anywhere by itself.
- **Android cloud backup** is off, so an unprotected copy is not uploaded.
- **Code**: every push is checked for vulnerable packages and scanned with CodeQL, and the Android app is run on an emulated phone.

## What is not protected

- CSV exports are ordinary spreadsheet files.
- Expo Go cannot encrypt the database. Use it only with made-up figures.
- The APK from GitHub Actions is signed with a public test key, so it does not prove who built it. Install it only from this repository.
- A phone that is rooted, or unlocked in someone else's hands with app lock off, can show everything.
- A forgotten backup password cannot be recovered.

## Report a problem

Use **Security > Report a vulnerability** on GitHub if it is offered. Otherwise open an issue that asks for a private contact, without the details.
