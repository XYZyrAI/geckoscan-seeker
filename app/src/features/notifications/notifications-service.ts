import * as Haptics from 'expo-haptics'
import {
  AndroidImportance,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications'
import { Platform } from 'react-native'

let channelConfigured = false

setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'android' && !channelConfigured) {
    await setNotificationChannelAsync('geckoscan-alerts', {
      name: 'GeckoScan Price & Liquidity Alerts',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 100, 200],
      lightColor: '#10B981',
    })
    channelConfigured = true
  }

  const existing = await getPermissionsAsync()
  if (existing.status === 'granted') {
    return true
  }
  const requested = await requestPermissionsAsync()
  return requested.status === 'granted'
}

export async function sendLocalPriceAlertNotification({
  title,
  body,
  data,
}: {
  title: string
  body: string
  data?: Record<string, unknown>
}) {
  await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
  const granted = await ensureNotificationPermissions().catch(() => false)
  if (!granted) {
    return false
  }

  await scheduleNotificationAsync({
    content: {
      title,
      body,
      data,
    },
    trigger: null,
  })
  return true
}

export async function triggerHapticTap() {
  await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined)
}
