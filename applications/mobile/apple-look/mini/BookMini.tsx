// LOFI-FORK: the book in the tab bar's one mini player (see docs/POLISH-DESIGN.md, FORK.md).
import { router } from "expo-router"
import {
  BookOpen,
  Ellipsis,
  List,
  Moon,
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
import { bookHref } from "@/apple-look/bookRoutes"
import { RADIUS } from "@/apple-look/look"
import { showSection } from "@/apple-look/section"
import { AudiobookCover } from "@/components/AudiobookCover"
import { type BookWithRelations } from "@/database/books"
import { openSleep, useBookSleep } from "@/lofi/useBookSleep"
import { openBookSpeed, useBookSpeed } from "@/lofi/useBookSpeed"
import { type MenuLayout } from "@/modules/podcasts/episodeMenuModel"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { speedWords } from "@/modules/podcasts/playerLook"
import { pushOnce } from "@/modules/podcasts/routes"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"
import { AUDIOBOOK_TOC_LOOKAHEAD_SECONDS, Storyteller } from "@/modules/readium"
import { type RootState, useAppSelector } from "@/store/appState"
import { useGetBookQuery } from "@/store/localApi"
import {
  getCurrentTrack,
  getIsAudioLoading,
  getIsPlaying,
} from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

import { MiniButton, MiniWord } from "./MiniButton"
import { MiniFrame, type MiniMenu, useMiniForm } from "./MiniFrame"
import { type MiniBook } from "./miniRules"
import { forgetBook, playRemembered, stopAndClose } from "./playedLast"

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

function play(book: MiniBook, open: boolean, playing: boolean) {
  if (!open) playRemembered(book)
  else if (playing) void Storyteller.pause()
  else void Storyteller.play(true)
}

/**
 * The book that was played last. After the app was started again it is only remembered (`open` is
 * false): the first play opens it at its place.
 */
export function BookMini({ uuid, format, open }: MiniBook & { open: boolean }) {
  const { data: book, isSuccess } = useGetBookQuery({ uuid: uuid as UUID })
  const isPlaying = useAppSelector(getIsPlaying) && open
  const isLoading = useAppSelector(getIsAudioLoading) && open
  const chapter = useAppSelector((state) =>
    open ? getChapterName(state) : null,
  )
  const { form, onLayout } = useMiniForm()
  // It was removed from the phone since it played.
  const isGone = isSuccess && !book && !open
  useEffect(() => {
    if (isGone) forgetBook(uuid)
  }, [isGone, uuid])
  if (!book) return null

  const params = { uuid, format }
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
      line={chapter ?? book.position?.locator?.title ?? firstAuthor(book)}
      menu={menu}
      onOpen={() => router.navigate({ pathname: "/listen/[uuid]", params })}
      play={{
        playing: isPlaying,
        busy: isLoading,
        onPress: () => play({ uuid, format }, open, isPlaying),
      }}
      forward={{
        symbol: "goforward.30",
        fallback: RotateCw,
        badge: FORWARD,
        label: `Forward ${FORWARD} seconds`,
        disabled: !open,
        onPress: () => void Storyteller.seekBy(FORWARD),
      }}
      long={
        form === "long"
          ? {
              before: <Before uuid={uuid} open={open} />,
              sleep: <Sleep open={open} />,
              after: (
                <After book={book} format={format} open={open} menu={menu} />
              ),
            }
          : null
      }
    />
  )
}

const firstAuthor = (book: BookWithRelations) =>
  book.creators.find(({ role }) => role === "aut")?.name ?? ""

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
function Before({ uuid, open }: { uuid: string; open: boolean }) {
  const { speeds } = useBookSpeed(uuid as UUID)
  const speed = speedWords(speeds.listening)
  return (
    <>
      <MiniWord
        text={speed.text}
        label={speed.accessibilityLabel}
        width={48}
        quiet
        onPress={() => openBookSpeed(uuid as UUID)}
      />
      <MiniButton
        symbol="gobackward.15"
        fallback={RotateCcw}
        badge={BACK}
        label={`Back ${BACK} seconds`}
        width={48}
        disabled={!open}
        onPress={() => void Storyteller.seekBy(-BACK)}
      />
    </>
  )
}

function Sleep({ open }: { open: boolean }) {
  const { on } = useBookSleep()
  return (
    <MiniButton
      symbol={on ? "moon.zzz.fill" : "moon.zzz"}
      fallback={Moon}
      label={on ? "Sleep timer, on" : "Sleep timer"}
      width={48}
      size={20}
      quiet={!on}
      disabled={!open}
      onPress={openSleep}
    />
  )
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
        disabled={!open}
        onPress={() =>
          pushOnce(router, {
            pathname: "/navigation-menu/toc",
            params: { ...params, mode: "audio" },
          })
        }
      />
    </>
  )
}
