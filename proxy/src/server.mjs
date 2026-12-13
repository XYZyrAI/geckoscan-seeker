import http from 'node:http'
import { URL } from 'node:url'
import { buildUpstreamRequest, resolveUpstreamConfig, TtlCache } from './coingecko-upstream.mjs'

const ALLOWED_SOLANA_MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,OPTIONS',
    'access-control-allow-headers': 'content-type',
    'cache-control': 'no-store',
  })
  res.end(body)
}

async function fetchJsonWithCache({ path, query = '', cache, config, fetchImpl, ttlMs }) {
  const reqInfo = buildUpstreamRequest(path, query, config)
  const cached = cache.get(reqInfo.url)
  if (cached) {
    return { ...cached, cached: true }
  }

  const response = await fetchImpl(reqInfo.url, { headers: reqInfo.headers })
  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = { raw: text }
  }

  if (!response.ok) {
    const err = new Error(`Upstream HTTP ${response.status} for ${path}`)
    err.status = response.status
    err.body = data
    throw err
  }

  const result = { data, provider: reqInfo.provider, cached: false }
  cache.set(reqInfo.url, result, ttlMs)
  return result
}

async function safeFetchOptional(opts) {
  try {
    return await fetchJsonWithCache(opts)
  } catch {
    return null
  }
}

