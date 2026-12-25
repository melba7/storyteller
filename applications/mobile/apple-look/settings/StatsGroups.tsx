// LOFI-FORK: the groups under the bars of the page Listening Stats (see FORK.md).
import { Alert, View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { bookHref } from "@/apple-look/bookRoutes"
import { AudiobookCover } from "@/components/AudiobookCover"
import { EbookCover } from "@/components/EbookCover"
import { type BookWithRelations } from "@/database/books"
import { booksByTime } from "@/lofi/bookStats"
import { Podcasts } from "@/modules/podcasts/index"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { summedLength } from "@/modules/podcasts/lengths"
import { showHref } from "@/modules/podcasts/routes"
import { savedRows, totalSaved } from "@/modules/podcasts/stats"
import { resetStats } from "@/modules/podcasts/statsNative"
import { Artwork } from "@/podcasts/Artwork"
import { useListBooksQuery } from "@/store/localApi"

import { PICTURE, PICTURE_INSET, PictureRow } from "./PictureRow"
import { ActionRow, FactRow } from "./rows"
import { useLeaveSheet } from "./useLeaveSheet"
import { type Listening } from "./useListening"
import { useShowsHeard } from "./useShowsHeard"

/** Podcasts and books, and with `savedTime` what speed and skipping have saved. */
export function Numbers({
  title,
  podcasts,
  books,
  savedTime,
}: {
  title: string
  podcasts: number
  books: number
  savedTime?: Listening
}) {
  return (
    <>
      <GroupedSection title={title}>
        <FactRow title="Podcasts" value={summedLength(podcasts)} />
        <FactRow title="Books" value={summedLength(books)} />
      </GroupedSection>
      {savedTime ? <Saved listening={savedTime} /> : null}
    </>
  )
}

/** The time saved, the most first. What has saved nothing yet is left out. */
function Saved({ listening: { podcasts, books } }: { listening: Listening }) {
  const altogether = totalSaved(podcasts) + books.savedBySpeed
  if (altogether === 0) return null
  const rows = savedRows(podcasts)
    .map((row) =>
      row.key === "speed"
        ? { ...row, seconds: row.seconds + books.savedBySpeed }
        : row,
    )
    .filter(({ seconds }) => seconds > 0)
    .sort((a, b) => b.seconds - a.seconds)
  return (
    <GroupedSection title="Time Saved">
      <FactRow title="Altogether" value={summedLength(altogether)} />
      {rows.map(({ key, label, seconds }) => (
        <FactRow key={key} title={label} value={summedLength(seconds)} />
      ))}
    </GroupedSection>
  )
}

export function ShowsHeard({ days }: { days: number }) {
  const leave = useLeaveSheet()
  const heard = useShowsHeard(days)
  if (heard.length === 0) return null
  return (
    <GroupedSection title="Shows" separatorInset={PICTURE_INSET}>
      {heard.map(({ show, episodes }) => (
        <PictureRow
          key={show.id}
          title={show.title}
          line={`${episodes} ${episodes === 1 ? "episode" : "episodes"}`}
          picture={<Artwork uri={show.imageUrl} size={PICTURE} />}
          onPress={() => leave(showHref(lastTabSegments(), show.id))}
        />
      ))}
    </GroupedSection>
  )
}

const NO_BOOKS: BookWithRelations[] = []

export function BooksHeard({ times }: { times: Record<string, number> }) {
  const leave = useLeaveSheet()
  const { data: library = NO_BOOKS } = useListBooksQuery()
  const { rows, gone } = booksByTime(times, library)
  if (rows.length === 0 && gone === 0) return null
  return (
    <GroupedSection title="Books" separatorInset={PICTURE_INSET}>
      {rows.map(({ book, seconds }) => (
        <PictureRow
          key={book.uuid}
          title={book.title}
          line={summedLength(seconds)}
          picture={<BookPicture book={book} />}
          onPress={() => leave(bookHref(lastTabSegments(), book.uuid))}
        />
      ))}
      {gone > 0 ? (
        <FactRow title="Books No Longer Here" value={summedLength(gone)} />
      ) : null}
    </GroupedSection>
  )
}

/** A small cover: the page's for a book with text, else the square one of the audio. */
function BookPicture({ book }: { book: BookWithRelations }) {
  const hasText = !!(book.ebook || book.readaloud)
  return (
    <View
      className="bg-secondary overflow-hidden rounded-[5px]"
      style={{ width: PICTURE, height: hasText ? PICTURE * 1.5 : PICTURE }}
    >
      {hasText ? <EbookCover book={book} /> : <AudiobookCover book={book} />}
    </View>
  )
}

/** Two rows, because the two halves are counted apart. */
export function ResetStats({
  listening: { podcasts, books },
  onDone,
}: {
  listening: Listening
  onDone: () => void
}) {
  function ask(title: string, clears: string, reset: () => Promise<void>) {
    Alert.alert(title, `This clears ${clears}. It can't be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Reset",
        style: "destructive",
        onPress: () => {
          reset().then(onDone, () =>
            Alert.alert("Couldn't reset the stats", "Try again in a moment."),
          )
        },
      },
    ])
  }
  return (
    <GroupedSection>
      {podcasts.listened > 0 ? (
        <ActionRow
          title="Reset Podcast Stats"
          destructive
          onPress={() =>
            ask(
              "Reset podcast stats?",
              "the time you listened to podcasts and the time you saved",
              resetStats,
            )
          }
        />
      ) : null}
      {books.listened > 0 ? (
        <ActionRow
          title="Reset Book Stats"
          destructive
          onPress={() =>
            ask(
              "Reset book stats?",
              "the time you listened to books",
              async () => {
                await Podcasts?.resetBookStats()
              },
            )
          }
        />
      ) : null}
    </GroupedSection>
  )
}
