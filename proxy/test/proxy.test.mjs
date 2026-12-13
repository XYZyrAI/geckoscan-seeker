import test from 'node:test'
import assert from 'node:assert/strict'
import { buildUpstreamRequest, resolveUpstreamConfig, TtlCache } from '../src/coingecko-upstream.mjs'
import { createProxyHandler } from '../src/server.mjs'

async function invokeHandler(handler, method, url) {
  let statusCode = 0
  let headers = {}
  let bodyText = ''
  const res = {
    writeHead(code, hdrs = {}) {
      statusCode = code
      headers = hdrs
    },
    end(chunk = '') {
      bodyText += chunk
    },
  }
  await handler({ method, url }, res)
  return {
    status: statusCode,
    headers,
    json: bodyText ? JSON.parse(bodyText) : null,
  }
}

test('resolveUpstreamConfig prioritizes Pro key, then Demo key, then public mode', () => {
  const pro = resolveUpstreamConfig({ COINGECKO_PRO_API_KEY: 'CG-PRO-SECRET', COINGECKO_DEMO_API_KEY: 'CG-DEMO' })
  assert.equal(pro.mode, 'pro')
  assert.equal(pro.baseUrl, 'https://pro-api.coingecko.com/api/v3')
  assert.equal(pro.headers['x-cg-pro-api-key'], 'CG-PRO-SECRET')

  const demo = resolveUpstreamConfig({ COINGECKO_DEMO_API_KEY: 'CG-DEMO-SECRET' })
  assert.equal(demo.mode, 'demo')
  assert.equal(demo.baseUrl, 'https://api.coingecko.com/api/v3')
  assert.equal(demo.headers['x-cg-demo-api-key'], 'CG-DEMO-SECRET')

  const pub = resolveUpstreamConfig({})
  assert.equal(pub.mode, 'public')
  assert.equal(pub.headers['x-cg-pro-api-key'], undefined)
})

test('buildUpstreamRequest maps /onchain paths to GeckoTerminal in public mode and CoinGecko in Pro mode', () => {
  const pubCfg = resolveUpstreamConfig({})
  const pubReq = buildUpstreamRequest('/onchain/networks/solana/trending_pools', '?page=1', pubCfg)
  assert.equal(pubReq.url, 'https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?page=1')

  const proCfg = resolveUpstreamConfig({ COINGECKO_PRO_API_KEY: 'secret' })
  const proReq = buildUpstreamRequest('/onchain/networks/solana/trending_pools', '?page=1', proCfg)
  assert.equal(proReq.url, 'https://pro-api.coingecko.com/api/v3/onchain/networks/solana/trending_pools?page=1')
  assert.equal(proReq.headers['x-cg-pro-api-key'], 'secret')
})

test('TtlCache expires entries after ttlMs', () => {
  const cache = new TtlCache(1000, 10)
  cache.set('k1', { ok: true }, 1000, 100)
  assert.deepEqual(cache.get('k1', 500), { ok: true })
  assert.equal(cache.get('k1', 1200), null)
})

test('proxy handler serves /health, /api/audit/:address, /api/radar, blocks non-allowlisted paths, and never leaks API key', async () => {
  let upstreamCalls = 0
  let seenHeaders = null

  const mockFetch = async (url, init) => {
    upstreamCalls++
    seenHeaders = init?.headers
    if (url.includes('/tokens/So11111111111111111111111111111111111111112/info')) {
      return new Response(JSON.stringify({ data: { id: 'solana_sol', attributes: { name: 'Wrapped SOL', symbol: 'SOL', gt_score: 95 } } }), { status: 200 })
    }
    if (url.includes('/tokens/So11111111111111111111111111111111111111112/pools')) {
      return new Response(JSON.stringify({ data: [{ id: 'pool1', attributes: { address: '58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2', reserve_in_usd: '50000000' } }] }), { status: 200 })
    }
    if (url.includes('/tokens/So11111111111111111111111111111111111111112')) {
      return new Response(JSON.stringify({ data: { id: 'solana_sol', attributes: { price_usd: '180.50' } } }), { status: 200 })
    }
    if (url.includes('/trades')) {
      return new Response(JSON.stringify({ data: [] }), { status: 200 })
    }
    if (url.includes('/ohlcv/')) {
      return new Response(JSON.stringify({ data: { attributes: { ohlcv_list: [[1700000000, 179, 182, 178, 180.5, 1000]] } } }), { status: 200 })
    }
    if (url.includes('/trending_pools')) {
      return new Response(JSON.stringify({ data: [{ id: 'solana_pool_1', attributes: { name: 'SOL / USDC' } }] }), { status: 200 })
    }
    if (url.includes('/simple/price')) {
      return new Response(JSON.stringify({ solana: { usd: 180.5, eur: 168.1 } }), { status: 200 })
    }
    return new Response(JSON.stringify({ error: 'unexpected' }), { status: 404 })
  }

  const { handler } = createProxyHandler({
    env: { COINGECKO_PRO_API_KEY: 'TOP-SECRET-CG-KEY' },
    fetchImpl: mockFetch,
    cacheTtlMs: 60_000,
  })

  const health = await invokeHandler(handler, 'GET', '/health')
  assert.equal(health.status, 200)
  assert.equal(health.json.ok, true)
  assert.equal(health.json.mode, 'pro')
  assert.equal(JSON.stringify(health.json).includes('TOP-SECRET-CG-KEY'), false)

  const forbidden = await invokeHandler(handler, 'GET', '/api/cg/admin/secret')
  assert.equal(forbidden.status, 403)

  const badRes = await invokeHandler(handler, 'GET', '/api/audit/not-a-mint!')
  assert.equal(badRes.status, 400)

  const audit1 = await invokeHandler(handler, 'GET', '/api/audit/So11111111111111111111111111111111111111112')
  assert.equal(audit1.status, 200)
  assert.equal(audit1.json.info.attributes.symbol, 'SOL')
  assert.equal(audit1.json.ohlcv.length, 1)
  assert.equal(seenHeaders['x-cg-pro-api-key'], 'TOP-SECRET-CG-KEY')
  assert.equal(JSON.stringify(audit1.json).includes('TOP-SECRET-CG-KEY'), false)

  const callsAfterFirst = upstreamCalls
  const audit2 = await invokeHandler(handler, 'GET', '/api/audit/So11111111111111111111111111111111111111112')
  assert.equal(audit2.status, 200)
  assert.equal(upstreamCalls, callsAfterFirst, 'second audit call should be served from TTL cache')

  const radar = await invokeHandler(handler, 'GET', '/api/radar?tab=trending&vs=eur')
  assert.equal(radar.status, 200)
  assert.equal(radar.json.fxRates.solana.eur, 168.1)
})
