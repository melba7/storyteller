// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import {
  Bookmark as BookmarkIcon,
  Ellipsis,
  NotepadText,
} from "lucide-react-native"
import { Alert, ScrollView, View } from "react-native"

import { PANEL_FOOT } from "@/apple-look/player/PlayerPanel"
import { WORDS_MAX_SCALE } from "@/apple-look/player/playerPlan"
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

import { playBookmark } from "./BookmarkRow"
import { EmptyState } from "./EmptyState"
import { LinkedNotes } from "./LinkedNotes"
import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"
import { useSheet } from "./playerSheetContext"
import { rowPress } from "./rowPress"
import { useEpisodeBookmarks } from "./useBookmarks"

/** What takes the artwork's place in the player. */
export type PlayerPanel = "art" | "queue" | "chapters" | "notes" | "bookmarks"

/** Clear or Done, at the right of a panel's name. */
export function PanelAction({
  title,
  accessibilityLabel,
  onPress,
}: {
  title: string
  accessibilityLabel: string
  onPress: () => void
}) {
  const sheet = useSheet()
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
    >
      <View className="min-h-11 justify-center pl-3">
        <Text
          variant="second"
          className="font-semibold"
          style={{ color: sheet.tint }}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
        >
          {title}
        </Text>
      </View>
    </PressableScale>
  )
}

/** The episode's show notes, in place of the artwork. */
export function NotesPage({ notes }: { notes: string }) {
  const sheet = useSheet()
  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingBottom: PANEL_FOOT }}
      showsVerticalScrollIndicator={false}
    >
      {notes === "" ? (
        <EmptyState
          icon={NotepadText}
          title="No notes"
          body="No notes for this episode."
          colors={sheet}
        />
      ) : (
        <LinkedNotes notes={notes} color={sheet.ink} linkColor={sheet.tint} />
      )}
    </ScrollView>
  )
}

function tell(title: string, cause: unknown) {
  Alert.alert(title, readableError(cause))
}

function rename(bookmark: Bookmark) {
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

/** The episode's bookmarks, in place of the artwork: tap to play from one, "..." to rename or delete. */
export function BookmarksPage({
  episode,
  show,
}: {
  episode: StoredEpisode
  show: Show | null
}) {
  const sheet = useSheet()
  const bookmarks = useEpisodeBookmarks(episode.id).data ?? []
  return (
    <View className="flex-1">
      <ScrollView
        contentContainerStyle={{ paddingBottom: PANEL_FOOT }}
        showsVerticalScrollIndicator={false}
      >
        {bookmarks.length === 0 ? (
          <EmptyState
            icon={BookmarkIcon}
            title="No bookmarks yet"
            body="Tap the three dots, then Bookmarks, to keep a place."
            colors={sheet}
          />
        ) : null}
        {bookmarks.map((bookmark) => (
          <View key={bookmark.id} className="flex-row items-center gap-2">
            <PressableScale
              size="row"
              className={`flex-1 ${rowPress(sheet.ink)}`}
              accessibilityRole="button"
              accessibilityLabel={`Play from ${bookmarkLabel(bookmark)}`}
              onPress={() => playBookmark(bookmark, episode, show)}
            >
              <View className="min-h-14 flex-row items-center gap-3">
                <SFIcon
                  name="bookmark.fill"
                  size={17}
                  color={sheet.tint}
                  fallback={BookmarkIcon}
                />
                <View className="flex-1">
                  <Text
                    variant="queueTitle"
                    style={{ color: sheet.ink }}
                    numberOfLines={3}
                  >
                    {bookmarkHeadline(bookmark)}
                  </Text>
                  {bookmarkQuote(bookmark) === "" ? null : (
                    <Text
                      variant="caption"
                      style={{ color: sheet.tint }}
                      numberOfLines={3}
                    >
                      {bookmarkQuote(bookmark)}
                    </Text>
                  )}
                  <Text variant="caption" style={{ color: sheet.muted }}>
                    {formatTime(bookmark.positionSeconds)}
                  </Text>
                </View>
              </View>
            </PressableScale>
            <Menu
              actions={[
                {
                  id: "rename",
                  title: "Rename",
                  onPress: () => rename(bookmark),
                },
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
              <View
                className="size-11 items-center justify-center"
                accessibilityRole="button"
                accessibilityLabel={`More for ${bookmark.title}`}
              >
                <Icon as={Ellipsis} size={20} color={sheet.tint} />
              </View>
            </Menu>
          </View>
        ))}
      </ScrollView>
    </View>
  )
}
