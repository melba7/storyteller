// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Stack, ThemeProvider, useNavigation, useTheme } from "expo-router"
import {
  type ComponentProps,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react"
import { useReducedMotion } from "react-native-reanimated"
import { ScopedTheme, Uniwind, useCSSVariable } from "uniwind"

import { playerLeaving, playerStayed } from "@/modules/podcasts/playerGate"
import { playerPresented } from "@/modules/podcasts/playerPresented"
import { slideStarted } from "@/modules/podcasts/tabWarm"
import { transcriptCovers } from "@/modules/podcasts/transcriptGate"
import { usePodcastsTheme } from "@/podcasts/usePodcastsTheme"

// The generated uniwind-types.d.ts only lists light and dark until Metro runs with the extra
// themes from metro.config.js, so the name is cast.
type ThemeName = ComponentProps<typeof ScopedTheme>["theme"]

/**
 * The tabs, the account sheet (Profile), the player that slides up over the whole glass and is pulled
 * down again, and the transcript as a page over the whole display. Everything in the section, the sheets and
 * the mini player too, takes its colours from the listener's chosen theme (Profile > Appearance)
 * because the whole section sits inside one ScopedTheme. iOS draws the top bars itself, light or
 * dark by what the navigation theme says, so the section has one of its own: with the app's,
 * a dark theme in a light app got black titles on its dark pages.
 */
export default function PodcastsLayout() {
  const { name, dark } = usePodcastsTheme()
  const app = useTheme()
  const bars = useMemo(() => ({ ...app, dark }), [app, dark])
  useColorsFollow(name)
  useSlideTold()
  return (
    <ThemeProvider value={bars}>
      <ScopedTheme theme={name as ThemeName}>
        <ThemedStack />
      </ScopedTheme>
    </ThemeProvider>
  )
}

/**
 * Tells the tabs when the section starts to slide in over Books, so the tab one sees draws its
 * page after the slide has begun (modules/podcasts/tabWarm.ts).
 */
function useSlideTold() {
  const navigation = useNavigation()
  useEffect(
    () =>
      navigation.addListener(
        "transitionStart" as never,
        (event: { data?: { closing?: boolean } }) => {
          if (!event.data?.closing) slideStarted()
        },
      ),
    [navigation],
  )
}

/**
 * Colours that are read as a value (useCSSVariable: the tab bar's icons, the top bars' titles and
 * buttons) kept those of the theme before, until the app was started again: Uniwind reads them
 * anew when a variable changes, but not when a ScopedTheme does. So a change of the theme, by the
 * listener or by the phone at sunset, is told as a change of its variables, of which there is none.
 */
function useColorsFollow(theme: string) {
  const shown = useRef(theme)
  useLayoutEffect(() => {
    if (shown.current === theme) return
    shown.current = theme
    Uniwind.updateCSSVariables(theme as ThemeName, {})
  }, [theme])
}

/**
 * What the player's sheet tells the player gate (modules/podcasts/playerGate.ts): a swipe down
 * has started, and that swipe was cancelled. A tap on the mini player while the sheet slides
 * away is then remembered, and opens the player once the sheet is gone, instead of stacking
 * another sheet on one that is leaving. (A cancelled swipe sends `gestureCancel`: the sheet's
 * own `transitionEnd` is not sent for it.)
 *
 * The transcript page is a full-screen modal, and iOS tells the player under it that it will
 * disappear, just as for a swipe down: that is not the player closing, so it is not passed on.
 * The end of the sheet's slide up lets a waiting "View Transcript" push the page
 * (modules/podcasts/playerPresented.ts).
 */
const playerListeners = {
  transitionStart: (event: { data: { closing: boolean } }) => {
    if (event.data.closing && !transcriptCovers()) playerLeaving()
  },
  transitionEnd: (event: { data: { closing: boolean } }) => {
    if (!event.data.closing) playerPresented()
  },
  gestureCancel: () => playerStayed(),
}

const PLAYER_SHEET = {
  presentation: "formSheet",
  sheetAllowedDetents: "fitToContents",
  sheetGrabberVisible: false,
  sheetLargestUndimmedDetentIndex: "none",
  contentStyle: { backgroundColor: "transparent" },
} as const

/** The stack, with the theme's background behind the screens while they slide. */
function ThemedStack() {
  const background = useCSSVariable("--color-background") as string
  const reduceMotion = useReducedMotion()
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      {/* One player at a time: a second push finds the route that is already there. */}
      <Stack.Screen
        name="player"
        dangerouslySingular
        options={{
          // It fills the glass of an open iPhone Duo, where a sheet is a card in the middle, and
          // the page below shows while it is pulled down (apple-look/player/PullDown.tsx).
          presentation: "transparentModal",
          animation: reduceMotion ? "fade" : "slide_from_bottom",
          contentStyle: { backgroundColor: "transparent" },
        }}
        listeners={playerListeners}
      />
      <Stack.Screen name="account" options={{ presentation: "modal" }} />
      {/* The transcript covers the whole display, folded or open, upright or turned, and fades in
          over the player. One page at a time, like the player (transcriptGate.ts guards the rest). */}
      <Stack.Screen
        name="transcript"
        dangerouslySingular
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />
      {/* The player's two sheets, as high as what is in them. */}
      <Stack.Screen name="speed" options={PLAYER_SHEET} />
      <Stack.Screen name="sleep" options={PLAYER_SHEET} />
    </Stack>
  )
}
