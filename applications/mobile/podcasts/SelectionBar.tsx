// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useHeaderHeight } from "expo-router/react-navigation"
import { useMemo, useState } from "react"
import { View } from "react-native"

import { Button } from "@/components/ui/button"
import { Menu } from "@/components/ui/menu"
import { Text } from "@/components/ui/text"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import {
  type BulkAction,
  pickedEpisodes,
  selectionLabel,
} from "@/modules/podcasts/selection"

import { runBulk } from "./bulk"
import { useNotFailedIds } from "./useDownloads"
import { type Selection } from "./useSelection"

const ACTIONS: { id: BulkAction; title: string }[] = [
  { id: "download", title: "Download" },
  { id: "played", title: "Mark as Played" },
  { id: "unplayed", title: "Mark as Unplayed" },
  { id: "archive", title: "Archive" },
  { id: "unarchive", title: "Unarchive" },
  { id: "star", title: "Save" },
  { id: "unstar", title: "Unsave" },
  { id: "queueNext", title: "Play Next" },
  { id: "queueLast", title: "Play Last" },
]

/** How tall the bar is, so the list can leave room for it at the top. */
const BAR_HEIGHT = 48

/** How far the bar's words grow with the system text size: beyond it they no longer fit in it. */
const WORDS_MAX_SCALE = 1.3

/**
 * Room at the top of a list for the selection bar, which is drawn over the list (the list
 * has to be the screen's first child so the native bar can track it). Put it first in the
 * list's header while `selection.on`.
 */
export function SelectionSpacer() {
  return <View style={{ height: BAR_HEIGHT }} />
}

/**
 * The bar over a list while episodes are being picked: how many, Select all, the actions
 * menu and Done. `episodes` is every episode in the list. It is drawn after the list,
 * pinned just below the transparent header; the list leaves room with `SelectionSpacer`.
 *
 * On a closed iPhone Duo iOS slides the header away and takes a tap in its place for "scroll to
 * the top", also one on this bar. So the list sets `scrollsToTop={!selection.on}`.
 */
export function SelectionBar({
  selection,
  episodes,
  shows,
}: {
  selection: Selection
  episodes: readonly StoredEpisode[]
  shows: ReadonlyMap<string, Show>
}) {
  const headerHeight = useHeaderHeight()
  const onPhone = useNotFailedIds()
  const picked = useMemo(
    () => pickedEpisodes(episodes, selection.selected),
    [episodes, selection.selected],
  )
  // While an action runs the menu is off, so a second tap cannot start the same action again.
  const [busy, setBusy] = useState(false)

  async function run(action: BulkAction) {
    if (busy) return
    setBusy(true)
    try {
      await runBulk(action, picked, shows, onPhone)
      selection.done()
    } finally {
      setBusy(false)
    }
  }
  return (
    <View
      className="bg-background px-safe-or-4 plus:px-safe-or-5 border-border absolute inset-x-0 flex-row items-center gap-1 border-b"
      style={{ top: headerHeight, height: BAR_HEIGHT }}
    >
      <Text
        className="flex-1 font-semibold"
        maxFontSizeMultiplier={WORDS_MAX_SCALE}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {/* Only the rows still shown count: a filter or Clear can hide picked ones. */}
        {selectionLabel(picked.length)}
      </Text>
      <Button
        variant="ghost"
        className="px-2.5"
        accessibilityLabel="Select all episodes"
        onPress={() => selection.selectAll(episodes.map((e) => e.id))}
      >
        <Text className="text-primary" maxFontSizeMultiplier={WORDS_MAX_SCALE}>
          All
        </Text>
      </Button>
      <Menu
        actions={ACTIONS.map((action) => ({
          id: action.id,
          title: action.title,
          onPress: () => void run(action.id),
        }))}
      >
        <Button
          variant="ghost"
          className="px-2.5"
          disabled={picked.length === 0 || busy}
          accessibilityLabel="Actions for the selected episodes"
        >
          <Text
            className="text-primary"
            maxFontSizeMultiplier={WORDS_MAX_SCALE}
          >
            Actions
          </Text>
        </Button>
      </Menu>
      <Button
        variant="ghost"
        className="px-2.5"
        accessibilityLabel="Finish selecting"
        onPress={selection.done}
      >
        <Text className="text-primary" maxFontSizeMultiplier={WORDS_MAX_SCALE}>
          Done
        </Text>
      </Button>
    </View>
  )
}
