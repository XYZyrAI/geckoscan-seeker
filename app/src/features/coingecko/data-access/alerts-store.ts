import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import { createMmkvCache } from '@/features/cluster/data-access/mmkv-cache'
import type { AlertCondition, FiatCurrency, PriceAlertRule } from '../domain/token-audit'

const storage = createMMKV({ id: 'geckoscan-preferences' })

const alertsCache = createMmkvCache<PriceAlertRule[]>({
  storage,
  storageKey: 'price-alerts-v1',
})

const fiatCache = createMmkvCache<FiatCurrency>({
  storage,
  storageKey: 'fiat-currency-v1',
})

const proxyUrlCache = createMmkvCache<string>({
  storage,
  storageKey: 'proxy-url-v1',
})

const watchlistCache = createMmkvCache<string[]>({
  storage,
  storageKey: 'scanned-history-v1',
})

const DEFAULT_PROXY_URL = (process.env.EXPO_PUBLIC_COINGECKO_PROXY_URL ?? '').trim()

const DEFAULT_ALERTS: PriceAlertRule[] = [
  {
    id: 'default-skr-above',
    mint: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',
    symbol: 'SKR',
    name: 'Seeker',
    condition: 'price_above',
    threshold: 0.05,
    enabled: true,
    createdAt: Date.now(),
    lastTriggeredAt: null,
  },
]

export const $alerts = atom<PriceAlertRule[]>(alertsCache.get() ?? DEFAULT_ALERTS)
export const $fiatCurrency = atom<FiatCurrency>(fiatCache.get() ?? 'usd')
export const $proxyUrl = atom<string>(proxyUrlCache.get() ?? DEFAULT_PROXY_URL)
export const $recentMints = atom<string[]>(watchlistCache.get() ?? ['SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'])

export function addPriceAlert(input: {
  mint: string
  symbol: string
  name: string
  condition: AlertCondition
  threshold: number
}) {
  const next: PriceAlertRule = {
    ...input,
    id: `${input.mint.slice(0, 6)}-${Date.now()}`,
    enabled: true,
    createdAt: Date.now(),
    lastTriggeredAt: null,
  }
  const updated = [next, ...$alerts.get()]
  alertsCache.set(updated)
  $alerts.set(updated)
  return next
}

export function togglePriceAlert(id: string) {
  const updated = $alerts.get().map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
  alertsCache.set(updated)
  $alerts.set(updated)
}

export function removePriceAlert(id: string) {
  const updated = $alerts.get().filter((a) => a.id !== id)
  alertsCache.set(updated)
  $alerts.set(updated)
}

export function markAlertsTriggered(ids: string[], triggeredAt = Date.now()) {
  if (ids.length === 0) return
  const idSet = new Set(ids)
  const updated = $alerts.get().map((a) => (idSet.has(a.id) ? { ...a, lastTriggeredAt: triggeredAt } : a))
  alertsCache.set(updated)
  $alerts.set(updated)
}

export function setFiatCurrency(currency: FiatCurrency) {
  fiatCache.set(currency)
  $fiatCurrency.set(currency)
}

export function setProxyUrl(url: string) {
  const trimmed = url.trim()
  proxyUrlCache.set(trimmed)
  $proxyUrl.set(trimmed)
}

export function recordScannedMint(mint: string) {
  const existing = $recentMints.get().filter((m) => m !== mint)
  const updated = [mint, ...existing].slice(0, 8)
  watchlistCache.set(updated)
  $recentMints.set(updated)
}
