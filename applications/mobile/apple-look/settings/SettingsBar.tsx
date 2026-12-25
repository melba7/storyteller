// LOFI-FORK: the bar of a settings page (see docs/POLISH-DESIGN.md, FORK.md).
import { Stack, useNavigation, useRoute, useRouter } from "expo-router"
import { use } from "react"

import { ScreenBar, type ScreenBarProps } from "@/podcasts/ScreenBar"
import { useBarWord } from "@/podcasts/useBarWord"

import { InOwnSheet } from "./OwnSheet"

/**
 * The first page of a sheet has no way back, so it gets "Done": Profile, and a page that is opened
 * by itself, such as Book Server from the Books half. It stands at the left when the page has
 * buttons of its own at the right.
 */
export function SettingsBar({ left, right, ...bar }: ScreenBarProps) {
  const router = useRouter()
  const navigation = useNavigation()
  const route = useRoute()
  const word = useBarWord()
  const alone = use(InOwnSheet)
  // By its key, not by the state's index: a page that has just come still sees the state before it.
  const first = alone || navigation.getState()?.routes[0]?.key === route.key
  if (!first || left)
    return <ScreenBar {...bar} inSheet left={left} right={right} />
  const done = (
    <Stack.Toolbar.Button
      {...word("Done", "checkmark")}
      accessibilityLabel="Done"
      // The whole sheet goes, also when it is the account sheet's own stack that is asked.
      onPress={() => (alone ? router.back() : navigation.getParent()?.goBack())}
    />
  )
  return (
    <ScreenBar
      {...bar}
      inSheet
      left={right ? done : undefined}
      right={right ?? done}
    />
  )
}
