import type {
  FiatCurrency,
  OnchainPoolResource,
  OnchainTokenAttributes,
  OnchainTokenInfoAttributes,
  OnchainTradeResource,
  TokenAuditResponse,
} from '../domain/token-audit'

const PUBLIC_COINGECKO_BASE = 'https://api.coingecko.com/api/v3'
const PUBLIC_GECKOTERMINAL_BASE = 'https://api.geckoterminal.com/api/v2'

export interface CuratedSolanaToken {
  mint: string
  symbol: string
  name: string
  badge: string
}

export const CURATED_SOLANA_TOKENS: CuratedSolanaToken[] = [
  {
    mint: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',
    symbol: 'SKR',
    name: 'Seeker',
    badge: 'Seeker',
  },
  {
    mint: 'So11111111111111111111111111111111111111112',
    symbol: 'SOL',
    name: 'Wrapped SOL',
    badge: 'Native',
  },
  {
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    symbol: 'JUP',
    name: 'Jupiter',
    badge: 'DEX',
  },
  {
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
    name: 'Bonk',
    badge: 'Community',
  },
  {
    mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    symbol: 'WIF',
    name: 'dogwifhat',
    badge: 'Meme',
  },
  {
    mint: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
    symbol: 'PYTH',
    name: 'Pyth Network',
    badge: 'Oracle',
  },
]

export interface RwaMarketCoin {
  id: string
  symbol: string
  name: string
  image: string
  current_price: number
  market_cap: number
  price_change_percentage_24h: number | null
  total_volume: number
}

export interface RadarResponse {
  tab: 'trending' | 'new' | 'rwa'
  vs: FiatCurrency
  mode: string
  pools: OnchainPoolResource[]
  includedTokens: Record<string, { address?: string; symbol?: string; name?: string; image_url?: string }>
  rwaCoins: RwaMarketCoin[]
  fxRates: Record<string, Record<string, number>> | null
}

