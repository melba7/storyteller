import { SafeAreaProvider } from "react-native-safe-area-context"

import { ThemesPage } from "@/apple-look/settings/ThemesPage"

/** The themes over the reader. In Profile the same page lies in the account sheet's own stack. */
export default function CustomThemeListScreen() {
  return (
    <SafeAreaProvider>
      <ThemesPage editor="/custom-theme" />
    </SafeAreaProvider>
  )
}
