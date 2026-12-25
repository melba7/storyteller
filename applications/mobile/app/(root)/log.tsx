import { SafeAreaProvider } from "react-native-safe-area-context"

import { LogPage } from "@/apple-look/settings/LogPage"

/** The log as a page of its own. In Profile it lies in the account sheet's own stack. */
export default function LogModal() {
  return (
    <SafeAreaProvider>
      <LogPage />
    </SafeAreaProvider>
  )
}
