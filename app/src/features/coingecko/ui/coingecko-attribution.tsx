import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking, Pressable, Text, View } from 'react-native'

export function CoinGeckoAttribution({ includeGeckoTerminal = true }: { includeGeckoTerminal?: boolean }) {
  return (
    <View className="flex-row flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 dark:border-neutral-800 dark:bg-neutral-900">
      <Ionicons color="#8DC63F" name="analytics-outline" size={14} />
      <Text className="text-xs text-neutral-600 dark:text-neutral-300">Market data powered by </Text>
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}>
        <Text className="text-xs font-semibold text-emerald-600 underline dark:text-emerald-400">CoinGecko API</Text>
      </Pressable>
      {includeGeckoTerminal ? (
        <>
          <Text className="text-xs text-neutral-500 dark:text-neutral-400">· Onchain DEX pools by</Text>
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://www.geckoterminal.com')}>
            <Text className="text-xs font-semibold text-emerald-600 underline dark:text-emerald-400">
              GeckoTerminal
            </Text>
          </Pressable>
        </>
      ) : null}
    </View>
  )
}
