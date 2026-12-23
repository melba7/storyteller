// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import {
  Bookmark as BookmarkIcon,
  Ellipsis,
  NotepadText,
} from "lucide-react-native"
import type { ReactNode } from "react"
import { Alert, ScrollView, View } from "react-native"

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
import { useSheet } from "./playerSheetContext"
import { rowPress } from "./rowPress"
import { useEpisodeBookmarks } from "./useBookmarks"

/** What takes the artwork's place in the player. */
export type PlayerPanel = "art" | "queue" | "chapters" | "notes" | "bookmarks"

/** How far a panel's title and its button grow: beyond it they no longer fit beside each other. */
export const PANEL_TITLE_MAX_SCALE = 1.7

/** A panel's bold title, with an optional button at its right. */
export function PanelTitle({
  title,
  right,
  onDone,
}: {
  title: string
  right?: ReactNode
  /** Adds a "Done" button that brings the artwork back. */
  onDone?: () => void
}) {
  const sheet = useSheet()
  return (
    <View className="flex-row items-center justify-between px-1 pb-2">
      <Text
        className="text-xl font-bold"
        style={{ color: sheet.ink }}
        maxFontSizeMultiplier={PANEL_TITLE_MAX_SCALE}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {right}
      {onDone ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Close ${title} and show the artwork`}
          onPress={onDone}
        >
          <View className="min-h-11 justify-center px-2">
            <Text
              className="font-semibold"
              style={{ color: sheet.tint }}
              maxFontSizeMultiplier={PANEL_TITLE_MAX_SCALE}
            >
              Done
            </Text>
          </View>
        </PressableScale>
      ) : null}
    </View>
  )
}

/** The episode's show notes, in place of the artwork. */
export function NotesPage({
  notes,
  onDone,
}: {
  notes: string
  onDone: () => void
}) {
  const sheet = useSheet()
  return (
    <View className="flex-1">
      <PanelTitle title="Notes" onDone={onDone} />
      <ScrollView
        contentContainerClassName="px-1 pb-6"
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
    </View>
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
  onDone,
}: {
  episode: StoredEpisode
  show: Show | null
  onDone: () => void
}) {
  const sheet = useSheet()
  const bookmarks = useEpisodeBookmarks(episode.id).data ?? []
  return (
    <View className="flex-1">
      <PanelTitle title="Bookmarks" onDone={onDone} />
      <ScrollView
        contentContainerClassName="px-1 pb-6"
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
          <View key={bookmark.id} className="flex-row items-center gap-2 py-1">
            <PressableScale
              size="row"
              className={`flex-1 ${rowPress(sheet.ink)}`}
              accessibilityRole="button"
              accessibilityLabel={`Play from ${bookmarkLabel(bookmark)}`}
              onPress={() => playBookmark(bookmark, episode, show)}
            >
              <View className="min-h-11 flex-row items-center gap-3 px-1">
                <Icon as={BookmarkIcon} size={20} color={sheet.tint} />
                <View className="flex-1">
                  <Text
                    className="font-semibold"
                    style={{ color: sheet.ink }}
                    numberOfLines={3}
                  >
                    {bookmarkHeadline(bookmark)}
                  </Text>
                  {bookmarkQuote(bookmark) === "" ? null : (
                    <Text
                      className="text-sm"
                      style={{ color: sheet.tint }}
                      numberOfLines={3}
                    >
                      {bookmarkQuote(bookmark)}
                    </Text>
                  )}
                  <Text className="text-sm" style={{ color: sheet.muted }}>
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
