// LOFI-FORK: the Books player (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter } from "expo-router"
import { useEffect, useRef, useState } from "react"
import { AccessibilityInfo, View } from "react-native"

import { bookGroupHref, bookHref } from "@/apple-look/bookRoutes"
import { CloseButton, MenuDots } from "@/apple-look/player/PlayerBars"
import { PlayerFrame } from "@/apple-look/player/PlayerFrame"
import { TrackShape } from "@/apple-look/player/PlayerShapes"
import { AudiobookCover } from "@/components/AudiobookCover"
import { EbookCover } from "@/components/EbookCover"
import { Menu } from "@/components/ui/menu"
import { type BookWithRelations } from "@/database/books"
import { useBookSounds } from "@/lofi/useBookSounds"
import { useRecapOffer } from "@/lofi/useRecapOffer"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { pushOnce } from "@/modules/podcasts/routes"
import { tap } from "@/podcasts/haptics"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  formatTimeHuman,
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
import { BookTrack, NotOpened } from "./BookTrack"
import { CHAPTER_BAR_HEIGHT } from "./ChapterBar"
import { chapterCount } from "./bookChapters"
import { bookPlayerMenu } from "./bookPlayerMenu"
import { playerCover, useBookPlayerColors } from "./playerCover"
import { type BookFormat } from "./playingBook"
import { useBookmarkHere } from "./useBookmarkHere"
import { usePlayingChapter } from "./useChapterMoves"

/** How long "Bookmark added" offers its Undo. */
const NOTE_MS = 6000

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
  const playing = useAppSelector(getIsPlaying)
  const trackCount = useAppSelector(getTrackCount)
  const length = useAppSelector((state) =>
    formatTimeHuman(getBookDuration(state), getPlaybackRate(state)),
  )
  useRecapOffer(book, format, "audio", !loading && trackCount > 0)

  const [chaptersOpen, setChaptersOpen] = useState(startsWithChapters)
  const { chapters, index } = usePlayingChapter()
  const sounds = useBookSounds("audio")
  const bookmark = useBookmarkHere(book, format)
  const { added, toggle } = useBookmarkNote(bookmark)

  const colors = useBookPlayerColors(book)
  const { kind, shape } = playerCover(book)
  const Cover = kind === "audio" ? AudiobookCover : EbookCover
  const hasText = format === "readaloud"
  const [author] = authors

  /** The player is a page over the tabs, so what it leads to opens in the tab one came from. */
  const leaveTo = (href: Parameters<typeof router.push>[0]) => {
    onClose()
    pushOnce(router, href)
  }
  const goToAuthor = (id: string) => {
    leaveTo(bookGroupHref(lastTabSegments(), "author", id))
  }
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
          <BookTrack uuid={uuid} added={added} />
        ) : opened && !loading ? (
          <NotOpened
            onAgain={() => {
              dispatch(
                bookshelfSlice.actions.bookOpened({ bookUuid: uuid, format }),
              )
            }}
          />
        ) : (
          <TrackShape />
        )
      }
      transport={
        <BookTransport
          uuid={uuid}
          ready={ready}
          onOpen={() => {
            dispatch(
              bookshelfSlice.actions.bookOpened({ bookUuid: uuid, format }),
            )
          }}
        />
      }
      middle={{
        height: CHAPTER_BAR_HEIGHT,
        content: (
          <BookChapterBar
            ready={ready}
            open={chaptersOpen}
            onChapters={showChapters}
          />
        ),
      }}
      row={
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
          onBookmark={toggle}
          onChapters={showChapters}
        />
      }
      panel={
        chaptersOpen
          ? {
              key: "chapters",
              heading: "Chapters",
              facts: ready ? length : null,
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
              bookmark: toggle,
              open: (page) => {
                pushOnce(router, {
                  pathname: `/navigation-menu/${page}`,
                  params: { uuid, format, mode: "audio" },
                })
              },
              goToBook: () => leaveTo(bookHref(lastTabSegments(), uuid)),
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

/** Sets or removes the bookmark here. A new one is told between the times, with an Undo. */
function useBookmarkNote({
  marked,
  add,
  remove,
}: ReturnType<typeof useBookmarkHere>) {
  const [undo, setUndo] = useState<{ run: () => void } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const clear = () => {
    clearTimeout(timer.current)
    setUndo(null)
  }
  const toggle = async () => {
    tap()
    clear()
    if (marked) {
      remove()
      AccessibilityInfo.announceForAccessibility("Bookmark removed")
      return
    }
    const run = await add()
    if (!run) return
    AccessibilityInfo.announceForAccessibility("Bookmark added")
    setUndo({ run })
    timer.current = setTimeout(() => setUndo(null), NOTE_MS)
  }
  return {
    added: undo
      ? () => {
          undo.run()
          clear()
        }
      : null,
    toggle: () => void toggle(),
  }
}
