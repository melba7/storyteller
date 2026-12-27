// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Stack } from "expo-router"
import { useReducedMotion } from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import { playerLeaving, playerStayed } from "@/modules/podcasts/playerGate"
import { playerPresented } from "@/modules/podcasts/playerPresented"
import {
  transcriptArrived,
  transcriptCovers,
} from "@/modules/podcasts/transcriptGate"

/**
 * What the player's sheet tells the player gate (modules/podcasts/playerGate.ts): a swipe down
 * has started, and that swipe was cancelled. A tap on the mini player while the sheet slides
 * away is then remembered, and opens the player once the sheet is gone, instead of stacking
 * another sheet on one that is leaving. (A cancelled swipe sends `gestureCancel`: the sheet's
 * own `transitionEnd` is not sent for it.)
 *
 * iOS tells the pages of a window that is taken from its scene that they will disappear, just as for
 * a swipe down. For a player under the transcript that is not the player closing, so it is not
 * passed on.
 * The end of the sheet's slide up lets a waiting "View Transcript" push the page
 * (modules/podcasts/playerPresented.ts).
 */
const playerListeners = {
  transitionStart: (event: { data: { closing: boolean } }) => {
    if (event.data.closing && !transcriptCovers()) playerLeaving()
    // A page that appears has not left. iOS can say both, one after the other, to a page whose window
    // was taken from its scene and put back (modules/podcasts/ios/WindowGuard.swift).
    if (!event.data.closing) playerStayed()
  },
  transitionEnd: (event: { data: { closing: boolean } }) => {
    if (!event.data.closing) playerPresented()
  },
  gestureCancel: () => playerStayed(),
}

/** Once the transcript's page has faded in, the player under it is out of sight (transcriptGate.ts). */
const transcriptListeners = {
  transitionEnd: (event: { data: { closing: boolean } }) => {
    if (!event.data.closing) transcriptArrived()
  },
}

/**
 * The player and the transcript's page fill the glass of an open iPhone Duo, where a sheet is a card
 * in the middle, and the page below shows while they are pulled down
 * (apple-look/player/PullDown.tsx).
 */
const OVER_ALL = {
  presentation: "transparentModal",
  contentStyle: { backgroundColor: "transparent" },
} as const

/** iOS's own half sheet, as high as what is in it, for the player's speed and sleep timer. */
const PLAYER_SHEET = {
  presentation: "formSheet",
  sheetAllowedDetents: "fitToContents",
  sheetGrabberVisible: false,
  sheetLargestUndimmedDetentIndex: "none",
  contentStyle: { backgroundColor: "transparent" },
} as const

/**
 * The tabs with Books and Podcasts, the account sheet (Settings), the player that slides up over the
 * whole glass and is pulled down again, its two half sheets, and the transcript as a page over the
 * whole display. The colours are those of the app's theme (apple-look/AppTheme.tsx, in
 * app/_layout.tsx), with its background behind the screens while they slide.
 */
export default function PodcastsLayout() {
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
          ...OVER_ALL,
          animation: reduceMotion ? "fade" : "slide_from_bottom",
        }}
        listeners={playerListeners}
      />
      <Stack.Screen name="speed" options={PLAYER_SHEET} />
      <Stack.Screen name="sleep" options={PLAYER_SHEET} />
      <Stack.Screen name="account" options={{ presentation: "modal" }} />
      {/* The transcript covers the whole display, folded or open, upright or turned, and fades in
          over the player, which stays where it is: with "fullScreenModal" iOS fades the player out
          meanwhile, and the page under both shone through for a quarter of a second. One page at a
          time, like the player (transcriptGate.ts guards the rest). */}
      <Stack.Screen
        name="transcript"
        dangerouslySingular
        options={{ ...OVER_ALL, animation: "fade" }}
        listeners={transcriptListeners}
      />
    </Stack>
  )
}
