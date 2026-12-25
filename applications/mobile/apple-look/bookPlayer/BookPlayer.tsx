// LOFI-FORK: the Books player (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter } from "expo-router"
import { useState } from "react"
import { View } from "react-native"

import { bookGroupHref, bookHref } from "@/apple-look/bookRoutes"
import { CloseButton, MenuDots } from "@/apple-look/player/PlayerBars"
import { PlayerFrame } from "@/apple-look/player/PlayerFrame"
import { TrackShape } from "@/apple-look/player/PlayerShapes"
import { showSection } from "@/apple-look/section"
import { AudiobookCover } from "@/components/AudiobookCover"
import { EbookCover } from "@/components/EbookCover"
import { Menu } from "@/components/ui/menu"
import { type BookWithRelations } from "@/database/books"
import { useBookSounds } from "@/lofi/useBookSounds"
import { useRecapOffer } from "@/lofi/useRecapOffer"
import { shortLength } from "@/modules/podcasts/lengths"
import { pushOnce } from "@/modules/podcasts/routes"
import { PanelAction } from "@/podcasts/PlayerPages"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  getBookDuration,
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
  getIsAudioLoading,
  getIsPlaying,
  getPlaybackRate,
  getTrackCount,
} from "@/store/selectors/bookshelfSelectors"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"

import { BookChapterBar, BookPlayerRow, BookTransport } from "./BookButtons"
import { BookChapterList } from "./BookChapterList"
import { BookTrack } from "./BookTrack"
import { TroubleWays, TroubleWords } from "./BookTrouble"
import { chapterCount } from "./bookChapters"
import { bookPlayerMenu } from "./bookPlayerMenu"
import { playerCover, useBookPlayerColors } from "./playerCover"
import { type BookFormat } from "./playingBook"
import { useBookmarkHere } from "./useBookmarkHere"
import { usePlayingChapter } from "./useChapterMoves"

const names = (people: readonly { name: string }[]) =>
  people.map(({ name }) => name).join(", ")

/** What plays, in the frame both players share. The chapters take the cover's place. */
export function BookPlayer({
  book,
  format,
  opened,
  startsWithChapters,
  onClose,
}: {
  book: BookWithRelations
  format: BookFormat
  /** The book was given to the player. */
  opened: boolean
  startsWithChapters: boolean
  onClose: () => void
}) {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { uuid, title, authors, narrators } = book
  const loading = useAppSelector(getIsAudioLoading)
  const here = useAppSelector(
    (state) =>
      getCurrentlyPlayingBookUuid(state) === uuid &&
      getCurrentlyPlayingFormat(state) === format,
  )
  // Until this book's audio is there, the store has the place of the one before, or none.
  const ready = here && !loading
  const failed = opened && !here && !loading
  const playing = useAppSelector(getIsPlaying)
  const trackCount = useAppSelector(getTrackCount)
  const length = useAppSelector((state) =>
    shortLength(getBookDuration(state) / getPlaybackRate(state)),
  )
  useRecapOffer(book, format, "audio", !loading && trackCount > 0)

  const [chaptersOpen, setChaptersOpen] = useState(startsWithChapters)
  const { chapters, index } = usePlayingChapter()
  const sounds = useBookSounds("audio")
  const bookmark = useBookmarkHere(book, format)

  const colors = useBookPlayerColors(book)
  const { kind, shape } = playerCover(book)
  const Cover = kind === "audio" ? AudiobookCover : EbookCover
  const hasText = format === "readaloud"
  const [author] = authors

  /**
   * The player lies over the tabs, and sometimes over the reader too. What it leads to opens down
   * there, in the tab one came from: a link from up here would put a second set of tabs on top.
   */
  const leaveTo = (href: Parameters<typeof router.dismissTo>[0]) => {
    showSection("books")
    router.dismissTo(href)
  }
  const goToAuthor = (id: string) => leaveTo(bookGroupHref([], "author", id))
  const showChapters = () => setChaptersOpen((open) => !open)
  const over = ready ? chapterCount(index, chapters.length) : null

  return (
    <PlayerFrame
      testID="books-player"
      colors={colors}
      playing={ready && playing}
      shape={shape}
      picture={(width, height) => (
        // The small one at the head of the chapters gets a square to stand in.
        <View style={{ width: Math.min(width, height * shape), height }}>
          <Cover book={book} />
        </View>
      )}
      // The line keeps its place while the book is being opened.
      over={over ?? " "}
      title={title}
      second={
        author
          ? {
              label: names(authors),
              accessibilityLabel: `Go to the author ${author.name}`,
              onPress: () => goToAuthor(author.uuid),
            }
          : null
      }
      track={
        ready ? (
          <BookTrack uuid={uuid} />
        ) : failed ? (
          <TroubleWords words="This book would not open. Its files may be missing or damaged." />
        ) : (
          <TrackShape />
        )
      }
      transport={
        failed ? (
          <TroubleWays
            main={{
              label: "Try Again",
              onPress: () => {
                dispatch(
                  bookshelfSlice.actions.bookOpened({ bookUuid: uuid, format }),
                )
              },
            }}
            other={{
              label: "Go to Book",
              onPress: () => leaveTo(bookHref([], uuid)),
            }}
          />
        ) : (
          <BookTransport uuid={uuid} ready={ready} />
        )
      }
      middle={
        failed ? (
          <View />
        ) : (
          <BookChapterBar
            ready={ready}
            open={chaptersOpen}
            onChapters={showChapters}
          />
        )
      }
      row={
        failed ? null : (
          <BookPlayerRow
            title={title}
            sounds={sounds}
            chapters={chaptersOpen}
            marked={bookmark.marked}
            onRead={
              hasText
                ? () => {
                    // Back to the reader when the player lies over it, or in the player's place.
                    router.dismissTo({
                      pathname: "/read/[uuid]",
                      params: { uuid, format },
                    })
                  }
                : null
            }
            onBookmark={bookmark.toggle}
            onChapters={showChapters}
          />
        )
      }
      panel={
        chaptersOpen && !failed
          ? {
              key: "chapters",
              heading: "Chapters",
              facts: ready ? length : null,
              action: (
                <PanelAction
                  title="Done"
                  accessibilityLabel="Close the chapters and show the cover"
                  onPress={() => setChaptersOpen(false)}
                />
              ),
              children: <BookChapterList ready={ready} />,
            }
          : null
      }
      onPicture={() => setChaptersOpen(false)}
      menu={
        <Menu
          actions={bookPlayerMenu(
            {
              narrators: narrators.map(({ name }) => name),
              authors,
              hasText,
              marked: bookmark.marked,
            },
            {
              bookmark: bookmark.toggle,
              open: (page) => {
                pushOnce(router, {
                  pathname: `/navigation-menu/${page}`,
                  params: { uuid, format, mode: "audio" },
                })
              },
              goToBook: () => leaveTo(bookHref([], uuid)),
              goToAuthor,
            },
          )}
        >
          <MenuDots
            accessibilityLabel={`More: bookmarks, ${hasText ? "highlights, search, recap, " : ""}go to the book or the author`}
          />
        </Menu>
      }
      close={<CloseButton label="Close the player" onPress={onClose} />}
      onClose={onClose}
    />
  )
}
