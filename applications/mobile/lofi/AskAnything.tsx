// LOFI-FORK: "Ask anything" about a book, without spoilers, in the reader's sheet (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { EyeOff, Sparkles } from "lucide-react-native"
import { useRef, useState } from "react"
import { Pressable, View } from "react-native"
import { ScrollView } from "react-native-gesture-handler"
import { useKeyboardState } from "react-native-keyboard-controller"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { SheetRow } from "@/apple-look/reader/SheetRow"
import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Input } from "@/components/ui/input"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { bookmarkPressed } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  localApi,
  useGetBookPositionsQuery,
  useGetBookPreferencesQuery,
  useGetBookQuery,
  useGetGlobalPreferencesQuery,
} from "@/store/localApi"
import { getReturnToPosition } from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

import { ClaudeKeyField, ClaudeSwitch, useClaude } from "./AskClaudeKey"
import { AskSource } from "./AskSource"
import { type Asked, askAnything } from "./askAnything"
import { type Passage, sourceLabel } from "./askBook"
import {
  type SearchChapter,
  chapterTitles,
  foundLocator,
  placeInBook,
  spokenClips,
  stillAt,
} from "./bookSearch"
import { keepOpened, lastOpened, openedFind } from "./openedFind"

type Format = "readaloud" | "ebook"

/** Questions that the scene before the place can answer in any book. */
const SUGGESTED = [
  "What just happened?",
  "Who is in this scene?",
  "Where are they right now?",
]

/** One question and its answer, null while the iPhone thinks. */
type Exchange = {
  id: number
  question: string
  whole: boolean
  asked: Asked | null
}

export function AskAnything({
  bookUuid,
  format,
  strip,
  onClose,
}: {
  bookUuid: UUID | undefined
  format: Format
  /** How much of the page's right side is a closed iPhone Duo's strip, where the clock stands. */
  strip: number
  onClose: () => void
}) {
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  return book ? (
    <Asking book={book} format={format} strip={strip} onClose={onClose} />
  ) : null
}

