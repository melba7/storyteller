// LOFI-FORK: the buttons under the cover on a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { ArrowDown, BookOpen, Headphones, Play, X } from "lucide-react-native"
import { View } from "react-native"

import { MainPill, RoundButton } from "@/apple-look/Buttons"
import { TapMenu } from "@/apple-look/TapMenu"
import { BUTTON } from "@/apple-look/look"
import { useShownProgress } from "@/apple-look/useShownProgress"
import { type BookWithRelations } from "@/database/books"

import { type Does, downloadEntries, entryOf } from "./bookMenu"
import { downloadLook, pillWords } from "./bookPage"
import { type Format, carryOn } from "./carryOn"

const LISTEN = { name: "headphones", fallback: Headphones } as const
const READ = { name: "book", fallback: BookOpen } as const
const PLAY = { name: "play.fill", fallback: Play, filled: true } as const
const FETCH = { name: "arrow.down", fallback: ArrowDown } as const
const STOP = { name: "xmark", fallback: X } as const

interface Props {
  book: BookWithRelations
  /** What the library's server has, and what is on the phone. */
  available: readonly Format[]
  act: (does: Does) => void
}

/**
 * The page's one white pill. It goes on with the book the way it was left, and the circle beside it
 * is the other way. While nothing of the book is on the phone it fetches it.
 */
export function BookButtons({ book, available, act }: Props) {
  const ways = carryOn(book)
  const progress = useShownProgress(book)
  if (!ways) return <FetchPill book={book} available={available} act={act} />
  const { now, other } = ways
  const [, left] = pillWords(now, progress).split(" · ")
  return (
    <View
      className="max-w-full flex-row items-center justify-center"
      style={{ gap: BUTTON.besidePill }}
    >
      <MainPill
        label={pillWords(now, progress)}
        symbol={now.way === "listen" ? PLAY : READ}
        accessibilityLabel={`${now.way === "listen" ? "Listen to" : "Read"} ${book.title}`}
        {...(left ? { accessibilityHint: left } : {})}
        onPress={() => act({ what: "carryOn", way: now })}
      />
      {other ? (
        <RoundButton
          symbol={other.way === "listen" ? LISTEN : READ}
          accessibilityLabel={`${other.way === "listen" ? "Listen to" : "Read"} ${book.title}`}
          onPress={() => act({ what: "carryOn", way: other })}
        />
      ) : null}
    </View>
  )
}

function FetchPill({ book, available, act }: Props) {
  const look = downloadLook(book, available)
  if (!look) return null
  const entries = downloadEntries(book, available)
  const [only, ...more] = entries
  const runs = look.part !== undefined
  const label = !runs
    ? "Download"
    : look.part
      ? `Downloading · ${look.label}`
      : look.label
  const pill = (
    <MainPill
      label={label}
      symbol={runs && !more.length ? STOP : FETCH}
      accessibilityLabel={
        runs && !more.length
          ? `Cancel download, ${look.label}`
          : "Download book"
      }
      onPress={() => {
        if (only?.does && !more.length) act(only.does)
      }}
    />
  )
  if (!more.length) return pill
  return (
    <TapMenu
      trigger={pill}
      label={runs ? `Downloads, ${label}` : "Download book"}
      entries={entries}
      onSelect={(id) => {
        const does = entryOf(entries, id)?.does
        if (does) act(does)
      }}
    />
  )
}