export function createProxyHandler({
  env = process.env,
  fetchImpl = globalThis.fetch,
  cacheTtlMs = Number(process.env.CACHE_TTL_MS || 30_000),
} = {}) {
  const config = resolveUpstreamConfig(env)
  const cache = new TtlCache(cacheTtlMs)
  const startedAt = Date.now()

  async function handler(req, res) {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET,OPTIONS',
        'access-control-allow-headers': 'content-type',
      })
      res.end()
      return
    }

    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' })
      return
    }

    const reqUrl = new URL(req.url || '/', 'http://localhost')
    const pathname = reqUrl.pathname

    try {
      if (pathname === '/health') {
        sendJson(res, 200, {
          ok: true,
          service: 'geckoscan-coingecko-proxy',
          mode: config.mode,
          cacheEntries: cache.size(),
          uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
          attribution: {
            text: 'Market & onchain data powered by CoinGecko API',
            url: 'https://www.coingecko.com/en/api',
          },
        })
        return
      }

      if (pathname.startsWith('/api/cg/')) {
        const cgPath = pathname.slice('/api/cg'.length)
        const allowedPrefixes = [
          '/simple/price',
          '/coins/',
          '/onchain/networks/solana/',
          '/onchain/search/',
          '/search',
        ]
        if (!allowedPrefixes.some((p) => cgPath.startsWith(p))) {
          sendJson(res, 403, { error: 'Endpoint not allowlisted by proxy' })
          return
        }

        const result = await fetchJsonWithCache({
          path: cgPath,
          query: reqUrl.search,
          cache,
          config,
          fetchImpl,
          ttlMs: cacheTtlMs,
        })
        sendJson(res, 200, result)
        return
      }

      const auditMatch = pathname.match(/^\/api\/audit\/([^/]+)$/)
      if (auditMatch) {
        const address = decodeURIComponent(auditMatch[1]).trim()
        if (!ALLOWED_SOLANA_MINT_RE.test(address)) {
          sendJson(res, 400, { error: 'Invalid Solana mint address format' })
          return
        }

        const [tokenRes, infoRes, poolsRes] = await Promise.all([
          safeFetchOptional({
            path: `/onchain/networks/solana/tokens/${address}`,
            cache,
            config,
            fetchImpl,
            ttlMs: cacheTtlMs,
          }),
          safeFetchOptional({
            path: `/onchain/networks/solana/tokens/${address}/info`,
            cache,
            config,
            fetchImpl,
            ttlMs: cacheTtlMs * 2,
          }),
          safeFetchOptional({
            path: `/onchain/networks/solana/tokens/${address}/pools`,
            query: '?page=1',
            cache,
            config,
            fetchImpl,
            ttlMs: cacheTtlMs,
          }),
        ])

        if (!tokenRes && !infoRes && !poolsRes) {
          sendJson(res, 404, { error: 'Token not found on CoinGecko / Solana onchain index', address })
          return
        }

        const topPoolAddress = poolsRes?.data?.data?.[0]?.attributes?.address
        let tradesRes = null
        let ohlcvRes = null

        if (topPoolAddress && ALLOWED_SOLANA_MINT_RE.test(topPoolAddress)) {
          ;[tradesRes, ohlcvRes] = await Promise.all([
            safeFetchOptional({
              path: `/onchain/networks/solana/pools/${topPoolAddress}/trades`,
              cache,
              config,
              fetchImpl,
              ttlMs: 15_000,
            }),
            safeFetchOptional({
              path: `/onchain/networks/solana/pools/${topPoolAddress}/ohlcv/hour`,
              query: '?limit=24',
              cache,
              config,
              fetchImpl,
              ttlMs: 60_000,
            }),
          ])
        }

        sendJson(res, 200, {
          address,
          mode: config.mode,
          token: tokenRes?.data?.data || null,
          info: infoRes?.data?.data || null,
          pools: poolsRes?.data?.data || [],
          trades: tradesRes?.data?.data || [],
          ohlcv: ohlcvRes?.data?.data?.attributes?.ohlcv_list || [],
          attribution: {
            coingecko: 'https://www.coingecko.com/en/api',
            geckoterminal: 'https://www.geckoterminal.com',
          },
        })
        return
      }

      if (pathname === '/api/radar') {
        const tab = reqUrl.searchParams.get('tab') || 'trending'
        const vs = (reqUrl.searchParams.get('vs') || 'usd').toLowerCase()

        let primaryPath = '/onchain/networks/solana/trending_pools'
        let query = '?include=base_token,quote_token,dex&page=1'

        if (tab === 'new') {
          primaryPath = '/onchain/networks/solana/new_pools'
        } else if (tab === 'rwa') {
          primaryPath = '/coins/markets'
          query = `?vs_currency=${encodeURIComponent(vs)}&category=tokenized-assets&order=market_cap_desc&per_page=20&page=1&sparkline=false&price_change_percentage=24h`
        }

        const [primary, fxRates] = await Promise.all([
          fetchJsonWithCache({
            path: primaryPath,
            query,
            cache,
            config,
            fetchImpl,
            ttlMs: cacheTtlMs,
          }),
          safeFetchOptional({
            path: '/simple/price',
            query: '?ids=solana,usd-coin&vs_currencies=usd,eur,gbp,jpy,sgd&include_24hr_change=true',
            cache,
            config,
            fetchImpl,
            ttlMs: cacheTtlMs,
          }),
        ])

        sendJson(res, 200, {
          tab,
          vs,
          mode: config.mode,
          data: primary.data,
          fxRates: fxRates?.data || null,
          attribution: {
            coingecko: 'https://www.coingecko.com/en/api',
            geckoterminal: 'https://www.geckoterminal.com',
          },
        })
        return
      }

      sendJson(res, 404, { error: 'Not found' })
    } catch (error) {
      const status = typeof error?.status === 'number' ? error.status : 502
      sendJson(res, status, {
        error: error?.message || 'Upstream request failed',
        details: error?.body || null,
      })
    }
  }

  return { handler, config, cache }
}

export function createProxyServer(options = {}) {
  const { handler, config, cache } = createProxyHandler(options)
  const server = http.createServer(handler)
  return { server, config, cache, handler }
}

if (process.argv[1]?.endsWith('server.mjs')) {
  const port = Number(process.env.PORT || 8787)
  const { server, config } = createProxyServer()
  server.listen(port, () => {
    console.log(`[geckoscan-proxy] listening on http://localhost:${port} (mode=${config.mode})`)
  })
}

export default createProxyHandler().handler
