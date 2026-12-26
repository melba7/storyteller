// LOFI-FORK: the Apple Podcasts look for the Books side (see FORK.md).
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect"
import { type ReactNode } from "react"
import { View, type ViewStyle } from "react-native"
import { useUniwind, withUniwind } from "uniwind"

import { cn } from "@/lib/utils"
import { isDarkTheme } from "@/modules/podcasts/theme"

// GlassView is not a React Native core view, so it needs Uniwind's wrapper to take classes. The
// mapping is spelled out because Uniwind otherwise takes every prop whose name ends in "Style" for
// a style and wraps it in a list. `glassEffectStyle` then said nothing, and no glass was drawn.
const StyledGlassView = withUniwind(GlassView, {
  style: { fromClassName: "className" },
})

type Props = {
  children: ReactNode
  /** Classes for the capsule itself, for example its height or padding. */
  className?: string | undefined
  /** Classes for the soft shadow wrapper, for example its position. */
  wrapperClassName?: string | undefined
  style?: ViewStyle | undefined
}

/**
 * A rounded capsule with a hint of a shadow. On iOS 26 it is Liquid Glass, light or dark like the
 * theme around it and not like the phone: the reader can be white while iOS is dark. Where glass is
 * not available (older iOS, Android) it is a plain `bg-secondary` view. The caller lays out the
 * children.
 */
export function GlassCapsule({
  children,
  className,
  wrapperClassName,
  style,
}: Props) {
  const glass = isLiquidGlassAvailable()
  const { theme } = useUniwind()

  return (
    <View
      className={cn("rounded-full", wrapperClassName)}
      style={{ boxShadow: "0px 1px 10px rgba(0, 0, 0, 0.1)" }}
    >
      {glass ? (
        <StyledGlassView
          glassEffectStyle="regular"
          colorScheme={isDarkTheme(theme) ? "dark" : "light"}
          className={cn("overflow-hidden rounded-full", className)}
          style={style}
        >
          {children}
        </StyledGlassView>
      ) : (
        <View
          className={cn("bg-secondary overflow-hidden rounded-full", className)}
          style={style}
        >
          {children}
        </View>
      )}
    </View>
  )
}
