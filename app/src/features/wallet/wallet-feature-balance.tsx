import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import type { Lamports } from '@solana/kit'
import { Account } from '@wallet-ui/react-native-kit'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import { $fiatCurrency } from '@/features/coingecko/data-access/alerts-store'
import { useSolFiatRates } from '@/features/coingecko/data-access/use-coingecko-queries'
import { formatFiatAmount } from '@/features/coingecko/domain/token-audit'
import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { formatError } from './util/format-error'
import { WalletUiStatusAlert } from './ui/wallet-ui-status-alert'

export const LAMPORTS_PER_SOL = 1_000_000_000n
function formatLamports(lamports: Lamports) {
  const fractional = lamports % LAMPORTS_PER_SOL
  const whole = lamports / LAMPORTS_PER_SOL

  if (fractional === 0n) {
    return `${whole.toLocaleString()} SOL`
  }

  const fractionalDisplay = fractional.toString().padStart(9, '0').replace(/0+$/, '')
  return `${whole.toLocaleString()}.${fractionalDisplay} SOL`
}

export function WalletFeatureBalance({ account }: { account: Account }) {
  const balance = useGetBalance(account.address)
  const solRates = useSolFiatRates()
  const fiat = useStore($fiatCurrency)
  const { tintColor } = useTheme()
  const value = balance.data?.value
  const balanceText = value !== undefined ? formatLamports(value) : balance.isError ? 'Unable to load' : 'Loading...'
  // A failed refetch keeps the last value, so say so rather than passing it off as current.
  const isStale = value !== undefined && balance.isError

  const solAmount = value !== undefined ? Number(value) / Number(LAMPORTS_PER_SOL) : null
  const solUnitFiat = solRates.data?.solana?.[fiat]
  const fiatText =
    solAmount !== null && typeof solUnitFiat === 'number'
      ? `≈ ${formatFiatAmount(solAmount * solUnitFiat, 1, fiat)} (${fiat.toUpperCase()})`
      : null

  return (
    <Card className="w-full gap-3 p-4">
      <Card.Body className="gap-3">
        <View className="gap-1">
          <View className="flex-row items-center gap-2">
            <Ionicons color={tintColor} name="cash-outline" size={22} />
            <Card.Title className="flex-1 text-xl font-bold">Balance</Card.Title>
            <Pressable
              accessibilityLabel="Refresh balance"
              disabled={balance.isFetching}
              onPress={() => {
                void balance.refetch()
                void solRates.refetch()
              }}
            >
              <Ionicons color={tintColor} name={balance.isFetching ? 'sync-outline' : 'refresh-outline'} size={20} />
            </Pressable>
          </View>
        </View>
        <View className="gap-1">
          <Text className="text-right text-2xl font-bold text-neutral-900 dark:text-white">{balanceText}</Text>
          {fiatText ? (
            <Text className="text-right text-sm font-semibold text-emerald-600 dark:text-emerald-400">{fiatText}</Text>
          ) : null}
          {isStale ? (
            <Text className="text-right text-sm text-neutral-500 dark:text-neutral-400">
              Last known value; refresh failed
            </Text>
          ) : null}
        </View>
        {balance.isError ? (
          <WalletUiStatusAlert description={formatError(balance.error)} status="danger" title="Balance error" />
        ) : null}
        <CoinGeckoAttribution includeGeckoTerminal={false} />
      </Card.Body>
    </Card>
  )
}
