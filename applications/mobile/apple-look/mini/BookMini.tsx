// LOFI-FORK: the book in the tab bar's one mini player (see docs/POLISH-DESIGN.md, FORK.md).
import { router } from "expo-router"
import {
  BookOpen,
  Ellipsis,
  List,
  RotateCcw,
  RotateCw,
} from "lucide-react-native"
import { useEffect } from "react"
import { View } from "react-native"

import { TapMenu } from "@/apple-look/TapMenu"
import { chapterAt } from "@/apple-look/bookPlayer/bookChapters"
import {
  getAudioPlace,
  getPlayingChapters,
} from "@/apple-look/bookPlayer/playingBook"
import {
  bookAsks,
  useBookSkip,
  useShownPlaying,
} from "@/apple-look/bookPlayer/useBookAsks"
import {
  useBookSleepMenu,
  useBookSpeedMenu,
} from "@/apple-look/bookPlayer/useBookMenus"
import { bookHref } from "@/apple-look/bookRoutes"
import { RADIUS } from "@/apple-look/look"
import { showSection } from "@/apple-look/section"
import { AudiobookCover } from "@/components/AudiobookCover"
import { type BookWithRelations } from "@/database/books"
import { type MenuLayout } from "@/modules/podcasts/episodeMenuModel"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { pushOnce } from "@/modules/podcasts/routes"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"
import { AUDIOBOOK_TOC_LOOKAHEAD_SECONDS } from "@/modules/readium"
import { type RootState, useAppSelector } from "@/store/appState"
import { useGetBookQuery } from "@/store/localApi"
import {
  getCurrentTrack,
  getIsAudioLoading,
} from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

import { MINI_SKIP, MiniButton, MiniSide } from "./MiniButton"
import { MiniFrame, type MiniMenu, useMiniForm } from "./MiniFrame"
import { type MiniBook } from "./miniRules"
import {
  forgetBook,
  playRemembered,
  skipRemembered,
  stopAndClose,
} from "./playedLast"

const BACK = 15
const FORWARD = 30

const MENU: MenuLayout = {
  top: [],
  groups: [
    [{ id: "page", title: "Go to Book", icon: "book" }],
    [{ id: "close", title: "Stop and Close", icon: "xmark.circle" }],
  ],
}

/** The name of the chapter that plays: a word, so the mini player does not draw at every tick. */
function getChapterName(state: RootState): string | null {
  const chapters = getPlayingChapters(state)
  const at = chapterAt(
    chapters,
    getAudioPlace(state),
    AUDIOBOOK_TOC_LOOKAHEAD_SECONDS,
  )
  return chapters[at]?.title ?? getCurrentTrack(state)?.title ?? null
}

/**
 * The book that was played last. After the app was started again it is only remembered (`open` is
 * false): the first touch of any button opens it at its place, so none is grey.
 */
export function BookMini({ uuid, format, open }: MiniBook & { open: boolean }) {
  const { data: book, isSuccess } = useGetBookQuery({ uuid: uuid as UUID })
  const isPlaying = useShownPlaying() && open
  const isLoading = useAppSelector(getIsAudioLoading) && open
  const chapter = useAppSelector((state) =>
    open ? getChapterName(state) : null,
  )
  const { form, onLayout } = useMiniForm()
  const goBy = useBookSkip()
  // It was removed from the phone since it played, or a link asked for a book that is not there.
  const isGone = isSuccess && !book
  useEffect(() => {
    if (isGone) forgetBook(uuid)
  }, [isGone, uuid])
  if (!book) return null

  const params = { uuid, format }
  // While the book still opens, a play or a skip waits for its place (see playOnceOpen.ts).
  const isReady = open && !isLoading
  const play = () => {
    if (!isReady) playRemembered({ uuid, format }, open)
    else if (isPlaying) bookAsks.pause()
    else bookAsks.play(true)
  }
  const skip = (seconds: number) => {
    if (isReady) goBy(seconds)
    else skipRemembered({ uuid, format }, seconds, open)
  }
  const menu: MiniMenu = {
    layout: MENU,
    select: (id) => {
      if (id === "close") stopAndClose()
      if (id !== "page") return
      showSection("books")
      router.navigate(bookHref(lastTabSegments(), uuid))
    },
  }
  return (
    <MiniFrame
      testID="books-mini-player"
      form={form}
      onLayout={onLayout}
      label={`Open the player, ${book.title}`}
      picture={(size) => <Cover book={book} size={size} />}
      title={book.title}
      line={
        chapter ?? book.position?.locator?.title ?? book.authors[0]?.name ?? ""
      }
      menu={menu}
      onOpen={() => router.navigate({ pathname: "/listen/[uuid]", params })}
      play={{
        playing: isPlaying,
        busy: isLoading,
        onPress: play,
      }}
      forward={{
        symbol: "goforward.30",
        fallback: RotateCw,
        badge: FORWARD,
        label: `Forward ${FORWARD} seconds`,
        onPress: () => {
          skip(FORWARD)
        },
      }}
      long={
        form === "long"
          ? {
              before: <Before uuid={uuid} skip={skip} />,
              sleep: <Sleep />,
              after: (
                <After book={book} format={format} open={open} menu={menu} />
              ),
            }
          : null
      }
    />
  )
}

function Cover({ book, size }: { book: BookWithRelations; size: number }) {
  return (
    <View
      className="overflow-hidden"
      style={{ width: size, height: size, borderRadius: RADIUS.smallCover }}
    >
      <AudiobookCover book={book} />
    </View>
  )
}

/** Speed and back, at the left of play. */
function Before({
  uuid,
  skip,
}: {
  uuid: string
  skip: (seconds: number) => void
}) {
  const speed = useBookSpeedMenu(uuid as UUID)
  return (
    <>
      <MiniSide look={speed} />
      <MiniButton
        symbol="gobackward.15"
        fallback={RotateCcw}
        badge={BACK}
        label={`Back ${BACK} seconds`}
        size={MINI_SKIP}
        width={48}
        onPress={() => {
          skip(-BACK)
        }}
      />
    </>
  )
}

/** Apart, so that only this draws each second while a timer runs. */
function Sleep() {
  return <MiniSide look={useBookSleepMenu()} />
}

/** "…", the way to the book's pages and its chapters. */
function After({
  book,
  format,
  open,
  menu,
}: {
  book: BookWithRelations
  format: MiniBook["format"]
  open: boolean
  menu: MiniMenu
}) {
  const params = { uuid: book.uuid, format }
  return (
    <>
      <TapMenu
        trigger={
          <MiniButton
            symbol="ellipsis"
            fallback={Ellipsis}
            label={`More for ${book.title}`}
            width={54}
            onPress={() => {}}
          />
        }
        label={`More for ${book.title}`}
        entries={layoutEntries(menu.layout)}
        onSelect={menu.select}
      />
      {format === "readaloud" ? (
        <MiniButton
          symbol="book"
          fallback={BookOpen}
          label={`Read ${book.title}`}
          width={54}
          onPress={() => router.navigate({ pathname: "/read/[uuid]", params })}
        />
      ) : null}
      <MiniButton
        symbol="list.bullet"
        fallback={List}
        label="Chapters"
        width={54}
        onPress={() => {
          if (open)
            pushOnce(router, {
              pathname: "/navigation-menu/toc",
              params: { ...params, mode: "audio" },
            })
          // The player opens the book, and it shows the same chapters.
          else
            router.navigate({
              pathname: "/listen/[uuid]",
              params: { ...params, panel: "chapters" },
            })
        }}
      />
    </>
  )
}
