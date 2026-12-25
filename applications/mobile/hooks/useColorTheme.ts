import { useCSSVariable, useUniwind } from "uniwind"

import { isDarkTheme } from "@/modules/podcasts/theme"

export function useColorTheme() {
  const foreground = useCSSVariable("--color-foreground") as string
  const background = useCSSVariable("--color-background") as string
  const { theme } = useUniwind()

  return {
    foreground,
    background,
    dark: isDarkTheme(theme),
  }
}
