# GeckoScan Seeker — Demo Video Script (<= 3 Minutes)

Target length: **2 minutes 40 seconds** (under the 3-minute hard cap).
Device setup: Physical **Solana Seeker** or **Android Emulator with Solana Mobile Fake Wallet** + **GeckoScan Seeker APK** installed + optional local proxy running on `http://10.0.2.2:8787`.

---

## 0:00 – 0:25 | Hook & Problem
- **Screen**: Phone home screen -> tap **GeckoScan Seeker** icon to launch native Android app.
- **Narration**:
  > "On mobile, trading long-tail Solana tokens is risky: copy-pasting mints in a browser tab doesn't tell you if liquidity is razor-thin or if 80% of recent trades are sells. **GeckoScan Seeker** is a native Solana Seeker app built on the official Solana Mobile Expo Kit template, powered by the CoinGecko API."

## 0:25 – 1:10 | Scan Before You Buy (Camera QR + CoinGecko Security Audit)
- **Screen**:
  1. On the **Scan** tab, tap **Scan QR** -> point camera at a printed/on-screen Solana Pay QR code (or tap the **SKR ★** quick-scan chip).
  2. Scroll through the live audit result:
     - Token price, 24h change, and native SVG **24h OHLCV Sparkline**.
     - **Seeker Safety Score (0–100)** & **LOW / MODERATE / HIGH RISK** badge with plain-language signals (liquidity depth, pool age, 24h sell pressure ratio, CoinGecko GT Score, top-holder concentration).
     - Top DEX pools and recent live trades.
     - Point out the **CoinGecko API & GeckoTerminal attribution** card at the bottom.
- **Narration**:
  > "Point the camera at any token QR or tap SKR. GeckoScan queries our key-free CoinGecko proxy for onchain token info, GT Score, top DEX pools, 24h OHLCV candles, and recent trades—translating raw DEX telemetry into an instant plain-language safety score."

## 1:10 – 1:55 | Mobile Wallet Adapter Connect & On-Chain Audit Attestation
- **Screen**:
  1. Tap **Connect MWA & Attest Audit** -> Android MWA bottom sheet opens (**Fake Wallet** or **Seeker Seed Vault**).
  2. Authorize connection -> tap **Attest Audit On-Chain (MWA)** -> approve the Solana Memo transaction (`GeckoScan|SKRbvo6G|...|LOW RISK|...`).
  3. Show the returned Devnet/Mainnet transaction signature.
  4. Switch briefly to the **Wallet** tab -> show connected address, `.skr` domain resolution, **Seeker verified** Genesis Token badge (when present), and live SOL balance valued in USD/EUR via CoinGecko `/simple/price`.
- **Narration**:
  > "Once audited, you can attest your check on-chain in one tap via Mobile Wallet Adapter—signing a compact Solana Memo transaction through Seed Vault or Fake Wallet. On the Wallet tab, GeckoScan also resolves `.skr` domains, checks the Seeker Genesis Token, and values your SOL balance in multiple fiat currencies using CoinGecko."

## 1:55 – 2:30 | Long-Tail Radar, Tokenized RWAs & Mobile Push Alerts
- **Screen**:
  1. Open the **Radar** tab -> toggle **Trending Pools**, **New Launches**, and **Tokenized RWAs**, and switch fiat currency (`USD` -> `EUR`).
  2. Tap **Set Alert** on a token (or open **Alerts** tab) and tap **Check Now** to trigger a native Android push notification + haptic pulse.
- **Narration**:
  > "Finally, the Long-Tail Radar streams trending Solana pools, newly launched pairs, and Tokenized RWAs with multi-fiat toggles and native Android price and liquidity alerts."

## 2:30 – 2:40 | Closing
- **Screen**: Show Settings tab (Proxy URL field proving zero API keys ship in the APK + Cluster switcher).
- **Narration**:
  > "Zero API keys ship in the APK—everything routes through an open-source proxy. Install the APK from GitHub Releases and try GeckoScan Seeker on your device."
