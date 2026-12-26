import { colorReader, lookOfWindow } from "@/apple-look/themeColors"
import { getPreferences } from "@/database/preferences"
import { themeStore } from "@/modules/podcasts/themeInstance"
import { localApi } from "@/store/localApi"

import { startAppListening } from "./listenerMiddleware"

startAppListening({
  matcher: localApi.endpoints.updateGlobalPreference.matchPending,
  effect: async (_, listenerApi) => {
    const { data: originalPreferences } =
      localApi.endpoints.getGlobalPreferences.select()(
        listenerApi.getOriginalState(),
      )

    const { data: preferences } =
      localApi.endpoints.getGlobalPreferences.select()(listenerApi.getState())

    if (!preferences) return

    // LOFI-FORK: the reading themes colour the reader. The app around it has its own colours
    // (apple-look/AppTheme.tsx), and here only the look of its window is set
    colorReader(preferences, originalPreferences)

    if (originalPreferences?.darkMode !== preferences.darkMode) {
      lookOfWindow(preferences)
    }
  },
})

startAppListening({
  predicate: () => true,
  effect: async (_, listenerApi) => {
    listenerApi.unsubscribe()
    // LOFI-FORK: the window's look hangs on the theme chosen under Appearance too
    const [preferences] = await Promise.all([
      getPreferences(),
      themeStore.load(),
    ])

    if (!preferences) return

    colorReader(preferences)
    lookOfWindow(preferences)

    themeStore.subscribe(() => {
      const { data = preferences } =
        localApi.endpoints.getGlobalPreferences.select()(listenerApi.getState())
      lookOfWindow(data)
    })
  },
})
