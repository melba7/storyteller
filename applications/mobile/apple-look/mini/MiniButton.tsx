// LOFI-FORK: a button in the tab bar's mini player (see FORK.md).
import { type LucideIcon, Moon } from "lucide-react-native"
import { ActivityIndicator, View } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { PressableScale } from "@/podcasts/PressableScale"
import { SFIcon } from "@/podcasts/SFIcon"

/** As high as the mini player, so a finger never misses it there. */
const HEIGHT = 48

/** The size of back and forward in the long one. */
export const MINI_SKIP = 19

interface Props {
  /** What VoiceOver reads. */
  label: string
  onPress: () => void
  width?: number
  disabled?: boolean
}

export interface SymbolProps extends Props {
  symbol: SFSymbol
  fallback: LucideIcon
  size?: number
  /** The seconds inside a skip's arrow, where SF Symbols don't exist. */
  badge?: number
  /** A spinner in its place. */
  busy?: boolean
}

/** A symbol to press. */
export function MiniButton({
  symbol,
  fallback,
  size = 22,
  badge,
  busy = false,
  ...props
}: SymbolProps) {
  const tone = useTone()
  return (
    <Press {...props}>
      {busy ? (
        <ActivityIndicator accessibilityLabel="Loading" color={tone.ink} />
      ) : (
        <SFIcon
          name={symbol}
          size={size}
          weight="semibold"
          // Left out, iOS would draw it in its own label colour, which is the wrong one under a
          // fixed dark or light Appearance.
          color={tone.ink}
          fallback={fallback}
          filled={symbol.endsWith(".fill")}
          moves={symbol === "play.fill" || symbol === "pause.fill"}
          {...(badge === undefined ? {} : { badge })}
        />
      )}
    </Press>
  )
}

/** A word to press: the speed. */
export function MiniWord({ text, ...props }: Props & { text: string }) {
  const tone = useTone()
  return (
    <Press {...props}>
      <Text
        variant="pill"
        style={{ color: tone.ink, fontVariant: ["tabular-nums"] }}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
      >
        {text}
      </Text>
    </Press>
  )
}

/** The moon, or the minutes that are left while the timer runs, as in the player. */
export function MiniSleep({
  text,
  ...props
}: Props & { text?: string | undefined }) {
  return text === undefined ? (
    <MiniButton symbol="moon.zzz.fill" fallback={Moon} size={17} {...props} />
  ) : (
    <MiniWord text={text} {...props} />
  )
}

function Press({
  label,
  onPress,
  width = BUTTON.touch,
  disabled = false,
  children,
}: Props & { children: React.ReactNode }) {
  return (
    <PressableScale
      size="button"
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      <View
        className="items-center justify-center"
        style={{ width, height: HEIGHT, opacity: disabled ? 0.4 : 1 }}
      >
        {children}
      </View>
    </PressableScale>
  )
}
