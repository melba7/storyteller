// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Flag, NotepadText } from "lucide-react-native"
import { ScrollView, View } from "react-native"

import { PANEL_FOOT } from "@/apple-look/player/PlayerPanel"
import { WORDS_MAX_SCALE } from "@/apple-look/player/playerPlan"
import { Text } from "@/components/ui/text"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"

import { BookmarkRow, playBookmark } from "./BookmarkRow"
import { EmptyState } from "./EmptyState"
import { NOTES_APART, NotesText } from "./NotesText"
import { PressableScale } from "./PressableScale"
import { useSheet } from "./playerSheetContext"
import { useEpisodeBookmarks } from "./useBookmarks"

/** Done, at the right of a panel's name. */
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

/** The episode's show notes, in place of the artwork: its links open, and its times jump there. */
export function NotesPage({
  episode,
  show,
}: {
  episode: StoredEpisode
  show: Show | null
}) {
  const sheet = useSheet()
  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{
        flexGrow: 1,
        gap: NOTES_APART,
        paddingBottom: PANEL_FOOT,
      }}
      showsVerticalScrollIndicator={false}
    >
      {episode.notes.trim() === "" ? (
        <EmptyState
          icon={NotepadText}
          title="No Notes"
          body="This episode came without notes."
          colors={sheet}
        />
      ) : (
        <NotesText
          episode={episode}
          show={show}
          variant="second"
          ink={sheet.ink}
          accent={sheet.tint}
        />
      )}
    </ScrollView>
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
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ flexGrow: 1, paddingBottom: PANEL_FOOT }}
      showsVerticalScrollIndicator={false}
    >
      {bookmarks.length === 0 ? (
        <EmptyState
          icon={Flag}
          title="No Bookmarks Yet"
          body="Tap the three dots, then Add Bookmark, to keep a place."
          colors={sheet}
        />
      ) : null}
      {bookmarks.map((bookmark, index) => (
        <BookmarkRow
          key={bookmark.id}
          bookmark={bookmark}
          last={index === bookmarks.length - 1}
          onPlay={() => playBookmark(bookmark, episode, show)}
        />
      ))}
    </ScrollView>
  )
}
