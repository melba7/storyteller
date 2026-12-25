// LOFI-FORK: how the pages of one book look, and the ways to change it (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import deepmerge from "deepmerge"
import { useMemo } from "react"
import { useColorScheme } from "react-native"

import { type ColorTheme, type Preferences } from "@/database/preferencesTypes"
import { usePodcastsTheme } from "@/podcasts/usePodcastsTheme"
import {
  useGetBookPreferencesQuery,
  useGetGlobalPreferencesQuery,
  useUpdateBookPreferenceMutation,
  useUpdateGlobalPreferenceMutation,
} from "@/store/localApi"
import { type UUID } from "@/uuid"

import {
  type DarkMode,
  lookOf,
  withLook,
} from "@/apple-look/settings/appearance"
import { pageTheme } from "@/apple-look/settings/reading"

/** The settings of all books with the book's own on top, or null until they are read. */
export function useReadingPreferences(bookUuid: UUID | undefined) {
  const { data: all } = useGetGlobalPreferencesQuery()
  const { data: own } = useGetBookPreferencesQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  const [updateAll] = useUpdateGlobalPreferenceMutation()
  const [updateOwn] = useUpdateBookPreferenceMutation()
  const { choice, setChoice } = usePodcastsTheme()
  const systemIsDark = useColorScheme() === "dark"
  const preferences = useMemo(
    () => (all && own ? deepmerge(all, own) : all),
    [all, own],
  )
  if (!all || !preferences) return null

  const { typography, layout, darkMode } = preferences
  const theme = pageTheme(preferences, systemIsDark)

  function chooseDarkMode(value: DarkMode) {
    // The app itself goes by this setting until it has a look of its own. It keeps the one it has.
    if (choice.mode === "app")
      setChoice(withLook(choice, lookOf(choice, darkMode)))
    void updateAll({ name: "darkMode", value })
  }

  return {
    preferences,
    /** What the pages of all books have. */
    all,
    theme,
    chooseDarkMode,
    /** A theme for light pages while they are dark makes them light, and the other way round. */
    chooseTheme: ({ name, isDark }: ColorTheme) => {
      void updateAll({ name: isDark ? "darkTheme" : "lightTheme", value: name })
      const isDarkNow = darkMode === "auto" ? systemIsDark : darkMode
      if (isDark !== isDarkNow) chooseDarkMode(isDark)
    },
    changeText: (patch: Partial<typeof typography>) => {
      const value = { ...typography, ...patch }
      if (bookUuid) void updateOwn({ bookUuid, name: "typography", value })
      else void updateAll({ name: "typography", value })
    },
    /** The book's text is that of all books again, also when that changes. */
    resetText: () => {
      if (bookUuid) void updateOwn({ bookUuid, name: "typography", value: {} })
    },
    changeLayout: (patch: Partial<typeof layout>) => {
      const value = { ...layout, ...patch }
      if (bookUuid) void updateOwn({ bookUuid, name: "layout", value })
      else void updateAll({ name: "layout", value })
    },
    changeMark: (
      patch: Partial<
        Pick<Preferences, "readaloudColor" | "readaloudDecoratorStyle">
      >,
    ) => {
      const { readaloudColor, readaloudDecoratorStyle } = patch
      if (readaloudColor !== undefined) {
        const change = {
          name: "readaloudColor",
          value: readaloudColor,
        } as const
        void (bookUuid ? updateOwn({ bookUuid, ...change }) : updateAll(change))
      }
      if (readaloudDecoratorStyle !== undefined) {
        const change = {
          name: "readaloudDecoratorStyle",
          value: readaloudDecoratorStyle,
        } as const
        void (bookUuid ? updateOwn({ bookUuid, ...change }) : updateAll(change))
      }
    },
  }
}