async function fetchJson<T>(url: string, timeoutMs = 10_000): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`)
    }
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

async function safeOptionalJson<T>(url: string): Promise<T | null> {
  try {
    return await fetchJson<T>(url)
  } catch {
    return null
  }
}

function normalizeProxyBase(proxyUrl?: string): string | null {
  const clean = (proxyUrl ?? '').trim().replace(/\/+$/, '')
  return clean.length > 0 ? clean : null
}

/**
 * Fetches full onchain + security audit telemetry for any Solana SPL mint.
 * Prefers the backend proxy (so Pro/Analyst keys never ship in the APK), and
 * gracefully falls back to unauthenticated public CoinGecko/GeckoTerminal endpoints
 * when testing the standalone APK without a local proxy running.
 */
export async function fetchTokenAudit(address: string, proxyUrl?: string): Promise<TokenAuditResponse> {
  const base = normalizeProxyBase(proxyUrl)
  if (base) {
    try {
      return await fetchJson<TokenAuditResponse>(`${base}/api/audit/${encodeURIComponent(address)}`, 12_000)
    } catch {
      // Fall through to public read-only endpoints so standalone APK works anywhere
    }
  }

  const [tokenRes, infoRes, poolsRes] = await Promise.all([
    safeOptionalJson<{ data: { id: string; attributes: OnchainTokenAttributes } }>(
      `${PUBLIC_GECKOTERMINAL_BASE}/networks/solana/tokens/${address}`,
    ),
    safeOptionalJson<{ data: { id: string; attributes: OnchainTokenInfoAttributes } }>(
      `${PUBLIC_GECKOTERMINAL_BASE}/networks/solana/tokens/${address}/info`,
    ),
    safeOptionalJson<{ data: OnchainPoolResource[] }>(
      `${PUBLIC_GECKOTERMINAL_BASE}/networks/solana/tokens/${address}/pools?page=1`,
    ),
  ])

  if (!tokenRes && !infoRes && !poolsRes) {
    throw new Error('Token not found on Solana onchain index (CoinGecko / GeckoTerminal).')
  }

  const topPool = poolsRes?.data?.[0]?.attributes?.address
  let trades: OnchainTradeResource[] = []
  let ohlcv: number[][] = []

  if (topPool) {
    const [tradesRes, ohlcvRes] = await Promise.all([
      safeOptionalJson<{ data: OnchainTradeResource[] }>(
        `${PUBLIC_GECKOTERMINAL_BASE}/networks/solana/pools/${topPool}/trades`,
      ),
      safeOptionalJson<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
        `${PUBLIC_GECKOTERMINAL_BASE}/networks/solana/pools/${topPool}/ohlcv/hour?limit=24`,
      ),
    ])
    trades = tradesRes?.data ?? []
    ohlcv = ohlcvRes?.data?.attributes?.ohlcv_list ?? []
  }

  return {
    address,
    mode: 'public-fallback',
    token: tokenRes?.data ?? null,
    info: infoRes?.data ?? null,
    pools: poolsRes?.data ?? [],
    trades,
    ohlcv,
    attribution: {
      coingecko: 'https://www.coingecko.com/en/api',
      geckoterminal: 'https://www.geckoterminal.com',
    },
  }
}

function indexIncludedTokens(included: unknown[] | undefined) {
  const map: Record<string, { address?: string; symbol?: string; name?: string; image_url?: string }> = {}
  if (!Array.isArray(included)) return map
  for (const item of included) {
    if (item && typeof item === 'object' && 'id' in item && 'attributes' in item) {
      const typed = item as { id: string; type?: string; attributes: Record<string, unknown> }
      if (typed.type === 'token') {
        map[typed.id] = {
          address: typeof typed.attributes.address === 'string' ? typed.attributes.address : undefined,
          symbol: typeof typed.attributes.symbol === 'string' ? typed.attributes.symbol : undefined,
          name: typeof typed.attributes.name === 'string' ? typed.attributes.name : undefined,
          image_url: typeof typed.attributes.image_url === 'string' ? typed.attributes.image_url : undefined,
        }
      }
    }
  }
  return map
}

export async function fetchLongTailRadar(
  tab: 'trending' | 'new' | 'rwa',
  vs: FiatCurrency,
  proxyUrl?: string,
): Promise<RadarResponse> {
  const base = normalizeProxyBase(proxyUrl)
  if (base) {
    try {
      const proxyRes = await fetchJson<{
        tab: 'trending' | 'new' | 'rwa'
        vs: FiatCurrency
        mode: string
        data: unknown
        fxRates: Record<string, Record<string, number>> | null
      }>(`${base}/api/radar?tab=${tab}&vs=${vs}`, 12_000)

      if (tab === 'rwa') {
        return {
          tab,
          vs,
          mode: proxyRes.mode,
          pools: [],
          includedTokens: {},
          rwaCoins: Array.isArray(proxyRes.data) ? (proxyRes.data as RwaMarketCoin[]) : [],
          fxRates: proxyRes.fxRates,
        }
      }

      const poolData = proxyRes.data as { data?: OnchainPoolResource[]; included?: unknown[] }
      return {
        tab,
        vs,
        mode: proxyRes.mode,
        pools: poolData?.data ?? [],
        includedTokens: indexIncludedTokens(poolData?.included),
        rwaCoins: [],
        fxRates: proxyRes.fxRates,
      }
    } catch {
      // Fall back to public endpoints
    }
  }

  const fxPromise = safeOptionalJson<Record<string, Record<string, number>>>(
    `${PUBLIC_COINGECKO_BASE}/simple/price?ids=solana,usd-coin&vs_currencies=usd,eur,gbp,jpy,sgd&include_24hr_change=true`,
  )

  if (tab === 'rwa') {
    const [coins, fxRates] = await Promise.all([
      fetchJson<RwaMarketCoin[]>(
        `${PUBLIC_COINGECKO_BASE}/coins/markets?vs_currency=${vs}&category=tokenized-assets&order=market_cap_desc&per_page=20&page=1&sparkline=false&price_change_percentage=24h`,
      ),
      fxPromise,
    ])
    return {
      tab,
      vs,
      mode: 'public-fallback',
      pools: [],
      includedTokens: {},
      rwaCoins: coins,
      fxRates,
    }
  }

  const endpoint =
    tab === 'new'
      ? `${PUBLIC_GECKOTERMINAL_BASE}/networks/solana/new_pools?include=base_token,quote_token,dex&page=1`
      : `${PUBLIC_GECKOTERMINAL_BASE}/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1`

  const [poolRes, fxRates] = await Promise.all([
    fetchJson<{ data?: OnchainPoolResource[]; included?: unknown[] }>(endpoint),
    fxPromise,
  ])

  return {
    tab,
    vs,
    mode: 'public-fallback',
    pools: poolRes.data ?? [],
    includedTokens: indexIncludedTokens(poolRes.included),
    rwaCoins: [],
    fxRates,
  }
}

export async function fetchSimplePrices(
  coinIds: string[],
  currencies: FiatCurrency[],
  proxyUrl?: string,
): Promise<Record<string, Record<string, number>>> {
  const ids = encodeURIComponent(coinIds.join(','))
  const vs = encodeURIComponent(currencies.join(','))
  const base = normalizeProxyBase(proxyUrl)

  if (base) {
    try {
      const res = await fetchJson<{ data: Record<string, Record<string, number>> }>(
        `${base}/api/cg/simple/price?ids=${ids}&vs_currencies=${vs}&include_24hr_change=true`,
      )
      return res.data
    } catch {
      // Fall back to public CoinGecko
    }
  }

  return fetchJson<Record<string, Record<string, number>>>(
    `${PUBLIC_COINGECKO_BASE}/simple/price?ids=${ids}&vs_currencies=${vs}&include_24hr_change=true`,
  )
}

export async function fetchMultiTokenOnchainPrices(
  mints: string[],
  proxyUrl?: string,
): Promise<Record<string, { priceUsd: number; liquidityUsd: number }>> {
  const unique = Array.from(new Set(mints)).slice(0, 20)
  if (unique.length === 0) return {}
  const joined = unique.join(',')
  const base = normalizeProxyBase(proxyUrl)

  let payload: { data?: { attributes?: OnchainTokenAttributes }[] } | null = null
  if (base) {
    const res = await safeOptionalJson<{ data?: { data?: { attributes?: OnchainTokenAttributes }[] } }>(
      `${base}/api/cg/onchain/networks/solana/tokens/multi/${joined}`,
    )
    payload = res?.data ?? null
  }
  if (!payload) {
    payload = await safeOptionalJson<{ data?: { attributes?: OnchainTokenAttributes }[] }>(
      `${PUBLIC_GECKOTERMINAL_BASE}/networks/solana/tokens/multi/${joined}`,
    )
  }

  const out: Record<string, { priceUsd: number; liquidityUsd: number }> = {}
  for (const item of payload?.data ?? []) {
    const addr = item.attributes?.address
    if (!addr) continue
    out[addr] = {
      priceUsd: Number(item.attributes?.price_usd ?? 0) || 0,
      liquidityUsd: Number(item.attributes?.total_reserve_in_usd ?? 0) || 0,
    }
  }
  return out
}
