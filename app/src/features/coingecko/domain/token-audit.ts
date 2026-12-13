export type FiatCurrency = 'usd' | 'eur' | 'gbp' | 'jpy' | 'sgd'

export const FIAT_CURRENCIES: { code: FiatCurrency; label: string; symbol: string }[] = [
  { code: 'usd', label: 'USD', symbol: '$' },
  { code: 'eur', label: 'EUR', symbol: '€' },
  { code: 'gbp', label: 'GBP', symbol: '£' },
  { code: 'jpy', label: 'JPY', symbol: '¥' },
  { code: 'sgd', label: 'SGD', symbol: 'S$' },
]

export interface OnchainTokenAttributes {
  address?: string
  name?: string
  symbol?: string
  decimals?: number
  image_url?: string | null
  price_usd?: string | null
  fdv_usd?: string | null
  market_cap_usd?: string | null
  total_reserve_in_usd?: string | null
  volume_usd?: {
    h24?: string | null
  }
  coingecko_coin_id?: string | null
}

export interface OnchainTokenInfoAttributes {
  address?: string
  name?: string
  symbol?: string
  decimals?: number
  image_url?: string | null
  image?: {
    thumb?: string
    small?: string
    large?: string
  }
  coingecko_coin_id?: string | null
  websites?: string[]
  discord_url?: string | null
  telegram_handle?: string | null
  twitter_handle?: string | null
  description?: string | null
  gt_score?: number | null
  gt_score_details?: {
    pool?: number
    transaction?: number
    creation?: number
    info?: number
    holders?: number
  } | null
  gt_verified?: boolean | null
  categories?: string[]
  holders?: {
    count?: number
    distribution_percentage?: {
      top_10?: number
      '11_30'?: number
      '31_50'?: number
      rest?: number
    }
  } | null
}

export interface OnchainPoolAttributes {
  address?: string
  name?: string
  pool_created_at?: string | null
  base_token_price_usd?: string | null
  quote_token_price_usd?: string | null
  fdv_usd?: string | null
  market_cap_usd?: string | null
  price_change_percentage?: {
    m5?: string
    h1?: string
    h6?: string
    h24?: string
  }
  transactions?: {
    h24?: {
      buys?: number
      sells?: number
      buyers?: number
      sellers?: number
    }
  }
  volume_usd?: {
    h24?: string
  }
  reserve_in_usd?: string | null
}

export interface OnchainPoolResource {
  id: string
  type?: string
  attributes: OnchainPoolAttributes
  relationships?: {
    dex?: { data?: { id?: string } }
    base_token?: { data?: { id?: string } }
    quote_token?: { data?: { id?: string } }
  }
}

export interface OnchainTradeResource {
  id: string
  attributes: {
    block_timestamp?: string
    kind?: 'buy' | 'sell' | string
    volume_in_usd?: string
    price_from_in_usd?: string
    price_to_in_usd?: string
    tx_hash?: string
  }
}

export interface TokenAuditResponse {
  address: string
  mode: string
  token: { id: string; attributes: OnchainTokenAttributes } | null
  info: { id: string; attributes: OnchainTokenInfoAttributes } | null
  pools: OnchainPoolResource[]
  trades: OnchainTradeResource[]
  ohlcv: number[][]
  attribution?: {
    coingecko: string
    geckoterminal: string
  }
}

export interface RiskSignal {
  id: string
  label: string
  detail: string
  severity: 'good' | 'caution' | 'danger'
}

export type RiskVerdict = 'LOW RISK' | 'MODERATE RISK' | 'HIGH RISK'

export interface TokenRiskReport {
  score: number
  verdict: RiskVerdict
  verdictColor: 'success' | 'warning' | 'danger'
  summary: string
  signals: RiskSignal[]
  liquidityUsd: number
  sellRatioPct: number | null
  poolAgeDays: number | null
  gtScore: number | null
  memoPayload: string
}

export type AlertCondition = 'price_above' | 'price_below' | 'liquidity_below'

export interface PriceAlertRule {
  id: string
  mint: string
  symbol: string
  name: string
  condition: AlertCondition
  threshold: number
  enabled: boolean
  createdAt: number
  lastTriggeredAt?: number | null
}

export interface TokenLiveMetrics {
  priceUsd: number
  liquidityUsd: number
}

export interface TriggeredAlert {
  rule: PriceAlertRule
  currentValue: number
  message: string
}

