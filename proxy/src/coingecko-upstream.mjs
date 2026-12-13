const COINGECKO_PRO_BASE = 'https://pro-api.coingecko.com/api/v3'
const COINGECKO_PUBLIC_BASE = 'https://api.coingecko.com/api/v3'
const GECKOTERMINAL_PUBLIC_BASE = 'https://api.geckoterminal.com/api/v2'

/**
 * Resolves the upstream CoinGecko base URL and authentication header
 * strictly on the server so API keys never ship inside the mobile APK.
 */
export function resolveUpstreamConfig(env = process.env) {
  const proKey = (env.COINGECKO_PRO_API_KEY || '').trim()
  const demoKey = (env.COINGECKO_DEMO_API_KEY || '').trim()

  if (proKey) {
    return {
      mode: 'pro',
      baseUrl: COINGECKO_PRO_BASE,
      headers: {
        accept: 'application/json',
        'x-cg-pro-api-key': proKey,
      },
    }
  }

  if (demoKey) {
    return {
      mode: 'demo',
      baseUrl: COINGECKO_PUBLIC_BASE,
      headers: {
        accept: 'application/json',
        'x-cg-demo-api-key': demoKey,
      },
    }
  }

  return {
    mode: 'public',
    baseUrl: COINGECKO_PUBLIC_BASE,
    headers: {
      accept: 'application/json',
    },
  }
}

/**
 * Builds the upstream URL for a CoinGecko v3 path (e.g. /onchain/networks/solana/trending_pools).
 * In public mode without an API key, /onchain/* paths fall back to public GeckoTerminal v2
 * which shares the identical JSON:API response schema.
 */
export function buildUpstreamRequest(path, searchParams = '', config = resolveUpstreamConfig()) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const query = searchParams ? (searchParams.startsWith('?') ? searchParams : `?${searchParams}`) : ''

  if (config.mode === 'public' && normalizedPath.startsWith('/onchain/')) {
    const gtPath = normalizedPath.replace(/^\/onchain/, '')
    return {
      url: `${GECKOTERMINAL_PUBLIC_BASE}${gtPath}${query}`,
      headers: config.headers,
      provider: 'geckoterminal-public',
    }
  }

  return {
    url: `${config.baseUrl}${normalizedPath}${query}`,
    headers: config.headers,
    provider: `coingecko-${config.mode}`,
  }
}

export class TtlCache {
  constructor(ttlMs = 30_000, maxEntries = 500) {
    this.ttlMs = ttlMs
    this.maxEntries = maxEntries
    this.store = new Map()
  }

  get(key, now = Date.now()) {
    const entry = this.store.get(key)
    if (!entry) return null
    if (now > entry.expiresAt) {
      this.store.delete(key)
      return null
    }
    return entry.value
  }

  set(key, value, ttlMs = this.ttlMs, now = Date.now()) {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey)
      }
    }
    this.store.set(key, { value, expiresAt: now + ttlMs })
  }

  size() {
    return this.store.size
  }
}
