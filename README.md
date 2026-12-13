# GeckoScan Seeker

> **Scan Before You Buy · Long-Tail Market Radar · Mobile Wallet Adapter Attestation**
>
> Built for the **CoinGecko × Superteam Long Tail Hackathon — Seeker Mobile Apps with CoinGecko Data** track (Dec 1–15, 2026).

**Installable Android APK:** [Download v1.0.0 release APK from GitHub Releases](https://github.com/XYZyrAI/geckoscan-seeker/releases/latest) *(built from source with Gradle for `arm64-v8a` Solana Seeker & `x86_64` Android Emulator)*

**Live CoinGecko Proxy:** https://geckoscan-proxy.vercel.app (`/health`, `/api/radar`, `/api/token/:mint`)

---

## Why Only on a Phone?

**GeckoScan Seeker** turns a Solana Seeker (or any Android device) into a pocket token security scanner and long-tail market radar:
- **Camera QR Scan Before You Buy**: Point the native Android camera at any Solana token QR code, Solana Pay URI, or paste a DEX link/mint address to inspect liquidity depth, pool age, buy/sell pressure, CoinGecko GT Score, and top-holder concentration in plain language.
- **Native Price & Liquidity Push Alerts**: Arm price or pool liquidity alerts on any of Solana's long-tail tokens with native Android notifications (`expo-notifications`) and haptic feedback (`expo-haptics`).
- **One-Tap On-Chain Audit Attestation (MWA)**: Connect via Mobile Wallet Adapter and sign & send a compact Solana Memo transaction (`GeckoScan|<MINT>|<SCORE>|<VERDICT>|<TS>`) recording your audit check on-chain.
- **Seeker Native Identity**: Automatically resolves `.skr` primary domains (`@solana-mobile/skr-domain`), verifies the **Seeker Genesis Token** (`@solana-mobile/skr-genesis-token`), and puts **SKR** (`SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`) one tap away.

---

## How CoinGecko API Is Used

1. **Zero-Key-Leak Proxy Architecture (`proxy/`)**:
   - The Android APK **never** bundles a CoinGecko API key. All authenticated requests go through `proxy/src/server.mjs` using `COINGECKO_PRO_API_KEY` (`x-cg-pro-api-key`) or `COINGECKO_DEMO_API_KEY` (`x-cg-demo-api-key`), with an in-memory TTL cache.
   - If the user leaves the proxy URL blank for standalone APK testing, the app falls back gracefully to public read-only CoinGecko/GeckoTerminal endpoints.
2. **CoinGecko Endpoints Consumed**:
   - `GET /onchain/networks/solana/tokens/{address}` — Live USD price, FDV, 24h volume, total reserve liquidity.
   - `GET /onchain/networks/solana/tokens/{address}/info` — CoinGecko GT Score, GT verification, social metadata, holder distribution.
   - `GET /onchain/networks/solana/tokens/{address}/pools` — Top Solana DEX pools (Raydium, Orca, Meteora), pool creation age, 24h buy vs. sell transaction counts.
   - `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` — 24h OHLCV candles rendered as a native SVG sparkline.
   - `GET /onchain/networks/solana/pools/{pool}/trades` — Recent live DEX buy/sell trades.
   - `GET /onchain/networks/solana/trending_pools` & `new_pools` — Real-time Long-Tail Radar discovery feeds.
   - `GET /onchain/networks/solana/tokens/multi/{addresses}` — Batched price & liquidity polling for mobile alert triggers.
   - `GET /coins/markets?category=tokenized-assets` — Tokenized RWAs (stocks, treasuries, commodities) tab.
   - `GET /simple/price` — Multi-fiat conversion (`USD`, `EUR`, `GBP`, `JPY`, `SGD`) for the Radar and connected SOL wallet balance.
3. **Attribution**:
   - Every CoinGecko-powered screen renders `<CoinGeckoAttribution />` with clickable links to [CoinGecko API](https://www.coingecko.com/en/api) and [GeckoTerminal](https://www.geckoterminal.com).

---

## How Solana Mobile Is Used

- **Official Template Foundation**: Scaffolded directly from `npx solana-mobile@latest create --template expo-kit-wallet` (`Expo`, `React Native`, `@solana/kit`, `Uniwind`, `HeroUI Native`).
- **Mobile Wallet Adapter (`@wallet-ui/react-native-kit`)**:
  - Full Connect / Disconnect flow compatible with Seeker Seed Vault, Phantom, Solflare, and the Solana Mobile **Fake Wallet** on Android emulators.
  - **On-Chain Audit Memo Attestation**: Builds a `@solana/kit` v0 transaction with `@solana-program/memo`, checks balance & fee, and signs/sends via `signAndSendTransactionMessageWithSigners`.
  - **Tools Tab**: Full MWA Sign-In with Solana (SIWS), Sign Message, Sign Transaction, and Sign & Send Transaction test flows.
- **Seeker Ecosystem Integrations**:
  - `@solana-mobile/skr-genesis-token` (`useHasSeekerGenesisToken`) displays a `Seeker verified` badge for Genesis Token holders.
  - `@solana-mobile/skr-domain` (`useGetPrimarySkrDomain`) displays the wallet's `.skr` domain alongside its address.
  - Curated Quick-Scan support for **SKR** (`SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`).

---

## Screenshots (Captured Live on Android 35 Emulator + MWA Fake Wallet)

| Scan & Seeker Safety Score | Long-Tail Radar | MWA Connected Wallet | Alerts & Top DEX Pools |
|---|---|---|---|
| ![Scan Before You Buy](docs/screenshots/01-scan-audit.png) | ![Long-Tail Radar](docs/screenshots/02-radar-rwa.png) | ![Connected MWA Wallet](docs/screenshots/03-wallet-mwa.png) | ![Alerts and Pools](docs/screenshots/04-alerts.png) |

---

## Built During the Hackathon (Dec 1 – Dec 15, 2026)

This project was built from scratch during the hackathon window starting from the official `expo-kit-wallet` template:
- Zero-dependency CoinGecko caching proxy (`proxy/`) keeping API keys off the APK.
- Deterministic token risk scoring engine + QR/Solana Pay parser (`src/features/coingecko/domain/token-audit.ts`).
- Native camera QR scanner + OHLCV SVG sparkline + DEX pool & sell-pressure inspector (`src/features/scanner/`).
- Long-Tail Radar, Tokenized RWA feed, multi-fiat switcher, and MMKV-persisted mobile alerts (`src/features/radar/`, `src/features/notifications/`).
- MWA on-chain memo attestation + CoinGecko fiat portfolio valuation (`src/features/wallet/`).

---

## Setup & Local Development

### Prerequisites
- Node.js 20+ (tested on Node v26.15.0)
- Android Studio / Android SDK + Emulator with [Solana Mobile Fake Wallet](https://docs.solanamobile.com/reference/fake-wallet) or a physical Android/Seeker device (for local APK build)

### 1. Configure Environment (No Real Keys Committed)
```bash
cp .env.example proxy/.env
cp .env.example app/.env
# Optionally add COINGECKO_PRO_API_KEY or COINGECKO_DEMO_API_KEY in proxy/.env
```

### 2. Start the CoinGecko Proxy Server
```bash
cd proxy
npm test
npm start
```
The proxy listens on `http://localhost:8787` (use `http://10.0.2.2:8787` inside Android Emulator).

### 3. Install, Test & Run the Native Android App
```bash
cd app
npm install
npx tsc --noEmit
npm run lint:check
npm test

# Build & run native Android dev client (requires Android SDK / Emulator)
npx expo run:android
```

### 4. Build an Installable APK
- **Via GitHub Actions**: Push to `main` (or trigger `Build Android APK & Run Tests` workflow) and download `geckoscan-seeker-release-apk`.
- **Via Expo EAS**:
  ```bash
  cd app
  npx eas-cli build -p android --profile preview
  ```

---

## Attribution

Market data powered by [CoinGecko API](https://www.coingecko.com/en/api). Onchain DEX pool, trade, and OHLCV data powered by [GeckoTerminal](https://www.geckoterminal.com).
