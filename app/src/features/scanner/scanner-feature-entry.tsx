import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Clipboard from 'expo-clipboard'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import { Input } from 'heroui-native/input'
import { useMemo, useState } from 'react'
import { ActivityIndicator, Image, Linking, Pressable, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { addPriceAlert, recordScannedMint } from '@/features/coingecko/data-access/alerts-store'
import { CURATED_SOLANA_TOKENS } from '@/features/coingecko/data-access/coingecko-client'
import { useTokenAudit } from '@/features/coingecko/data-access/use-coingecko-queries'
import {
  type AlertCondition,
  computeTokenRiskReport,
  extractSolanaMintFromQr,
  formatPriceUsd,
  formatUsdCompact,
  parseNumber,
} from '@/features/coingecko/domain/token-audit'
import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import { OhlcvSparkline } from '@/features/coingecko/ui/ohlcv-sparkline'
import { sendLocalPriceAlertNotification, triggerHapticTap } from '@/features/notifications/notifications-service'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { useWalletSignAndSendTransaction } from '@/features/wallet/data-access/use-wallet-sign-and-send-transaction'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'

const DEFAULT_MINT = CURATED_SOLANA_TOKENS[0].mint

export function ScannerFeatureEntry() {
  const params = useLocalSearchParams<{ mint?: string }>()
  const router = useRouter()
  const { tintColor } = useTheme()
  const wallet = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const [permission, requestPermission] = useCameraPermissions()

  const activeMint = (params.mint ? extractSolanaMintFromQr(params.mint) : null) ?? DEFAULT_MINT
  const [draftInput, setDraftInput] = useState<string | null>(null)
  const inputText = draftInput ?? activeMint
  const [cameraOpen, setCameraOpen] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)

  // Alert creation inline state
  const [alertOpen, setAlertOpen] = useState(false)
  const [alertCondition, setAlertCondition] = useState<AlertCondition>('price_above')
  const [alertThreshold, setAlertThreshold] = useState('')
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null)

  // On-chain MWA attestation state
  const [attestStatus, setAttestStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const { isPending: isAttesting, mutateAsync: sendMemoTx } = useWalletSignAndSendTransaction({
    account: wallet.account!,
    client,
    getTransactionSigner: wallet.getTransactionSigner,
  })

  const auditQuery = useTokenAudit(activeMint)
  const report = useMemo(() => {
    if (!auditQuery.data) return null
    return computeTokenRiskReport(auditQuery.data)
  }, [auditQuery.data])

  const tokenInfo = auditQuery.data?.info?.attributes
  const tokenMarket = auditQuery.data?.token?.attributes
  const topPool = auditQuery.data?.pools?.[0]?.attributes
  const symbol = tokenInfo?.symbol || tokenMarket?.symbol || 'TOKEN'
  const name = tokenInfo?.name || tokenMarket?.name || ellipsify(activeMint)
  const priceUsd = parseNumber(tokenMarket?.price_usd) ?? parseNumber(topPool?.base_token_price_usd) ?? 0
  const change24h = parseNumber(topPool?.price_change_percentage?.h24)
  const logoUrl = tokenInfo?.image?.small || tokenInfo?.image_url || tokenMarket?.image_url

  function handleInspectRaw(raw: string) {
    const parsed = extractSolanaMintFromQr(raw)
    if (!parsed) {
      setScanError('Could not extract a valid Solana mint address from that input or QR code.')
      return
    }
    setScanError(null)
    setAttestStatus(null)
    setAlertFeedback(null)
    setDraftInput(null)
    router.setParams({ mint: parsed })
    recordScannedMint(parsed)
    void triggerHapticTap()
  }

  async function handlePasteClipboard() {
    const text = await Clipboard.getStringAsync()
    if (!text.trim()) {
      setScanError('Clipboard is empty.')
      return
    }
    handleInspectRaw(text)
  }

  async function handleToggleCamera() {
    if (cameraOpen) {
      setCameraOpen(false)
      return
    }
    if (!permission?.granted) {
      const res = await requestPermission()
      if (!res.granted) {
        setScanError('Camera permission is required to scan token QR codes.')
        return
      }
    }
    setScanError(null)
    setCameraOpen(true)
  }

  async function handleAttestOnChain() {
    if (!report) return
    setAttestStatus(null)
    try {
      if (!wallet.account) {
        await wallet.connect()
        setAttestStatus({
          ok: true,
          text: 'Wallet connected via Mobile Wallet Adapter. Tap "Attest Audit On-Chain" again to sign the memo.',
        })
        return
      }
      const sig = await sendMemoTx(report.memoPayload)
      void triggerHapticTap()
      setAttestStatus({
        ok: true,
        text: `On-chain memo attested on ${cluster.label}: ${sig}`,
      })
    } catch (error) {
      setAttestStatus({
        ok: false,
        text: formatError(error),
      })
    }
  }

  async function handleSaveAlert() {
    const numeric = Number(alertThreshold)
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setAlertFeedback('Enter a valid positive threshold.')
      return
    }
    addPriceAlert({
      mint: activeMint,
      symbol,
      name,
      condition: alertCondition,
      threshold: numeric,
    })
    setAlertOpen(false)
    setAlertThreshold('')
    const msg = `Armed alert: ${symbol} ${alertCondition.replace('_', ' ')} ${numeric}`
    setAlertFeedback(msg)
    await sendLocalPriceAlertNotification({
      title: `GeckoScan Alert Armed: ${symbol}`,
      body: msg,
      data: { mint: activeMint },
    })
  }

  return (
    <ShellUiPage>
      {/* Scan Input & Camera Controls */}
      <Card className="gap-3 p-4">
        <Card.Body className="gap-3">
          <View className="flex-row items-center justify-between">
            <View className="flex-1">
              <Card.Title className="text-lg font-bold">Scan Before You Buy</Card.Title>
              <Card.Description>Scan any Solana token QR or paste a mint address</Card.Description>
            </View>
            <Button size="sm" variant={cameraOpen ? 'primary' : 'outline'} onPress={() => void handleToggleCamera()}>
              <View className="flex-row items-center gap-1.5">
                <Ionicons color={cameraOpen ? '#FFFFFF' : tintColor} name="qr-code-outline" size={16} />
                <Button.Label>{cameraOpen ? 'Close' : 'Scan QR'}</Button.Label>
              </View>
            </Button>
          </View>

          {cameraOpen ? (
            <View className="h-56 overflow-hidden rounded-2xl border border-emerald-500/40 bg-black">
              <CameraView
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                style={{ flex: 1 }}
                onBarcodeScanned={({ data }) => {
                  const extracted = extractSolanaMintFromQr(data)
                  if (extracted) {
                    setCameraOpen(false)
                    handleInspectRaw(extracted)
                  }
                }}
              />
              <View className="absolute inset-x-0 bottom-2 items-center">
                <Text className="rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white">
                  Point camera at Solana token or Solana Pay QR
                </Text>
              </View>
            </View>
          ) : null}

          <View className="flex-row items-center gap-2">
            <View className="flex-1">
              <Input
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Solana mint, Solana Pay URI, or DEX URL"
                value={inputText}
                onChangeText={setDraftInput}
              />
            </View>
          </View>

          <View className="flex-row gap-2">
            <Button className="flex-1" variant="primary" onPress={() => handleInspectRaw(inputText)}>
              <View className="flex-row items-center gap-1.5">
                <Ionicons color="#FFFFFF" name="shield-checkmark-outline" size={16} />
                <Button.Label>Audit Token</Button.Label>
              </View>
            </Button>
            <Button variant="outline" onPress={() => void handlePasteClipboard()}>
              <View className="flex-row items-center gap-1.5">
                <Ionicons color={tintColor} name="clipboard-outline" size={16} />
                <Button.Label>Paste</Button.Label>
              </View>
            </Button>
          </View>

          {scanError ? <Text className="text-xs font-medium text-red-500">{scanError}</Text> : null}

          {/* Quick-Scan Chips */}
          <View className="flex-row flex-wrap gap-2 pt-1">
            {CURATED_SOLANA_TOKENS.map((item) => {
              const selected = activeMint === item.mint
              return (
                <Pressable key={item.mint} accessibilityRole="button" onPress={() => handleInspectRaw(item.mint)}>
                  <View pointerEvents="none">
                    <Chip color={selected ? 'success' : 'default'} size="sm" variant={selected ? 'primary' : 'soft'}>
                      {`${item.symbol}${item.badge === 'Seeker' ? ' ★' : ''}`}
                    </Chip>
                  </View>
                </Pressable>
              )
            })}
          </View>
        </Card.Body>
      </Card>

      {/* Audit Loading / Error / Result */}
      {auditQuery.isLoading ? (
        <Card className="items-center gap-3 p-6">
          <ActivityIndicator color={tintColor} size="large" />
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">
            Querying CoinGecko Onchain Security, Pools & Trades...
          </Text>
        </Card>
      ) : auditQuery.isError ? (
        <Card className="gap-3 p-4">
          <Text className="text-base font-bold text-red-500">Audit Lookup Failed</Text>
          <Text className="text-sm text-neutral-600 dark:text-neutral-300">{formatError(auditQuery.error)}</Text>
          <Button variant="outline" onPress={() => void auditQuery.refetch()}>
            Retry CoinGecko Fetch
          </Button>
        </Card>
      ) : report && auditQuery.data ? (
        <>
          {/* Token Summary & Risk Verdict */}
          <Card className="gap-3 p-4">
            <Card.Body className="gap-3">
              <View className="flex-row items-center gap-3">
                {logoUrl ? (
                  <Image className="h-11 w-11 rounded-full bg-neutral-200" source={{ uri: logoUrl }} />
                ) : (
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-emerald-500/20">
                    <Text className="font-bold text-emerald-600 dark:text-emerald-400">{symbol.slice(0, 3)}</Text>
                  </View>
                )}
                <View className="flex-1">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-lg font-bold text-neutral-900 dark:text-white">{name}</Text>
                    <Chip size="sm" variant="soft">
                      {symbol}
                    </Chip>
                  </View>
                  <Text className="text-xs text-neutral-500 dark:text-neutral-400">{ellipsify(activeMint, 6)}</Text>
                </View>
                <View className="items-end">
                  <Text className="text-lg font-bold text-neutral-900 dark:text-white">{formatPriceUsd(priceUsd)}</Text>
                  {change24h !== null ? (
                    <Text className={`text-xs font-semibold ${change24h >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                      {`${change24h >= 0 ? '+' : ''}${change24h.toFixed(2)}% (24h)`}
                    </Text>
                  ) : null}
                </View>
              </View>

              {/* 24h OHLCV Sparkline */}
              <OhlcvSparkline ohlcv={auditQuery.data.ohlcv} />

              {/* Score & Verdict Banner */}
              <View className="flex-row items-center justify-between rounded-xl bg-neutral-100 p-3 dark:bg-neutral-900">
                <View className="flex-1 pr-3">
                  <Text className="text-xs uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Seeker Safety Score
                  </Text>
                  <Text className="text-2xl font-extrabold text-neutral-900 dark:text-white">{`${report.score} / 100`}</Text>
                  <Text className="mt-0.5 text-xs leading-snug text-neutral-600 dark:text-neutral-300">
                    {report.summary}
                  </Text>
                </View>
                <Chip color={report.verdictColor} size="md" variant="primary">
                  {report.verdict}
                </Chip>
              </View>

              {/* Plain-Language Signals */}
              <View className="gap-2">
                {report.signals.map((sig) => (
                  <View
                    key={sig.id}
                    className="flex-row items-start gap-2.5 rounded-xl border border-neutral-200 p-2.5 dark:border-neutral-800"
                  >
                    <Ionicons
                      color={sig.severity === 'good' ? '#10B981' : sig.severity === 'caution' ? '#F59E0B' : '#EF4444'}
                      name={
                        sig.severity === 'good'
                          ? 'checkmark-circle'
                          : sig.severity === 'caution'
                            ? 'alert-circle'
                            : 'warning'
                      }
                      size={18}
                    />
                    <View className="flex-1">
                      <Text className="text-xs font-bold text-neutral-900 dark:text-white">{sig.label}</Text>
                      <Text className="text-xs text-neutral-600 dark:text-neutral-400">{sig.detail}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Mobile Actions Row */}
              <View className="gap-2 pt-1">
                <Button isDisabled={isAttesting} variant="primary" onPress={() => void handleAttestOnChain()}>
                  <View className="flex-row items-center gap-2">
                    <Ionicons color="#FFFFFF" name="finger-print-outline" size={18} />
                    <Button.Label>
                      {isAttesting
                        ? 'Signing via MWA...'
                        : wallet.account
                          ? 'Attest Audit On-Chain (MWA)'
                          : 'Connect MWA & Attest Audit'}
                    </Button.Label>
                  </View>
                </Button>

                <View className="flex-row gap-2">
                  <Button className="flex-1" variant="outline" onPress={() => setAlertOpen((v) => !v)}>
                    <View className="flex-row items-center gap-1.5">
                      <Ionicons color={tintColor} name="notifications-outline" size={16} />
                      <Button.Label>Set Alert</Button.Label>
                    </View>
                  </Button>
                  <Button
                    className="flex-1"
                    variant="outline"
                    onPress={() =>
                      void Linking.openURL(
                        `https://longtail-microstructure-terminal.vercel.app/?inputMint=So11111111111111111111111111111111111111112&outputMint=${encodeURIComponent(activeMint)}&swap=1`,
                      )
                    }
                  >
                    <View className="flex-row items-center gap-1.5">
                      <Ionicons color={tintColor} name="swap-horizontal-outline" size={16} />
                      <Button.Label>Swap on Jupiter</Button.Label>
                    </View>
                  </Button>
                </View>
              </View>

              {attestStatus ? (
                <View className={`rounded-xl p-3 ${attestStatus.ok ? 'bg-emerald-500/15' : 'bg-red-500/15'}`}>
                  <Text
                    className={`text-xs font-medium ${attestStatus.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-red-300'}`}
                  >
                    {attestStatus.text}
                  </Text>
                </View>
              ) : null}

              {alertFeedback ? (
                <View className="rounded-xl bg-blue-500/15 p-3">
                  <Text className="text-xs font-medium text-blue-700 dark:text-blue-300">{alertFeedback}</Text>
                </View>
              ) : null}

              {/* Inline Alert Builder */}
              {alertOpen ? (
                <View className="gap-2 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800">
                  <Text className="text-xs font-bold text-neutral-900 dark:text-white">
                    {`New Mobile Notification Alert for ${symbol}`}
                  </Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'price_above', label: 'Price >=' },
                        { id: 'price_below', label: 'Price <=' },
                        { id: 'liquidity_below', label: 'Liquidity <=' },
                      ] as const
                    ).map((opt) => (
                      <Pressable key={opt.id} onPress={() => setAlertCondition(opt.id)}>
                        <View pointerEvents="none">
                          <Chip
                            color={alertCondition === opt.id ? 'success' : 'default'}
                            size="sm"
                            variant={alertCondition === opt.id ? 'primary' : 'soft'}
                          >
                            {opt.label}
                          </Chip>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                  <Input
                    keyboardType="decimal-pad"
                    placeholder={
                      alertCondition === 'liquidity_below'
                        ? 'Min liquidity USD (e.g. 50000)'
                        : `Target USD (now ${priceUsd})`
                    }
                    value={alertThreshold}
                    onChangeText={setAlertThreshold}
                  />
                  <Button size="sm" variant="primary" onPress={() => void handleSaveAlert()}>
                    Arm Push Alert
                  </Button>
                </View>
              ) : null}
            </Card.Body>
          </Card>

          {/* Top Pools & Recent Trades */}
          <Card className="gap-3 p-4">
            <Card.Body className="gap-2.5">
              <Card.Title className="text-base font-bold">Top Solana DEX Pools</Card.Title>
              {auditQuery.data.pools.slice(0, 3).map((pool) => {
                const dexId = pool.relationships?.dex?.data?.id ?? 'Solana DEX'
                const liq = parseNumber(pool.attributes.reserve_in_usd)
                const vol = parseNumber(pool.attributes.volume_usd?.h24)
                return (
                  <View
                    key={pool.id}
                    className="flex-row items-center justify-between rounded-xl bg-neutral-50 p-2.5 dark:bg-neutral-900"
                  >
                    <View className="flex-1">
                      <Text className="text-xs font-bold text-neutral-900 dark:text-white">
                        {pool.attributes.name || 'Pool'}
                      </Text>
                      <Text className="text-[11px] uppercase text-neutral-500 dark:text-neutral-400">{dexId}</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-xs font-semibold text-neutral-900 dark:text-white">
                        {`Liq ${formatUsdCompact(liq)}`}
                      </Text>
                      <Text className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {`24h Vol ${formatUsdCompact(vol)}`}
                      </Text>
                    </View>
                  </View>
                )
              })}

              {auditQuery.data.trades.length > 0 ? (
                <View className="gap-1.5 pt-2">
                  <Text className="text-xs font-bold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Recent DEX Trades
                  </Text>
                  {auditQuery.data.trades.slice(0, 4).map((trade) => {
                    const isBuy = trade.attributes.kind === 'buy'
                    const volUsd = parseNumber(trade.attributes.volume_in_usd)
                    return (
                      <View key={trade.id} className="flex-row items-center justify-between py-1">
                        <Text className={`text-xs font-bold uppercase ${isBuy ? 'text-emerald-500' : 'text-red-500'}`}>
                          {isBuy ? 'BUY' : 'SELL'}
                        </Text>
                        <Text className="text-xs text-neutral-600 dark:text-neutral-300">
                          {formatUsdCompact(volUsd)}
                        </Text>
                      </View>
                    )
                  })}
                </View>
              ) : null}
            </Card.Body>
          </Card>
        </>
      ) : null}

      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
