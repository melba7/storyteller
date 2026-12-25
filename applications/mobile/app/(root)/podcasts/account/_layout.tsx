// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Stack } from "expo-router"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

/**
 * The account sheet's own stack: Profile, and the settings' pages pushed inside it. It is presented
 * as a modal by the section's layout; the screens use the same transparent native header as
 * the tabs.
 *
 * The sheet has its own safe-area provider for its pages' sides (usePageFrame). On an open iPhone
 * Duo the sheet stands clear of the strip of buttons at the window's side, and with the window's
 * safe area its pages kept that room free as well.
 */
export default function AccountLayout() {
  const tint = useCSSVariable("--color-foreground") as string
  const background = useCSSVariable("--color-sheet") as string
  return (
    <SafeAreaProvider>
      <Stack
        screenOptions={{
          headerShown: true,
          headerTransparent: true,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          headerTintColor: tint,
          contentStyle: { backgroundColor: background },
        }}
      />
    </SafeAreaProvider>
  )
}
