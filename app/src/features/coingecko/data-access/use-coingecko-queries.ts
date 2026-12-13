import { useStore } from '@nanostores/react'
import { useQuery } from '@tanstack/react-query'

import { $fiatCurrency, $proxyUrl } from './alerts-store'
import { fetchLongTailRadar, fetchSimplePrices, fetchTokenAudit } from './coingecko-client'
import type { FiatCurrency } from '../domain/token-audit'

export function useTokenAudit(mint: string | null) {
  const proxyUrl = useStore($proxyUrl)

  return useQuery({
    enabled: Boolean(mint && mint.length >= 32),
    queryFn: () => fetchTokenAudit(mint!, proxyUrl),
    queryKey: ['coingecko-token-audit', mint, proxyUrl],
    staleTime: 30_000,
  })
}

export function useLongTailRadar(tab: 'trending' | 'new' | 'rwa', vsOverride?: FiatCurrency) {
  const proxyUrl = useStore($proxyUrl)
  const storedFiat = useStore($fiatCurrency)
  const vs = vsOverride ?? storedFiat

  return useQuery({
    queryFn: () => fetchLongTailRadar(tab, vs, proxyUrl),
    queryKey: ['coingecko-radar', tab, vs, proxyUrl],
    staleTime: 45_000,
  })
}

export function useSolFiatRates() {
  const proxyUrl = useStore($proxyUrl)

  return useQuery({
    queryFn: () => fetchSimplePrices(['solana', 'usd-coin'], ['usd', 'eur', 'gbp', 'jpy', 'sgd'], proxyUrl),
    queryKey: ['coingecko-sol-fx', proxyUrl],
    staleTime: 45_000,
  })
}
