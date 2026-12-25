// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import { useCSSVariable } from "uniwind"

import { TabHalf } from "@/apple-look/TabHalf"

/**
 * A tab's own stack, so a show's page opened here keeps the tab bar. Every screen gets the
 * native iOS 26 header (transparent, no shadow, a back button without its label), which
 * `ScreenBar` fills in with the title and buttons. The status bar text is set by each tab
 * root's `<StatusBar>`, not here: the native `statusBarStyle` option needs a setting that
 * Expo turns off. (On iOS 27 iOS picks the colour itself, see docs/ARCHITECTURE.md.) Every
 * screen, an episode's page too, is a plain push in this stack.
 *
 * A tab has two first pages, Podcasts' (`index`) and Books' (`books`): apple-look/TabHalf.tsx puts
 * the right one at the bottom of the stack. They change places at once, without a slide.
 */
export function TabStack() {
  const tint = useCSSVariable("--color-foreground") as string
  const background = useCSSVariable("--color-background") as string
  return (
    <Stack
      layout={({ state, navigation, children }) => (
        <TabHalf state={state} navigation={navigation}>
          {children}
        </TabHalf>
      )}
      screenOptions={{
        headerShown: true,
        // A tab not drawn yet (podcasts/useTabDrawn.ts) has no title of its own, and the bar would
        // show the route's name, "index", until it is.
        title: "",
        headerTransparent: true,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: "minimal",
        // The bar's glyphs are label-coloured, drawn in glass; purple is for in-content accents.
        headerTintColor: tint,
        // Nothing white behind a list while it loads or bounces.
        contentStyle: { backgroundColor: background },
      }}
    >
      <Stack.Screen name="index" options={{ animation: "none" }} />
      <Stack.Screen name="books" options={{ animation: "none" }} />
    </Stack>
  )
}