function Asking({
  book,
  format,
  strip,
  onClose,
}: {
  book: BookWithRelations
  format: Format
  strip: number
  onClose: () => void
}) {
  const dispatch = useAppDispatch()
  const paddingBottom = useReaderFormSheetScrollPaddingBottom()
  const pushedUp = useKeyboardState((state) => state.isVisible)
  const { data: positions } = useGetBookPositionsQuery({
    bookUuid: book.uuid,
    format,
  })
  // The place when the sheet was opened: the book may play on while the iPhone thinks.
  const [{ pages, toc, locator }] = useState(() => {
    const manifest =
      format === "readaloud"
        ? book.readaloud?.epubManifest
        : book.ebook?.manifest
    return {
      pages: manifest?.readingOrder ?? [],
      toc: manifest?.toc ?? [],
      locator: book.position?.locator,
    }
  })
  const { data: all } = useGetGlobalPreferencesQuery()
  const { data: own } = useGetBookPreferencesQuery({ uuid: book.uuid })
  const scale = own?.typography?.scale ?? all?.typography.scale
  const returnTo = useAppSelector((state) =>
    getReturnToPosition(state, book.uuid),
  )
  // A passage or a find opened from this sheet before: the place is still the one from before it.
  const [tried] = useState(lastOpened)
  const find = openedFind(tried, returnTo)
  const [question, setQuestion] = useState("")
  const [whole, setWhole] = useState(false)
  const claude = useClaude()
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const count = useRef(0)
  const opening = useRef(false)

  function ask(text: string) {
    const typed = text.trim()
    if (typed === "") return
    const id = ++count.current
    setQuestion("")
    const last = exchanges[0]?.asked
    const earlier =
      last && "answer" in last
        ? { question: exchanges[0]!.question, answer: last.answer }
        : null
    setExchanges((shown) => [
      { id, question: typed, whole, asked: null },
      ...shown,
    ])
    // The question is drawn first: cutting a long book into passages takes a moment.
    requestAnimationFrame(() => {
      void askAnything(
        book.uuid,
        format,
        pages,
        { locator, scale, find, returnTo: returnTo?.locator },
        { question: typed, whole, earlier, claude: claude.key },
      ).then((asked) => {
        setExchanges((shown) =>
          shown.map((each) => (each.id === id ? { ...each, asked } : each)),
        )
      })
    })
  }

  async function open(chapters: SearchChapter[], passage: Passage) {
    // The clips below can take a moment, and a second tap would close the book with the sheet.
    if (opening.current) return
    opening.current = true
    const chapter = chapters[passage.chapter]!
    // From one look to the next, the way back still leads to where the listener was before the first.
    const from =
      (stillAt(find, placeInBook(chapters, locator, scale)) &&
        returnTo?.locator) ||
      locator
    const found = { ...passage, marks: [] }
    keepOpened({ found, from })
    const clips =
      format === "readaloud"
        ? await dispatch(
            localApi.endpoints.getBookOverlayClips.initiate(
              { bookUuid: book.uuid },
              { subscribe: false },
            ),
          )
        : null
    dispatch(
      bookmarkPressed({
        bookUuid: book.uuid,
        locator: foundLocator(
          chapter,
          found,
          positions ?? [],
          spokenClips(clips?.data, chapter.href),
        ),
        timestamp: Date.now(),
        currentLocator: from,
      }),
    )
    onClose()
  }

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingBottom }}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
    >
      <View
        className="mx-4 mt-3 gap-3"
        style={pushedUp && strip > 0 ? { marginRight: strip } : undefined}
      >
        <View className="justify-center">
          <View className="pointer-events-none absolute left-3 z-10">
            <Icon as={Sparkles} size={18} className="text-muted-foreground" />
          </View>
          <Input
            className="w-auto pl-10"
            accessibilityLabel="Ask about this book"
            autoFocus={exchanges.length === 0}
            maxFontSizeMultiplier={2}
            value={question}
            onChangeText={setQuestion}
            onSubmitEditing={() => {
              ask(question)
            }}
            placeholder="Ask anything about the book"
            returnKeyType="send"
            submitBehavior="submit"
          />
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: !whole }}
            accessibilityLabel="No spoilers"
            accessibilityHint={
              whole
                ? "Answers may come from the whole book."
                : "Answers come only from the book up to your place."
            }
            className={
              whole
                ? "bg-muted flex-row items-center gap-1.5 self-start rounded-full px-3 py-1.5"
                : "bg-primary flex-row items-center gap-1.5 self-start rounded-full px-3 py-1.5"
            }
            onPress={() => {
              setWhole(!whole)
            }}
          >
            <Icon
              as={EyeOff}
              size={14}
              className={
                whole ? "text-muted-foreground" : "text-primary-foreground"
              }
            />
            <Text
              variant="pill"
              className={
                whole ? "text-muted-foreground" : "text-primary-foreground"
              }
            >
              {whole ? "Spoilers allowed" : "No spoilers"}
            </Text>
          </Pressable>
          <ClaudeSwitch on={claude.on} onPress={claude.toggle} />
        </View>
        {claude.asking ? (
          <ClaudeKeyField onSave={claude.save} onCancel={claude.cancel} />
        ) : null}
      </View>

      {exchanges.length === 0 && (
        <View className="pt-3">
          {SUGGESTED.map((each) => (
            <SheetRow
              key={each}
              title={each}
              onPress={() => {
                ask(each)
              }}
            />
          ))}
        </View>
      )}

      {exchanges.map((each) => (
        <Answer
          key={each.id}
          exchange={each}
          titles={toc}
          onOpen={(chapters, passage) => {
            void open(chapters, passage)
          }}
          onAgain={() => {
            setExchanges((all) => all.filter((one) => one.id !== each.id))
            ask(each.question)
          }}
          onKey={claude.askKey}
        />
      ))}

      <Text variant="caption" className="text-muted-foreground px-5 pt-5">
        {whole
          ? "Spoilers allowed: answers may come from anywhere in the book."
          : claude.on
            ? "Answered by Claude online from the book up to your place, and nothing after it. Each question costs a few cents on your Claude account."
            : "Answered by your iPhone from the book up to your place, and nothing after it. It works offline and can get things wrong."}
      </Text>
      {claude.on ? (
        <View className="flex-row gap-1 px-2">
          <Button variant="ghost" onPress={claude.askKey}>
            <Text variant="caption" className="text-primary">
              Change Key
            </Text>
          </Button>
          <Button variant="ghost" onPress={claude.forget}>
            <Text variant="caption" className="text-primary">
              Remove Key
            </Text>
          </Button>
        </View>
      ) : null}
    </ScrollView>
  )
}

