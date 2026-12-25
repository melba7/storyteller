// LOFI-FORK: a button in the reader's bars (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { Pressable, type StyleProp, type ViewStyle } from "react-native"

import { useColorTheme } from "@/hooks/useColorTheme"
import { SFIcon } from "@/podcasts/SFIcon"

import { type Symbol } from "@/apple-look/Buttons"

/** A quiet symbol in the ink of the reading theme, dim while it is pressed. */
export function BarButton({
  symbol,
  size = 20,
  label,
  style,
  onPress,
  children,
}: {
  symbol?: Symbol
  size?: number
  /** What VoiceOver reads. */
  label: string
  /** The room a finger has for it. */
  style: StyleProp<ViewStyle>
  onPress?: () => void
  children?: ReactNode
}) {
  const { foreground: ink } = useColorTheme()
  return (
    <Pressable
      className="items-center justify-center active:opacity-50"
      style={style}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...(onPress ? { onPress } : {})}
    >
      {children ??
        (symbol ? <SFIcon {...symbol} size={size} color={ink} /> : null)}
    </Pressable>
  )
}