const SOLANA_BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const SOLANA_TOKEN_EXTRACT_RE = /[1-9A-HJ-NP-Za-km-z]{32,44}/g

/**
 * Extracts a valid Solana base58 mint/address from raw user input, QR payloads,
 * Solana Pay URIs (solana:<mint>?...), or explorer/DEX URLs.
 */
export function extractSolanaMintFromQr(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  if (SOLANA_BASE58_RE.test(trimmed)) {
    return trimmed
  }

  // Handle solana:<address>?amount=...&spl-token=<mint>
  if (trimmed.toLowerCase().startsWith('solana:')) {
    try {
      const withoutScheme = trimmed.slice('solana:'.length)
      const [recipientOrMint, queryString = ''] = withoutScheme.split('?')
      const params = new URLSearchParams(queryString)
      const splToken = params.get('spl-token')
      if (splToken && SOLANA_BASE58_RE.test(splToken)) {
        return splToken
      }
      if (recipientOrMint && SOLANA_BASE58_RE.test(recipientOrMint)) {
        return recipientOrMint
      }
    } catch {
      // Fall through to generic token match
    }
  }

  // Handle jup.ag swap URLs like https://jup.ag/swap/SOL-<MINT>
  if (trimmed.includes('jup.ag/swap/')) {
    const swapPart = trimmed.split('jup.ag/swap/')[1]?.split('?')[0] ?? ''
    const legs = swapPart.split('-')
    for (let i = legs.length - 1; i >= 0; i--) {
      if (SOLANA_BASE58_RE.test(legs[i])) {
        return legs[i]
      }
    }
  }

  const matches = trimmed.match(SOLANA_TOKEN_EXTRACT_RE)
  if (matches && matches.length > 0) {
    // Return longest plausible Solana address
    return matches.sort((a, b) => b.length - a.length)[0]
  }

  return null
}

export function parseNumber(value: string | number | null | undefined): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const n = Number(value)
    return Number.isFinite(n) ? n : null
  }
  return null
}

export function computePoolAgeDays(createdAtIso: string | null | undefined, nowMs = Date.now()): number | null {
  if (!createdAtIso) return null
  const created = Date.parse(createdAtIso)
  if (!Number.isFinite(created)) return null
  return Math.max(0, (nowMs - created) / (1000 * 60 * 60 * 24))
}

/**
 * Computes a deterministic plain-language token security and liquidity risk report
 * from CoinGecko onchain token, info, and DEX pool data.
 */
