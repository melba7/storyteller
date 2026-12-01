// LOFI-FORK: the podcasts section's theme choice (see FORK.md).
//
// The section's one theme store, kept in AsyncStorage. The app start loads it (warmUp.ts) and
// usePodcastsTheme reads it.
import AsyncStorage from "@react-native-async-storage/async-storage"

import { createThemeStore } from "./themeStore"

export const themeStore = createThemeStore(AsyncStorage)
