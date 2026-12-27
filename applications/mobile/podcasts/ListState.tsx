// LOFI-FORK: a list that has no rows to show (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter, useSegments } from "expo-router"
import { useHeaderHeight } from "expo-router/react-navigation"
import { type ReactNode } from "react"
import { ScrollView } from "react-native"
import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated"

import { PageTitle } from "@/apple-look/PageTitle"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { barsUnder, overTheKeyboard } from "@/apple-look/emptyPlace"
import { firstPage } from "@/apple-look/goToSection"
import { MOVE } from "@/apple-look/look"
import { type Section, showSection } from "@/apple-look/section"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import { useKeyboardHeight } from "@/apple-look/useKeyboardHeight"
import { notifyLibraryChanged } from "@/modules/podcasts/changes"
import { latestHref, pushOnce } from "@/modules/podcasts/routes"

import { useOwnTab } from "./ownTab"

/** The button of a list that could not be read: every open list reads again. */
export const TRY_AGAIN = {
  label: "Try Again",
  onPress: () => notifyLibraryChanged(false),
}

/** The button of an empty list that one fills from others: the newest episodes. */
export function useLatestAction() {
  const router = useRouter()
  const segments = useSegments()
  return {
    label: "Latest Episodes",
    onPress: () => pushOnce(router, latestHref(segments)),
  }
}

const LIBRARY_TAB = "(library)"

/**
 * The button of a page whose show, episode or book is not there: down to all of them. In the
 * library's own tab the pages over it close. From another tab it comes to the front, because a tab
 * bar has no way back down.
 */
export function useLibraryAction(section: Section = "podcasts") {
  const router = useRouter()
  const tab = useOwnTab()
  return {
    label: "Go to Library",
    onPress: () => {
      showSection(section)
      const library = firstPage([LIBRARY_TAB], section)
      if (tab === LIBRARY_TAB) router.dismissTo(library)
      else router.navigate(library)
    },
  }
}

/**
 * A list while it is read, when it is empty or when it can't be read: its title in the half of the
 * open phone where it stands, and under it what it says or its shapes. Like the list itself it is
 * the page's first view, so iOS's bar goes on working.
 */
export function ListState({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  const room = useFreeHeight()
  return (
    <ScrollView
      className="bg-background flex-1"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ minHeight: room }}
    >
      <PageTitle>{title}</PageTitle>
      <InTheRoom>{children}</InTheRoom>
    </ScrollView>
  )
}

/**
 * The least height of what a page scrolls (`minHeight` of its content), so that what it says when it
 * is empty stands in the middle of what one sees: the room under the page's own bar, and above the
 * mini player with the tab bar, or beside the strip above the mini player. `flexGrow` would fill the
 * whole window, with the part that lies under the bars.
 */
export function useFreeHeight(): number {
  const room = useWindowFrame()
  const above = useHeaderHeight()
  return Math.max(0, room.height - above - barsUnder(room))
}

/**
 * What a page says in the middle of its free room, clear of the strip and of the keyboard, with
 * which it goes up and down. On a phone that stands half folded that leads over the fold: there it
 * is at its place at once. For a scroll view.
 */
export function InTheRoom({ children }: { children: ReactNode }) {
  const room = useWindowFrame()
  const bent = useHalfFolded()
  const over = overTheKeyboard(room, useKeyboardHeight(), bent)
  const free = useAnimatedStyle(() => ({
    paddingBottom: bent ? over : withTiming(over, { duration: MOVE.panel }),
  }))
  return (
    <Animated.View
      style={[
        { flexGrow: 1, paddingLeft: room.left, paddingRight: room.right },
        free,
      ]}
    >
      {children}
    </Animated.View>
  )
}
