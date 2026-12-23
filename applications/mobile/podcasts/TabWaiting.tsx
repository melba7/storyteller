// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { ScrollView, View } from "react-native"

import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { SHELF_GAP } from "@/modules/podcasts/homeLook"
import {
  GRID_ROW_GAP,
  gridColumns,
  gridTileSize,
} from "@/modules/podcasts/latestShelf"

import { ScreenBar } from "./ScreenBar"
import { SectionHeader } from "./SectionHeader"
import { SectionMenuButton } from "./SectionMenu"
import { usePageFrame } from "./usePageFrame"
import { useStatusBarStyle } from "./usePodcastsTheme"

/**
 * What a tab shows until its page draws (podcasts/useTabDrawn.ts): its bar, with the large
 * title, and the switch. iOS sets up a bar's large title once, when the tab is first shown, so a
 * tab tapped before its page drew kept a small title for good without this.
 */
export function TabWaiting({
  title,
  menu = false,
  shape = "shelves",
  heading,
  more = false,
}: {
  title: string
  /** The side menu's button at the top left, as on New and Library. */
  menu?: boolean
  /** The shape of what is coming: shelves of covers (Home, New) or rows in a card (Library). */
  shape?: "shelves" | "rows"
  /** The page's first heading when it is always the same (New); otherwise a grey bar. */
  heading?: string
  /**
   * The "…" menu Library's bar has. Without it iOS laid the bar out again as the page came, and
   * the Books bar's buttons showed over the title for a few frames. It does nothing until then.
   */
  more?: boolean
}) {
  const statusBarStyle = useStatusBarStyle()
  return (
    <>
      <ScrollView
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
      >
        <SectionSwitch current="podcasts" />
        {/* Plain blocks, not the shimmering skeleton: they are gone within half a second. They
            stand where the page's own first things will, so nothing jumps when it comes. */}
        <View accessibilityLabel="Loading">
          {shape === "rows" ? <RowsCard /> : <Covers heading={heading} />}
        </View>
      </ScrollView>
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <ScreenBar
        large
        account
        title={title}
        left={
          menu ? (
            <Stack.Toolbar.View>
              <SectionMenuButton current="podcasts" />
            </Stack.Toolbar.View>
          ) : undefined
        }
        right={
          more ? (
            <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
              <Stack.Toolbar.MenuAction disabled onPress={() => {}}>
                Loading
              </Stack.Toolbar.MenuAction>
            </Stack.Toolbar.Menu>
          ) : undefined
        }
      />
    </>
  )
}

/** The words under a grid tile with their gaps: 46 pt and 20 per title line, mostly two. */
const WORDS_UNDER_TILE = 86

/** A heading and two rows of covers, as many and as wide as the grid's. */
function Covers({ heading }: { heading: string | undefined }) {
  const frame = usePageFrame()
  const columns = gridColumns(frame.width)
  const size = gridTileSize(frame.width, columns)
  return (
    <>
      {heading ? (
        <SectionHeader title={heading} />
      ) : (
        <View className="px-safe-or-4 plus:px-safe-or-5 pt-7 pb-3">
          <View className="bg-secondary h-7 w-44 rounded-md" />
        </View>
      )}
      {/* Two rows, so the lower half of the page is not left white while it waits. */}
      <View
        style={{
          gap: GRID_ROW_GAP + WORDS_UNDER_TILE,
          paddingLeft: frame.left,
        }}
      >
        {[0, 1].map((row) => (
          <View key={row} className="flex-row" style={{ gap: SHELF_GAP }}>
            {Array.from({ length: columns }, (_, tile) => (
              <View
                key={tile}
                className="bg-secondary rounded-[10px]"
                style={{ width: size, height: size }}
              />
            ))}
          </View>
        ))}
      </View>
    </>
  )
}

/** Library's card of rooms: it starts right under the switch. */
function RowsCard() {
  return (
    <View className="px-safe-or-4 plus:px-safe-or-5 pt-3">
      <View className="bg-secondary rounded-3xl px-4">
        {/* As many rows as the real card has, Shows to Bookmarks. */}
        {Array.from({ length: 10 }, (_, row) => (
          <View key={row} className="h-14 flex-row items-center gap-3">
            <View className="bg-background size-[26px] rounded-md" />
            <View className="bg-background h-4 w-32 rounded-md" />
          </View>
        ))}
      </View>
    </View>
  )
}
