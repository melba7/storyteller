// LOFI-FORK: the reading theme around the reader (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { useColorScheme } from "react-native"

import { readerThemeName } from "@/modules/podcasts/theme"
import { useGetGlobalPreferencesQuery } from "@/store/localApi"

import { ThemeScope } from "./ThemeScope"

/**
 * Stands around the reading page and its sheets, which have the colours of the reading theme: the
 * one for light or the one for dark, by the listener's setting for reading (on, off or as iOS is).
 */
export function ReaderTheme({ children }: { children: ReactNode }) {
  const { darkMode } = useGetGlobalPreferencesQuery(undefined, {
    selectFromResult: ({ data }) => ({ darkMode: data?.darkMode ?? "auto" }),
  })
  const system = useColorScheme()
  const name = readerThemeName(
    darkMode,
    system === "dark" || system === "light" ? system : null,
  )
  return <ThemeScope name={name}>{children}</ThemeScope>
}
