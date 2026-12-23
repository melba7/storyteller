// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Bookmark as BookmarkIcon, Ellipsis } from "lucide-react-native"
import { Alert, View } from "react-native"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Menu } from "@/components/ui/menu"
import { Text } from "@/components/ui/text"
import {
  type Bookmark,
  bookmarkHeadline,
  bookmarkLabel,
  bookmarkQuote,
} from "@/modules/podcasts/bookmarks"
import { deleteBookmark, renameBookmark } from "@/modules/podcasts/dbBookmarks"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { formatTime } from "@/modules/podcasts/playbackRules"
import { player } from "@/modules/podcasts/playerInstance"

import { PressableScale } from "./PressableScale"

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
    .catch((cause: unknown) => tell("Couldn't play from the bookmark", cause))
}

/**
 * One bookmark: its title or the words said there, its time (and a line about its episode when
 * `context` is given).
 * Tap to play from there; the menu renames or deletes it.
 */
export function BookmarkRow({
  bookmark,
  context,
  onPlay,
}: {
  bookmark: Bookmark
  context?: string
  onPlay: () => void
}) {
  function rename() {
    Alert.prompt(
      "Rename bookmark",
      undefined,
      (title?: string) => {
        renameBookmark(bookmark, title ?? "").catch((cause: unknown) =>
          tell("Couldn't rename the bookmark", cause),
        )
      },
      "plain-text",
      bookmark.title,
    )
  }
  const quote = bookmarkQuote(bookmark)
  return (
    <View className="border-border flex-row items-center gap-2 border-b py-2">
      <PressableScale
        size="row"
        className="active:bg-secondary flex-1 rounded-xl"
        accessibilityRole="button"
        accessibilityLabel={`Play from ${bookmarkLabel(bookmark)}`}
        onPress={onPlay}
      >
        <View className="min-h-11 flex-row items-center gap-3">
          <Icon as={BookmarkIcon} size={20} className="text-primary" />
          <View className="flex-1">
            <Text className="font-semibold" numberOfLines={3}>
              {bookmarkHeadline(bookmark)}
            </Text>
            {quote === "" ? null : (
              <Text className="text-sm" numberOfLines={3}>
                {quote}
              </Text>
            )}
            <Text className="text-muted-foreground text-sm" numberOfLines={1}>
              {[formatTime(bookmark.positionSeconds), context]
                .filter((part) => part !== undefined && part !== "")
                .join(" · ")}
            </Text>
          </View>
        </View>
      </PressableScale>
      <Menu
        actions={[
          { id: "rename", title: "Rename", onPress: rename },
          {
            id: "delete",
            title: "Delete",
            attributes: { destructive: true },
            onPress: () => {
              deleteBookmark(bookmark.id).catch((cause: unknown) =>
                tell("Couldn't delete the bookmark", cause),
              )
            },
          },
        ]}
      >
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel={`More for ${bookmark.title}`}
        >
          <Icon as={Ellipsis} size={20} className="text-muted-foreground" />
        </Button>
      </Menu>
    </View>
  )
}
