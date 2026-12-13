import test from 'node:test'
import assert from 'node:assert/strict'
import {
  computeTokenRiskReport,
  evaluateAlertTriggers,
  extractSolanaMintFromQr,
  formatPriceUsd,
  formatUsdCompact,
  type PriceAlertRule,
  type TokenAuditResponse,
} from './token-audit.ts'

test('extractSolanaMintFromQr parses raw mint, Solana Pay URIs, and DEX URLs', () => {
  const skrMint = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
  assert.equal(extractSolanaMintFromQr(skrMint), skrMint)
  assert.equal(
    extractSolanaMintFromQr(`solana:9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM?spl-token=${skrMint}&amount=5`),
    skrMint,
  )
  assert.equal(extractSolanaMintFromQr(`https://jup.ag/swap/SOL-${skrMint}`), skrMint)
  assert.equal(extractSolanaMintFromQr(`https://solscan.io/token/${skrMint}`), skrMint)
  assert.equal(extractSolanaMintFromQr('not a solana token'), null)
})

test('computeTokenRiskReport scores healthy established token as LOW RISK', () => {
  const now = Date.parse('2026-12-12T12:00:00Z')
  const healthyAudit: TokenAuditResponse = {
    address: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',
    mode: 'pro',
    token: {
      id: 'solana_skr',
      attributes: {
        symbol: 'SKR',
        name: 'Seeker',
        price_usd: '0.42',
        fdv_usd: '42000000',
        total_reserve_in_usd: '1250000',
      },
    },
    info: {
      id: 'solana_skr_info',
      attributes: {
        symbol: 'SKR',
        coingecko_coin_id: 'seeker',
        gt_score: 88,
        gt_verified: true,
        holders: {
          count: 45000,
          distribution_percentage: { top_10: 28.5 },
        },
      },
    },
    pools: [
      {
        id: 'pool_1',
        attributes: {
          address: 'PoolAddr11111111111111111111111111111111111',
          reserve_in_usd: '1250000',
          pool_created_at: '2026-01-15T00:00:00Z',
          transactions: { h24: { buys: 1400, sells: 1100 } },
        },
      },
    ],
    trades: [],
    ohlcv: [],
  }

  const report = computeTokenRiskReport(healthyAudit, now)
  assert.equal(report.verdict, 'LOW RISK')
  assert.ok(report.score >= 80, `expected score >= 80, got ${report.score}`)
  assert.ok(report.memoPayload.startsWith('GeckoScan|SKRbvo6G|'))
})

test('computeTokenRiskReport flags thin, brand-new, sell-heavy token as HIGH RISK', () => {
  const now = Date.parse('2026-12-12T12:00:00Z')
  const riskyAudit: TokenAuditResponse = {
    address: 'FakeMint11111111111111111111111111111111111',
    mode: 'public',
    token: {
      id: 'solana_risky',
      attributes: {
        symbol: 'RUGX',
        price_usd: '0.00012',
        fdv_usd: '5000000',
        total_reserve_in_usd: '4200',
      },
    },
    info: {
      id: 'solana_risky_info',
      attributes: {
        symbol: 'RUGX',
        gt_score: 30,
        gt_verified: false,
        holders: {
          distribution_percentage: { top_10: 84 },
        },
      },
    },
    pools: [
      {
        id: 'pool_risk',
        attributes: {
          address: 'PoolRisk11111111111111111111111111111111111',
          reserve_in_usd: '4200',
          pool_created_at: '2026-12-12T06:00:00Z',
          transactions: { h24: { buys: 40, sells: 160 } },
        },
      },
    ],
    trades: [],
    ohlcv: [],
  }

  const report = computeTokenRiskReport(riskyAudit, now)
  assert.equal(report.verdict, 'HIGH RISK')
  assert.ok(report.score < 45, `expected score < 45, got ${report.score}`)
  assert.equal(report.sellRatioPct, 80)
})

test('evaluateAlertTriggers detects crossed thresholds and respects cooldown', () => {
  const now = 1_700_000_000_000
  const alerts: PriceAlertRule[] = [
    {
      id: 'a1',
      mint: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',
      symbol: 'SKR',
      name: 'Seeker',
      condition: 'price_above',
      threshold: 0.4,
      enabled: true,
      createdAt: now - 10_000,
    },
    {
      id: 'a2',
      mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
      symbol: 'BONK',
      name: 'Bonk',
      condition: 'liquidity_below',
      threshold: 100_000,
      enabled: true,
      createdAt: now - 10_000,
      lastTriggeredAt: now - 1000, // in cooldown
    },
  ]

  const triggered = evaluateAlertTriggers(
    alerts,
    {
      SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3: { priceUsd: 0.45, liquidityUsd: 1_200_000 },
      DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { priceUsd: 0.00002, liquidityUsd: 50_000 },
    },
    5 * 60 * 1000,
    now,
  )

  assert.equal(triggered.length, 1)
  assert.equal(triggered[0].rule.id, 'a1')
  assert.equal(formatUsdCompact(1_250_000), '$1.25M')
  assert.equal(formatPriceUsd(0.0000215), '$0.0000215')
})