function Answer({
  exchange: { question, whole, asked },
  titles,
  onOpen,
  onAgain,
  onKey,
}: {
  exchange: Exchange
  titles: Parameters<typeof chapterTitles>[1]
  onOpen: (chapters: SearchChapter[], passage: Passage) => void
  onAgain: () => void
  onKey: () => void
}) {
  // The source being read in its place, by its index in the answer's sources.
  const [reading, setReading] = useState<number | null>(null)
  const names =
    asked && "chapters" in asked ? chapterTitles(asked.chapters, titles) : []
  return (
    <View className="gap-2 px-5 pt-5">
      <Text variant="rowTitle" selectable>
        {question}
        {whole ? (
          <Text variant="caption" className="text-muted-foreground">
            {"  "}whole book
          </Text>
        ) : null}
      </Text>
      {asked === null ? (
        <View className="gap-3">
          <SkeletonGroup className="gap-2.5" underWords>
            <Skeleton width="100%" height={17} />
            <Skeleton width="85%" height={17} />
          </SkeletonGroup>
          <Text variant="caption" className="text-muted-foreground">
            Your iPhone is reading the pages that matter.
          </Text>
        </View>
      ) : "why" in asked ? (
        <View className="flex-row flex-wrap items-baseline gap-x-3">
          <Text variant="body" className="text-muted-foreground">
            {asked.why}
          </Text>
          {asked.again ? (
            <Pressable accessibilityRole="button" onPress={onAgain}>
              <Text variant="rowTitle" className="text-primary">
                Try Again
              </Text>
            </Pressable>
          ) : null}
          {asked.key ? (
            <Pressable accessibilityRole="button" onPress={onKey}>
              <Text variant="rowTitle" className="text-primary">
                Change Key
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <>
          <Text variant="body" selectable>
            {asked.answer}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {asked.sources.map((passage, index) => (
              <Pressable
                key={`${passage.chapter} ${passage.at}`}
                accessibilityRole="button"
                accessibilityState={{ expanded: reading === index }}
                accessibilityHint="Shows this part of the book."
                className={
                  reading === index
                    ? "bg-muted border-border max-w-full rounded-full border px-3 py-1.5 active:opacity-50"
                    : "border-border max-w-full rounded-full border px-3 py-1.5 active:opacity-50"
                }
                onPress={() => {
                  setReading(reading === index ? null : index)
                }}
              >
                <Text variant="pill" numberOfLines={1}>
                  {sourceLabel(names[passage.chapter], passage.text)}
                </Text>
              </Pressable>
            ))}
          </View>
          {reading !== null && asked.sources[reading] ? (
            <AskSource
              text={asked.chapters[asked.sources[reading].chapter]?.text ?? ""}
              passage={asked.sources[reading]}
              upTo={asked.upTo}
              onGo={() => {
                onOpen(asked.chapters, asked.sources[reading]!)
              }}
            />
          ) : null}
          {asked.online ? (
            <Text variant="caption" className="text-muted-foreground">
              Answered by Claude
            </Text>
          ) : null}
        </>
      )}
    </View>
  )
}