export function computeTokenRiskReport(audit: TokenAuditResponse, nowMs = Date.now()): TokenRiskReport {
  const tokenAttrs = audit.token?.attributes ?? {}
  const infoAttrs = audit.info?.attributes ?? {}
  const topPool = audit.pools?.[0]?.attributes

  const poolLiquidity = audit.pools.reduce((sum, p) => sum + (parseNumber(p.attributes?.reserve_in_usd) ?? 0), 0)
  const tokenReserve = parseNumber(tokenAttrs.total_reserve_in_usd) ?? 0
  const liquidityUsd = Math.max(poolLiquidity, tokenReserve)

  const buys = topPool?.transactions?.h24?.buys ?? 0
  const sells = topPool?.transactions?.h24?.sells ?? 0
  const totalTx = buys + sells
  const sellRatioPct = totalTx >= 10 ? Math.round((sells / totalTx) * 100) : null

  const poolAgeDays = computePoolAgeDays(topPool?.pool_created_at, nowMs)
  const gtScore = parseNumber(infoAttrs.gt_score)
  const top10Pct = parseNumber(infoAttrs.holders?.distribution_percentage?.top_10)
  const fdvUsd = parseNumber(tokenAttrs.fdv_usd) ?? parseNumber(topPool?.fdv_usd)

  let score = 50
  const signals: RiskSignal[] = []

  // 1. Liquidity depth check
  if (liquidityUsd >= 250_000) {
    score += 20
    signals.push({
      id: 'liquidity',
      label: 'Deep DEX Liquidity',
      detail: `${formatUsdCompact(liquidityUsd)} pooled across top Solana DEXs reduces slippage & rug risk.`,
      severity: 'good',
    })
  } else if (liquidityUsd >= 50_000) {
    score += 10
    signals.push({
      id: 'liquidity',
      label: 'Moderate Liquidity',
      detail: `${formatUsdCompact(liquidityUsd)} liquidity. Watch trade size to avoid price impact.`,
      severity: 'caution',
    })
  } else {
    score -= 25
    signals.push({
      id: 'liquidity',
      label: 'Thin Liquidity Warning',
      detail: `Only ${formatUsdCompact(liquidityUsd)} detected in pools — high slippage and exit risk.`,
      severity: 'danger',
    })
  }

  // 2. Pool age check
  if (poolAgeDays !== null) {
    if (poolAgeDays >= 30) {
      score += 12
      signals.push({
        id: 'age',
        label: 'Established Pool Age',
        detail: `Top pool has been live for ${Math.floor(poolAgeDays)} days.`,
        severity: 'good',
      })
    } else if (poolAgeDays >= 3) {
      score += 4
      signals.push({
        id: 'age',
        label: 'Young Pool',
        detail: `Top pool is ${poolAgeDays.toFixed(1)} days old — still early in price discovery.`,
        severity: 'caution',
      })
    } else {
      score -= 15
      signals.push({
        id: 'age',
        label: 'Brand-New Pool',
        detail: `Created ${(poolAgeDays * 24).toFixed(1)}h ago — elevated launch volatility.`,
        severity: 'danger',
      })
    }
  }

  // 3. Buy vs sell pressure
  if (sellRatioPct !== null) {
    if (sellRatioPct >= 65) {
      score -= 12
      signals.push({
        id: 'sell-pressure',
        label: 'Heavy Sell Pressure',
        detail: `${sellRatioPct}% of last 24h DEX trades (${sells}/${totalTx}) are sells.`,
        severity: 'danger',
      })
    } else if (sellRatioPct >= 55) {
      score -= 4
      signals.push({
        id: 'sell-pressure',
        label: 'Elevated Sell Activity',
        detail: `${sellRatioPct}% of last 24h DEX trades are sells vs ${100 - sellRatioPct}% buys.`,
        severity: 'caution',
      })
    } else {
      score += 8
      signals.push({
        id: 'sell-pressure',
        label: 'Balanced Order Flow',
        detail: `${100 - sellRatioPct}% buys vs ${sellRatioPct}% sells across ${totalTx.toLocaleString()} 24h trades.`,
        severity: 'good',
      })
    }
  }

  // 4. CoinGecko GT score & CoinGecko index linkage
  if (infoAttrs.gt_verified || infoAttrs.coingecko_coin_id) {
    score += 12
    signals.push({
      id: 'coingecko-index',
      label: 'CoinGecko Indexed Asset',
      detail: infoAttrs.coingecko_coin_id
        ? `Linked to CoinGecko ID "${infoAttrs.coingecko_coin_id}"${gtScore !== null ? ` · GT Score ${gtScore.toFixed(0)}/100` : ''}.`
        : `Verified on GeckoTerminal${gtScore !== null ? ` · GT Score ${gtScore.toFixed(0)}/100` : ''}.`,
      severity: 'good',
    })
  } else if (gtScore !== null) {
    if (gtScore >= 70) {
      score += 8
      signals.push({
        id: 'gt-score',
        label: 'Strong GT Telemetry',
        detail: `CoinGecko GT Score is ${gtScore.toFixed(0)}/100 across pool, tx, and holder health.`,
        severity: 'good',
      })
    } else if (gtScore < 45) {
      score -= 10
      signals.push({
        id: 'gt-score',
        label: 'Low GT Telemetry Score',
        detail: `CoinGecko GT Score is ${gtScore.toFixed(0)}/100 — incomplete metadata or weak holder depth.`,
        severity: 'danger',
      })
    }
  }

  // 5. Holder concentration or Liquidity/FDV sanity
  if (top10Pct !== null) {
    if (top10Pct >= 75) {
      score -= 15
      signals.push({
        id: 'holders',
        label: 'Concentrated Top 10 Holders',
        detail: `Top 10 wallets control ${top10Pct.toFixed(1)}% of supply.`,
        severity: 'danger',
      })
    } else if (top10Pct >= 45) {
      score -= 5
      signals.push({
        id: 'holders',
        label: 'Moderate Holder Concentration',
        detail: `Top 10 wallets hold ${top10Pct.toFixed(1)}% of supply.`,
        severity: 'caution',
      })
    } else {
      score += 8
      signals.push({
        id: 'holders',
        label: 'Distributed Supply',
        detail: `Top 10 wallets hold ${top10Pct.toFixed(1)}% of supply.`,
        severity: 'good',
      })
    }
  } else if (fdvUsd && fdvUsd > 0 && liquidityUsd > 0) {
    const liqToFdv = (liquidityUsd / fdvUsd) * 100
    if (liqToFdv < 0.2 && liquidityUsd < 100_000) {
      score -= 8
      signals.push({
        id: 'fdv-ratio',
        label: 'Low Liquidity-to-FDV Ratio',
        detail: `Pool liquidity is only ${liqToFdv.toFixed(2)}% of FDV (${formatUsdCompact(fdvUsd)}).`,
        severity: 'caution',
      })
    }
  }

  const clampedScore = Math.max(5, Math.min(99, Math.round(score)))
  let verdict: RiskVerdict = 'MODERATE RISK'
  let verdictColor: 'success' | 'warning' | 'danger' = 'warning'

  if (clampedScore >= 72) {
    verdict = 'LOW RISK'
    verdictColor = 'success'
  } else if (clampedScore < 45) {
    verdict = 'HIGH RISK'
    verdictColor = 'danger'
  }

  const symbol = infoAttrs.symbol || tokenAttrs.symbol || 'Token'
  const summary =
    verdict === 'LOW RISK'
      ? `${symbol} shows healthy Solana DEX liquidity and balanced onchain telemetry.`
      : verdict === 'MODERATE RISK'
        ? `${symbol} has mixed liquidity or trading signals — inspect pool depth before sizing up.`
        : `${symbol} triggered multiple risk flags (thin liquidity, young pool, or heavy sell flow). Trade with caution.`

  const shortMint = audit.address.slice(0, 8)
  const ts = Math.floor(nowMs / 1000)
  const memoPayload = `GeckoScan|${shortMint}|${clampedScore}|${verdict}|${ts}`

  return {
    score: clampedScore,
    verdict,
    verdictColor,
    summary,
    signals,
    liquidityUsd,
    sellRatioPct,
    poolAgeDays,
    gtScore,
    memoPayload,
  }
}

