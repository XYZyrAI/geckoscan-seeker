import { Text, View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'

interface OhlcvSparklineProps {
  ohlcv: number[][]
  height?: number
  width?: number
}

/**
 * Renders a native SVG 24h price sparkline from CoinGecko OHLCV tuples:
 * [timestamp, open, high, low, close, volume].
 */
export function OhlcvSparkline({ ohlcv, height = 76, width = 300 }: OhlcvSparklineProps) {
  if (!ohlcv || ohlcv.length < 2) {
    return (
      <View className="h-16 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-900">
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">
          24h OHLCV chart unavailable for this pool
        </Text>
      </View>
    )
  }

  // CoinGecko returns newest candle first; reverse for chronological left-to-right plot.
  const closes = [...ohlcv]
    .reverse()
    .map((row) => Number(row[4] ?? row[1] ?? 0))
    .filter((v) => Number.isFinite(v) && v > 0)
  if (closes.length < 2) {
    return null
  }

  const min = Math.min(...closes)
  const max = Math.max(...closes)
  const span = max - min || min * 0.01 || 1
  const padY = 6

  const points = closes.map((val, idx) => {
    const x = (idx / (closes.length - 1)) * width
    const y = padY + ((max - val) / span) * (height - padY * 2)
    return { x, y }
  })

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`
  const isUp = closes[closes.length - 1] >= closes[0]
  const stroke = isUp ? '#10B981' : '#EF4444'

  return (
    <View className="overflow-hidden rounded-xl bg-neutral-50 p-2 dark:bg-neutral-900/70">
      <Svg height={height} viewBox={`0 0 ${width} ${height}`} width="100%">
        <Defs>
          <LinearGradient id="cgSparkGrad" x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0" stopColor={stroke} stopOpacity="0.28" />
            <Stop offset="1" stopColor={stroke} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>
        <Path d={areaPath} fill="url(#cgSparkGrad)" />
        <Path d={linePath} fill="none" stroke={stroke} strokeWidth={2.2} />
      </Svg>
    </View>
  )
}
