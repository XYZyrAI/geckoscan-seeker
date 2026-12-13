import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import { useState } from 'react'
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native'

import {
  $alerts,
  $fiatCurrency,
  $proxyUrl,
  markAlertsTriggered,
  removePriceAlert,
  setFiatCurrency,
  togglePriceAlert,
} from '@/features/coingecko/data-access/alerts-store'
import { fetchMultiTokenOnchainPrices } from '@/features/coingecko/data-access/coingecko-client'
import { useLongTailRadar } from '@/features/coingecko/data-access/use-coingecko-queries'
import {
  evaluateAlertTriggers,
  FIAT_CURRENCIES,
  formatFiatAmount,
  formatPriceUsd,
  formatUsdCompact,
  parseNumber,
} from '@/features/coingecko/domain/token-audit'
import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import { sendLocalPriceAlertNotification } from '@/features/notifications/notifications-service'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { formatError } from '@/features/wallet/util/format-error'

type RadarTab = 'trending' | 'new' | 'rwa' | 'alerts'

export function RadarFeatureEntry() {
  const router = useRouter()
  const { tintColor } = useTheme()
  const fiat = useStore($fiatCurrency)
  const alerts = useStore($alerts)
  const proxyUrl = useStore($proxyUrl)
  const [tab, setTab] = useState<RadarTab>('trending')
  const [checkingAlerts, setCheckingAlerts] = useState(false)
  const [alertCheckMsg, setAlertCheckMsg] = useState<string | null>(null)

  const apiTab = tab === 'alerts' ? 'trending' : tab
  const radarQuery = useLongTailRadar(apiTab, fiat)

  const fxRateForUsd =
    fiat === 'usd'
      ? 1
      : (radarQuery.data?.fxRates?.['usd-coin']?.[fiat] ??
        (radarQuery.data?.fxRates?.solana?.[fiat] && radarQuery.data?.fxRates?.solana?.usd
          ? radarQuery.data.fxRates.solana[fiat] / radarQuery.data.fxRates.solana.usd
          : null))

  function openTokenAudit(mint?: string) {
    if (!mint) return
    router.push({ pathname: '/(scan)', params: { mint } })
  }

  async function handleRunAlertCheck() {
    setCheckingAlerts(true)
    setAlertCheckMsg(null)
    try {
      const enabled = alerts.filter((a) => a.enabled)
      if (enabled.length === 0) {
        setAlertCheckMsg('No active alerts configured.')
        return
      }
      const metrics = await fetchMultiTokenOnchainPrices(
        enabled.map((a) => a.mint),
        proxyUrl,
      )
      const triggered = evaluateAlertTriggers(enabled, metrics)
      if (triggered.length === 0) {
        setAlertCheckMsg(`Checked ${enabled.length} alert(s) against live CoinGecko data — no thresholds crossed yet.`)
        return
      }
      markAlertsTriggered(triggered.map((t) => t.rule.id))
      for (const item of triggered) {
        await sendLocalPriceAlertNotification({
          title: `GeckoScan Alert: ${item.rule.symbol}`,
          body: item.message,
          data: { mint: item.rule.mint },
        })
      }
      setAlertCheckMsg(`Triggered ${triggered.length} mobile notification(s)!`)
    } catch (error) {
      setAlertCheckMsg(formatError(error))
    } finally {
      setCheckingAlerts(false)
    }
  }

  return (
    <ShellUiPage>
      {/* Segment Switcher + Fiat Toggle */}
      <Card className="gap-3 p-4">
        <Card.Body className="gap-3">
          <View className="flex-row items-center justify-between">
            <View className="flex-1">
              <Card.Title className="text-lg font-bold">Long-Tail Radar</Card.Title>
              <Card.Description>Solana DEX pools, tokenized RWAs & price alerts</Card.Description>
            </View>
            <Pressable
              accessibilityLabel="Refresh radar"
              disabled={radarQuery.isFetching}
              onPress={() => void radarQuery.refetch()}
            >
              <Ionicons color={tintColor} name={radarQuery.isFetching ? 'sync-outline' : 'refresh-outline'} size={20} />
            </Pressable>
          </View>

          <View className="flex-row flex-wrap gap-2">
            {(
              [
                { id: 'trending', label: 'Trending Pools' },
                { id: 'new', label: 'New Launches' },
                { id: 'rwa', label: 'Tokenized RWAs' },
                { id: 'alerts', label: `Alerts (${alerts.filter((a) => a.enabled).length})` },
              ] as const
            ).map((item) => (
              <Pressable key={item.id} onPress={() => setTab(item.id)}>
                <View pointerEvents="none">
                  <Chip
                    color={tab === item.id ? 'success' : 'default'}
                    size="sm"
                    variant={tab === item.id ? 'primary' : 'soft'}
                  >
                    {item.label}
                  </Chip>
                </View>
              </Pressable>
            ))}
          </View>

          <View className="flex-row items-center gap-1.5">
            <Text className="mr-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">Fiat:</Text>
            {FIAT_CURRENCIES.map((cur) => (
              <Pressable key={cur.code} onPress={() => setFiatCurrency(cur.code)}>
                <View pointerEvents="none">
                  <Chip
                    color={fiat === cur.code ? 'accent' : 'default'}
                    size="sm"
                    variant={fiat === cur.code ? 'primary' : 'soft'}
                  >
                    {cur.label}
                  </Chip>
                </View>
              </Pressable>
            ))}
          </View>
        </Card.Body>
      </Card>

      {tab === 'alerts' ? (
        <Card className="gap-3 p-4">
          <Card.Body className="gap-3">
            <View className="flex-row items-center justify-between">
              <Card.Title className="text-base font-bold">Live Mobile Alerts</Card.Title>
              <Button
                size="sm"
                isDisabled={checkingAlerts}
                variant="primary"
                onPress={() => void handleRunAlertCheck()}
              >
                {checkingAlerts ? 'Checking...' : 'Check Now'}
              </Button>
            </View>
            {alertCheckMsg ? (
              <Text className="rounded-lg bg-neutral-100 p-2.5 text-xs text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
                {alertCheckMsg}
              </Text>
            ) : null}

            {alerts.length === 0 ? (
              <Text className="text-sm text-neutral-500 dark:text-neutral-400">
                No alerts yet. Open any token in Scan and tap &quot;Set Alert&quot;.
              </Text>
            ) : (
              alerts.map((rule) => (
                <View
                  key={rule.id}
                  className="flex-row items-center justify-between rounded-xl border border-neutral-200 p-3 dark:border-neutral-800"
                >
                  <Pressable className="flex-1 pr-2" onPress={() => openTokenAudit(rule.mint)}>
                    <Text className="text-sm font-bold text-neutral-900 dark:text-white">
                      {`${rule.symbol} · ${rule.condition.replace('_', ' ')} ${rule.condition === 'liquidity_below' ? formatUsdCompact(rule.threshold) : formatPriceUsd(rule.threshold)}`}
                    </Text>
                    <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                      {rule.enabled ? 'Armed (tap to audit token)' : 'Paused'}
                    </Text>
                  </Pressable>
                  <View className="flex-row items-center gap-2">
                    <Button size="sm" variant="outline" onPress={() => togglePriceAlert(rule.id)}>
                      {rule.enabled ? 'Pause' : 'Arm'}
                    </Button>
                    <Pressable accessibilityLabel="Delete alert" onPress={() => removePriceAlert(rule.id)}>
                      <Ionicons color="#EF4444" name="trash-outline" size={18} />
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </Card.Body>
        </Card>
      ) : radarQuery.isLoading ? (
        <Card className="items-center gap-3 p-6">
          <ActivityIndicator color={tintColor} size="large" />
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">Loading CoinGecko live feed...</Text>
        </Card>
      ) : radarQuery.isError ? (
        <Card className="gap-3 p-4">
          <Text className="font-bold text-red-500">Feed Unavailable</Text>
          <Text className="text-xs text-neutral-500">{formatError(radarQuery.error)}</Text>
          <Button variant="outline" onPress={() => void radarQuery.refetch()}>
            Retry
          </Button>
        </Card>
      ) : tab === 'rwa' ? (
        <View className="gap-3">
          {(radarQuery.data?.rwaCoins ?? []).map((coin) => {
            const pct = coin.price_change_percentage_24h ?? 0
            return (
              <Card key={coin.id} className="p-3.5">
                <View className="flex-row items-center gap-3">
                  <Image className="h-9 w-9 rounded-full bg-neutral-200" source={{ uri: coin.image }} />
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-neutral-900 dark:text-white">{coin.name}</Text>
                    <Text className="text-xs uppercase text-neutral-500 dark:text-neutral-400">
                      {`${coin.symbol} · MCap ${formatUsdCompact(coin.market_cap)}`}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-sm font-bold text-neutral-900 dark:text-white">
                      {formatFiatAmount(coin.current_price, 1, fiat)}
                    </Text>
                    <Text className={`text-xs font-semibold ${pct >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                      {`${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`}
                    </Text>
                  </View>
                </View>
              </Card>
            )
          })}
        </View>
      ) : (
        <View className="gap-3">
          {(radarQuery.data?.pools ?? []).map((pool) => {
            const baseTokenId = pool.relationships?.base_token?.data?.id
            const baseToken = baseTokenId ? radarQuery.data?.includedTokens[baseTokenId] : undefined
            const mint = baseToken?.address ?? baseTokenId?.replace(/^solana_/, '')
            const priceUsd = parseNumber(pool.attributes.base_token_price_usd) ?? 0
            const liq = parseNumber(pool.attributes.reserve_in_usd) ?? 0
            const vol = parseNumber(pool.attributes.volume_usd?.h24) ?? 0
            const chg = parseNumber(pool.attributes.price_change_percentage?.h24) ?? 0
            const dexName = pool.relationships?.dex?.data?.id ?? 'Solana DEX'

            return (
              <Pressable key={pool.id} onPress={() => openTokenAudit(mint)}>
                <Card className="p-3.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-neutral-900 dark:text-white">
                        {pool.attributes.name || baseToken?.symbol || 'Solana Pool'}
                      </Text>
                      <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                        {`${dexName.toUpperCase()} · Liq ${formatUsdCompact(liq)} · Vol ${formatUsdCompact(vol)}`}
                      </Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-sm font-bold text-neutral-900 dark:text-white">
                        {fiat === 'usd' ? formatPriceUsd(priceUsd) : formatFiatAmount(priceUsd, fxRateForUsd, fiat)}
                      </Text>
                      <Text className={`text-xs font-semibold ${chg >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                        {`${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%`}
                      </Text>
                    </View>
                  </View>
                </Card>
              </Pressable>
            )
          })}
        </View>
      )}

      <CoinGeckoAttribution includeGeckoTerminal={tab !== 'rwa'} />
    </ShellUiPage>
  )
}