export function evaluateAlertTriggers(
  alerts: PriceAlertRule[],
  metricsByMint: Record<string, TokenLiveMetrics>,
  cooldownMs = 5 * 60 * 1000,
  nowMs = Date.now(),
): TriggeredAlert[] {
  const triggered: TriggeredAlert[] = []

  for (const rule of alerts) {
    if (!rule.enabled) continue
    if (rule.lastTriggeredAt && nowMs - rule.lastTriggeredAt < cooldownMs) continue

    const metrics = metricsByMint[rule.mint]
    if (!metrics) continue

    if (rule.condition === 'price_above' && metrics.priceUsd >= rule.threshold) {
      triggered.push({
        rule,
        currentValue: metrics.priceUsd,
        message: `${rule.symbol} crossed above ${formatPriceUsd(rule.threshold)} (now ${formatPriceUsd(metrics.priceUsd)}).`,
      })
    } else if (rule.condition === 'price_below' && metrics.priceUsd <= rule.threshold) {
      triggered.push({
        rule,
        currentValue: metrics.priceUsd,
        message: `${rule.symbol} dropped below ${formatPriceUsd(rule.threshold)} (now ${formatPriceUsd(metrics.priceUsd)}).`,
      })
    } else if (rule.condition === 'liquidity_below' && metrics.liquidityUsd <= rule.threshold) {
      triggered.push({
        rule,
        currentValue: metrics.liquidityUsd,
        message: `${rule.symbol} pool liquidity fell below ${formatUsdCompact(rule.threshold)} (now ${formatUsdCompact(metrics.liquidityUsd)}).`,
      })
    }
  }

  return triggered
}

export function formatUsdCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '$0'
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`
  return `$${value.toFixed(2)}`
}

export function formatPriceUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '$0.00'
  if (value >= 1000) return `$${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
  if (value >= 1) return `$${value.toFixed(3)}`
  if (value >= 0.01) return `$${value.toFixed(4)}`
  return `$${value.toPrecision(3)}`
}

export function formatFiatAmount(
  amountUsd: number,
  fxRateInUsd: number | null | undefined,
  currency: FiatCurrency,
): string {
  const meta = FIAT_CURRENCIES.find((c) => c.code === currency) ?? FIAT_CURRENCIES[0]
  if (currency === 'usd' || !fxRateInUsd || !Number.isFinite(fxRateInUsd)) {
    return `${meta.symbol}${amountUsd.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  }
  const converted = amountUsd * fxRateInUsd
  const digits = currency === 'jpy' ? 0 : 2
  return `${meta.symbol}${converted.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })}`
}
