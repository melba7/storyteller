// LOFI-FORK: the buttons under the cover on a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { ArrowDown, BookOpen, Headphones, Play } from "lucide-react-native"
import { View, useWindowDimensions } from "react-native"

import { MainPill, RoundButton } from "@/apple-look/Buttons"
import { TapMenu } from "@/apple-look/TapMenu"
import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { useShownProgress } from "@/apple-look/useShownProgress"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"

import { type Does, downloadEntries, entryOf } from "./bookMenu"
import { downloadLook, pillWords, wordsIn } from "./bookPage"
import { type Format, carryOn } from "./carryOn"

const LISTEN = { name: "headphones", fallback: Headphones } as const
const READ = { name: "book", fallback: BookOpen } as const
const PLAY = { name: "play.fill", fallback: Play, filled: true } as const
const FETCH = { name: "arrow.down", fallback: ArrowDown } as const

interface Props {
  book: BookWithRelations
  /** What the library's server has, and what is on the phone. */
  available: readonly Format[]
  act: (does: Does) => void
  /** How wide they are together, where that is not up to the pill's words. */
  width?: number | undefined
}

/**
 * The page's one white pill. It goes on with the book the way it was left, and the circle beside it
 * is the other way. While nothing of the book is on the phone it fetches it.
 */
export function BookButtons({ book, available, act, width }: Props) {
  const ways = carryOn(book)
  const progress = useShownProgress(book)
  const scale = useWindowDimensions().fontScale
  if (!ways) {
    return (
      <FetchPill book={book} available={available} act={act} width={width} />
    )
  }
  const { now, other } = ways
  const [, left] = pillWords(now, progress).split(" · ")
  const inColumn = width !== undefined
  const gap = inColumn ? BUTTON.between : BUTTON.besidePill
  const room = inColumn
    ? { width: other ? width - gap - BUTTON.height : width, scale }
    : undefined
  return (
    <View
      className="max-w-full flex-row items-center justify-center"
      style={{ gap, width }}
    >
      <View className={inColumn ? "flex-1" : "shrink"}>
        <MainPill
          wide={inColumn}
          label={pillWords(now, progress, room)}
          symbol={now.way === "listen" ? PLAY : READ}
          accessibilityLabel={`${now.way === "listen" ? "Listen to" : "Read"} ${book.title}`}
          {...(left ? { accessibilityHint: left } : {})}
          onPress={() => act({ what: "carryOn", way: now })}
        />
      </View>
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

/**
 * Fetches the book, or shows how far it is. One thing to do is done at once. What can be chosen,
 * and what would stop a download, stands in a menu.
 */
function FetchPill({ book, available, act, width }: Props) {
  const tone = useTone()
  const scale = useWindowDimensions().fontScale
  const look = downloadLook(book, available)
  if (!look) return null
  const entries = downloadEntries(book, available)
  const { label, part, failed = false } = look
  const whole = part ? `Downloading · ${label}` : label
  const words =
    width === undefined ? whole : wordsIn({ width, scale }, [whole, label])
  const [only, ...more] = entries
  const does = only?.does
  const pill = (
    <MainPill
      wide={width !== undefined}
      label={words}
      symbol={FETCH}
      busy={part === 0}
      progress={part || null}
      accessibilityLabel="Download book"
      onPress={() => {
        if (does) act(does)
      }}
    />
  )
  const button =
    part === undefined && !more.length ? (
      pill
    ) : (
      <TapMenu
        trigger={pill}
        label={part === undefined ? "Download book" : `Downloads, ${whole}`}
        entries={entries}
        onSelect={(id) => {
          const chosen = entryOf(entries, id)?.does
          if (chosen) act(chosen)
        }}
      />
    )
  if (!failed) return <View style={{ width }}>{button}</View>
  return (
    <View className="items-center gap-2" style={{ width }}>
      <View style={{ width }}>{button}</View>
      <Text
        variant="caption"
        className="text-center"
        style={{ color: tone.quiet }}
      >
        {"The last download didn’t finish."}
      </Text>
    </View>
  )
}
