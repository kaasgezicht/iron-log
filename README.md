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

## Coach tips: building back up after a break

The coaches' recovery tips include advice on returning after a long break. Tendons adapt more slowly than muscle, so the advice is to add weight gradually and avoid sudden big weeks. Sources:
- Muscle–tendon mismatch: [Mersmann 2017](https://www.frontiersin.org/articles/10.3389/fphys.2017.00987/full), [PMC11519156](https://pmc.ncbi.nlm.nih.gov/articles/PMC11519156)
- Tendon time course: [Heinemeier & Kjaer](https://www.researchgate.net/profile/Katja-Heinemeier-2/publication/51177128_In_vivo_investigation_of_tendon_responses_to_mechanical_loading/links/53e476540cf21cc29fc8f8b7/In-vivo-investigation-of-tendon-responses-to-mechanical-loading.pdf), [Kubo 2010](https://pubmed.ncbi.nlm.nih.gov/19996769/), [detraining review](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4770795/)
- Soreness as a poor guide: [Nosaka 2002](https://pubmed.ncbi.nlm.nih.gov/12453160/)
- Load spikes: [PMC4789704](https://pmc.ncbi.nlm.nih.gov/articles/PMC4789704), [2025 meta-analysis](https://pubmed.ncbi.nlm.nih.gov/41029871/)
- Pain monitoring: [pain-monitoring model in tendinopathy](https://pmc.ncbi.nlm.nih.gov/articles/PMC5118437), [Cook & Purdam 2009](https://bjsm.bmj.com/content/43/6/409.full)
