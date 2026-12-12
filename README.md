# SPORTON

A self-contained workout tracker: log sets, time sets and rest, chart progress.
All data is stored locally in your browser (`localStorage`); use the JSON backup to move it between devices.

**Open it:** https://kaasgezicht.github.io/iron-log/

## Android app (recommended on Android)

Reliable reminders, a rest timer on your lock screen, a home-screen widget and export straight to your phone.

1. On your phone, open https://github.com/kaasgezicht/iron-log/releases/tag/app-latest and download **sporton.apk**.
2. Open it and allow "install unknown apps" for your browser when asked.
3. Moving from the browser version? In the browser app: Settings → *Export backup*. In the Android app: Settings → *Restore backup*.

The app updates itself: new versions download in the background and are used the next time you open it. The app code lives in `app/`, and GitHub Actions builds it on every push.

One-time setup for the build: add the repository secrets `SPORTON_KEYSTORE_B64` and `SPORTON_KEY_PASS` (Settings → Secrets and variables → Actions). That's the app's signing key. Keep a copy: every APK must be signed with the same key.

## Install as a web app (Chrome)

- **Desktop:** open the link, then click the install icon at the right of the address bar (or ⋮ menu → *Cast, save and share* → *Install page as app*).
- **Android:** open the link, ⋮ menu → *Add to Home screen* → *Install*.

After installing it opens in its own window and works offline.

## Updating

Edit the files, then bump `VERSION` in `sw.js` so installed copies refresh their offline cache.
