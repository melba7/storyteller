// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRoute } from "expo-router"
import { Dimensions } from "react-native"
import { useCSSVariable } from "uniwind"

import { TabHalf } from "@/apple-look/TabHalf"
import { standingFold } from "@/apple-look/foldRules"
import { MOVE } from "@/apple-look/look"

import { OwnTab } from "./ownTab"

/**
 * A tab's first pages change places at once, without a slide. The one that waits behind the stack
 * is told to be drawn but not shown, which react-native-screens takes for a mistake in a stack and
 * stops the app, unless it is not told that the page is one of a stack's. iOS knows it anyway.
 */
const FIRST_PAGE = {
  animation: "none",
  unstable_nativeProps: { isNativeStack: false },
} as const

/**
 * How a page comes and goes. On the open phone it has two halves, and a page that slides in from
 * the side would take both away: there it fades, so what stays the same stands still. The window
 * is read when a page comes or goes. Following it would draw all bars anew at every fold.
 */
function pageMove() {
  return standingFold(Dimensions.get("window")) === null
    ? ({} as const)
    : ({ animation: "fade", animationDuration: MOVE.quick } as const)
}

/**
 * A tab's own stack, so a show's page opened here keeps the tab bar. Every screen gets the
 * native iOS 26 header (transparent, no shadow, a back button without its label), which
 * `ScreenBar` fills in with the title and buttons. The status bar text is set by each tab
 * root's `<StatusBar>`, not here: the native `statusBarStyle` option needs a setting that
 * Expo turns off. (On iOS 27 iOS picks the colour itself, see docs/ARCHITECTURE.md.) Every
 * screen, an episode's page too, is a plain push in this stack.
 *
 * A tab has two first pages, Podcasts' (`index`) and Books' (`books`): apple-look/TabHalf.tsx puts
 * the right one at the bottom of the stack. Its pages know from it which tab is theirs (ownTab.ts).
 */
export function TabStack() {
  const tint = useCSSVariable("--color-foreground") as string
  const background = useCSSVariable("--color-background") as string
  const { name } = useRoute()
  return (
    <OwnTab value={name}>
      <Stack
        layout={({ state, navigation, children }) => (
          <TabHalf state={state} navigation={navigation}>
            {children}
          </TabHalf>
        )}
        screenOptions={() => ({
          ...pageMove(),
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
        })}
      >
        <Stack.Screen name="index" options={FIRST_PAGE} />
        <Stack.Screen name="books" options={FIRST_PAGE} />
      </Stack>
    </OwnTab>
  )
}
