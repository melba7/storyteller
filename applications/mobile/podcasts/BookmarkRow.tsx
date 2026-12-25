// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Bookmark as BookmarkIcon } from "lucide-react-native"
import { Alert, Pressable, View } from "react-native"

import { HoldMenu } from "@/apple-look/HoldMenu"
import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import {
  type Bookmark,
  bookmarkHeadline,
  bookmarkLabel,
  bookmarkQuote,
} from "@/modules/podcasts/bookmarks"
import { deleteBookmark, renameBookmark } from "@/modules/podcasts/dbBookmarks"
import { type MenuLayout } from "@/modules/podcasts/episodeMenuModel"
import { CHOSEN, END_OUT, ORDER_ROW } from "@/modules/podcasts/episodeRowSize"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { formatTime } from "@/modules/podcasts/playbackRules"
import { player } from "@/modules/podcasts/playerInstance"
import { timedPress } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { Ellipses } from "./EpisodeMenu"
import { EpisodeMenuSurface } from "./EpisodeMenuSurface"
import { SFIcon } from "./SFIcon"
import { tap } from "./haptics"

function tell(title: string, cause: unknown) {
  Alert.alert(title, readableError(cause))
}

/** Plays the episode from the bookmark's place. */
export function playBookmark(
  bookmark: Bookmark,
  episode: StoredEpisode,
  show: Show | null,
) {
  player
    .playFrom(episode, show, bookmark.positionSeconds)
    .catch((cause: unknown) => tell("The Episode Didn't Start", cause))
}

/**
 * Where the cover starts. A bookmark's words can take five lines: its cover and its "…" then stay
 * beside the first two, where they stand in a row of two lines.
 */
const PICTURE_TOP = (ORDER_ROW.height - ORDER_ROW.picture) / 2

/** The same for a long press on the row and for its "…". */
const MENU: MenuLayout = {
  top: [
    { id: "play", title: "Play from Here", icon: "play" },
    { id: "rename", title: "Rename", icon: "pencil" },
  ],
  groups: [
    [{ id: "delete", title: "Delete", icon: "trash", destructive: true }],
  ],
}

/**
 * One bookmark, a row in an order: its title or the words said there, and a quiet line with its
 * time (and its episode when `context` is given). With `imageUrl` its episode's cover stands at the
 * left, else a small bookmark. Tap to play from there; the menu renames or deletes it.
 */
export function BookmarkRow({
  bookmark,
  context,
  imageUrl,
  chosen = false,
  last = false,
  onPlay,
}: {
  bookmark: Bookmark
  context?: string
  /** The cover of its episode, on a page with the bookmarks of several. */
  imageUrl?: string | null
  /** Its episode stands in the other half of the open phone. */
  chosen?: boolean
  /** The last row has no line under it. */
  last?: boolean
  onPlay: () => void
}) {
  const tone = useTone()
  function rename() {
    Alert.prompt(
      "Rename Bookmark",
      undefined,
      (title?: string) => {
        renameBookmark(bookmark, title ?? "").catch((cause: unknown) =>
          tell("The Bookmark Couldn't Be Renamed", cause),
        )
      },
      "plain-text",
      bookmark.title,
    )
  }
  function select(id: string) {
    if (id === "play") onPlay()
    else if (id === "rename") rename()
    else if (id === "delete") {
      deleteBookmark(bookmark.id).catch((cause: unknown) =>
        tell("The Bookmark Couldn't Be Deleted", cause),
      )
    }
  }
  const quote = bookmarkQuote(bookmark)
  return (
    <HoldMenu layout={MENU} onSelect={select} onOpen={onPlay} row>
      <Pressable
        accessible={false}
        className="flex-row"
        style={[
          { minHeight: ORDER_ROW.height, columnGap: ORDER_ROW.gap },
          chosen
            ? {
                marginHorizontal: -CHOSEN.margin,
                paddingHorizontal: CHOSEN.margin,
                borderRadius: CHOSEN.corner,
                backgroundColor: tone.card,
              }
            : null,
        ]}
        onPress={timedPress(() => {
          tap()
          onPlay()
        })}
      >
        {imageUrl === undefined ? (
          <View className="mt-2">
            <SFIcon
              name="bookmark"
              size={20}
              color={tone.accent}
              fallback={BookmarkIcon}
            />
          </View>
        ) : (
          <View style={{ marginTop: PICTURE_TOP }}>
            <Artwork
              uri={imageUrl}
              size={ORDER_ROW.picture}
              className="rounded-[5px]"
            />
          </View>
        )}
        <View
          className="flex-1 flex-row py-1.5"
          style={
            last || chosen
              ? null
              : { borderBottomWidth: 1, borderBottomColor: tone.line }
          }
        >
          <View
            className="flex-1 justify-center"
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Play from ${bookmarkLabel(bookmark)}`}
            accessibilityState={{ selected: chosen }}
          >
            <Text
              variant="queueTitle"
              style={{ color: tone.ink }}
              numberOfLines={2}
            >
              {bookmarkHeadline(bookmark)}
            </Text>
            {quote === "" ? null : (
              <Text
                variant="caption"
                style={{ color: tone.quiet }}
                numberOfLines={2}
              >
                {quote}
              </Text>
            )}
            <Text
              variant="caption"
              style={{ color: tone.quiet, fontVariant: ["tabular-nums"] }}
              numberOfLines={1}
            >
              {[formatTime(bookmark.positionSeconds), context]
                .filter((part) => part !== undefined && part !== "")
                .join(" \u00b7 ")}
            </Text>
          </View>
          <View style={{ marginRight: -END_OUT }}>
            <EpisodeMenuSurface
              layout={MENU}
              label={`More for ${bookmark.title}`}
              onSelect={select}
            >
              <Ellipses />
            </EpisodeMenuSurface>
          </View>
        </View>
      </Pressable>
    </HoldMenu>
  )
}
