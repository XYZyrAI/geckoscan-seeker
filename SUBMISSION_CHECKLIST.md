# Superteam Earn Submission Checklist — Long Tail: Seeker Mobile Apps with CoinGecko Data

**Deadline:** December 15, 2026 (23:59 UTC)
**Listing:** https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data/

---

## Pre-Submission Verification (Already Completed Locally)
- [x] Scaffolded from official `npx solana-mobile@latest create --template expo-kit-wallet`
- [x] Native Android Expo/React Native app (not a PWA or wrapped web app)
- [x] Real CoinGecko API integration (`onchain/networks/solana/*`, `/coins/markets?category=tokenized-assets`, `/simple/price`)
- [x] API keys kept strictly out of the APK (`proxy/` server holds `COINGECKO_PRO_API_KEY` / `COINGECKO_DEMO_API_KEY`)
- [x] CoinGecko & GeckoTerminal attribution rendered on every data screen (`<CoinGeckoAttribution />`)
- [x] Real Mobile Wallet Adapter flow (Connect, Sign-In, Sign Message, Sign & Send Memo Attestation)
- [x] Seeker bonus features (`SKR` mint quick-scan, `@solana-mobile/skr-domain`, `@solana-mobile/skr-genesis-token`)
- [x] `.env.example` included with zero real secrets
- [x] `README.md` includes "How CoinGecko API is used", "How Solana Mobile is used", setup steps, and Dec 1+ build notes
- [x] Automated unit tests, TypeScript check (`tsc --noEmit`), and ESLint (`npm run lint:check`) passing

---

## Remaining User Actions Before Dec 15 Deadline
1. **Create Public GitHub Repository & Push**:
   - Initialize git inside `work/superteam-longtail/` (or push `work/superteam-longtail/` as its own clean public repository):
     ```bash
     cd work/superteam-longtail
     git init
     git add .
     git commit -m "feat: GeckoScan Seeker - Solana Mobile + CoinGecko hackathon app"
     git remote add origin https://github.com/<YOUR_USER>/geckoscan-seeker.git
     git push -u origin main
     ```
2. **Build & Attach Installable APK**:
   - **Option A (GitHub Actions — automated)**: Wait for `.github/workflows/build-apk.yml` to finish on `main`, download `geckoscan-seeker-release-apk`, and upload it as a **GitHub Release** (`v1.0.0`) so judges can download the `.apk` directly from the README link.
   - **Option B (Expo EAS)**: Run `cd app && npx eas-cli build -p android --profile preview` and upload the resulting `.apk` to GitHub Releases.
3. **(Optional) Deploy CoinGecko Proxy**:
   - Deploy `proxy/` to Render / Railway / Fly.io with your `COINGECKO_PRO_API_KEY` (Analyst plan) so the app uses Analyst limits instead of public fallback.
4. **Capture 2–4 Screenshots + <=3-Min Demo Video**:
   - Install the APK on a **Seeker** or **Android Emulator + Fake Wallet** (`npx solana-mobile@latest emulator` / Fake Wallet APK).
   - Record <= 3-minute walkthrough following `DEMO_SCRIPT.md` and upload to YouTube (Unlisted/Public), Loom, or X.
   - Save 2–4 screenshots in `docs/screenshots/` and push to GitHub.
5. **Submit on Superteam Earn**:
   - Go to https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data/
   - Submit: Public GitHub URL, Demo Video URL, GitHub Release APK URL, and project pitch.
   - Share progress on X tagging `@solanamobile`, `@coingecko_api`, and `@superteam`.
