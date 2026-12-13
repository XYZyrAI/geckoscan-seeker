import Constants from 'expo-constants'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { $fiatCurrency, $proxyUrl, setFiatCurrency, setProxyUrl } from '@/features/coingecko/data-access/alerts-store'
import { FIAT_CURRENCIES } from '@/features/coingecko/domain/token-audit'
import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import packageJson from '../../../package.json'

export function SettingsFeatureEntry() {
  const { tintColor } = useTheme()
  const appName = Constants.expoConfig?.name ?? 'GeckoScan Seeker'
  const appVersion = packageJson.version
  const fiat = useStore($fiatCurrency)
  const storedProxyUrl = useStore($proxyUrl)
  const [proxyDraft, setProxyDraft] = useState(storedProxyUrl)
  const [savedNotice, setSavedNotice] = useState(false)

  return (
    <ShellUiPage contentClassName="flex-1 justify-between gap-6">
      <View className="gap-5">
        <Link asChild href="/settings/cluster">
          <Pressable accessibilityRole="button">
            <Card className="gap-2 p-5">
              <View className="flex-row items-center gap-2">
                <Ionicons color={tintColor} name="server-outline" size={22} />
                <Card.Title className="flex-1 text-xl font-bold">Cluster</Card.Title>
                <Ionicons color={tintColor} name="chevron-forward" size={18} />
              </View>
              <Card.Description className="leading-relaxed">RPC and wallet authorization target.</Card.Description>
            </Card>
          </Pressable>
        </Link>

        <Card className="gap-3 p-5">
          <Card.Title className="text-lg font-bold">CoinGecko Proxy & Fiat</Card.Title>
          <Card.Description>
            Optional backend proxy URL so CoinGecko Analyst/Pro API keys stay off the device. Leave blank for public
            fallback.
          </Card.Description>
          <Input
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://10.0.2.2:8787"
            value={proxyDraft}
            onChangeText={(text) => {
              setProxyDraft(text)
              setSavedNotice(false)
            }}
          />
          <View className="flex-row gap-2">
            <Button
              className="flex-1"
              size="sm"
              variant="primary"
              onPress={() => {
                setProxyUrl(proxyDraft)
                setSavedNotice(true)
              }}
            >
              Save Proxy URL
            </Button>
            <Button
              size="sm"
              variant="outline"
              onPress={() => {
                setProxyDraft('')
                setProxyUrl('')
                setSavedNotice(true)
              }}
            >
              Public Mode
            </Button>
          </View>
          {savedNotice ? (
            <Text className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {storedProxyUrl ? `Proxy set to ${storedProxyUrl}` : 'Using public unauthenticated CoinGecko fallback'}
            </Text>
          ) : null}

          <View className="flex-row flex-wrap items-center gap-1.5 pt-2">
            <Text className="mr-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">Display Fiat:</Text>
            {FIAT_CURRENCIES.map((cur) => (
              <Pressable key={cur.code} onPress={() => setFiatCurrency(cur.code)}>
                <View pointerEvents="none">
                  <Chip
                    color={fiat === cur.code ? 'success' : 'default'}
                    size="sm"
                    variant={fiat === cur.code ? 'primary' : 'soft'}
                  >
                    {cur.label}
                  </Chip>
                </View>
              </Pressable>
            ))}
          </View>
        </Card>

        <ShellUiThemeSwitcher />
        <CoinGeckoAttribution />
      </View>
      <Text className="w-full py-3 text-center text-muted">{`${appName} v${appVersion}`}</Text>
    </ShellUiPage>
  )
}
