import { SafeAreaProvider } from "react-native-safe-area-context"

import { FontsPage } from "@/apple-look/settings/FontsPage"

/** The fonts over the reader. In Profile the same page lies in the account sheet's own stack. */
export default function CustomFontListScreen() {
  return (
    <SafeAreaProvider>
      <FontsPage />
    </SafeAreaProvider>
  )
}
