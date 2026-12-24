// LOFI-FORK: the "Continue" card at the top of the Books home (see FORK.md).
import { useRouter } from "expo-router"
import { BookOpen, Play } from "lucide-react-native"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { AudiobookCover } from "@/components/AudiobookCover"
import { EbookCover } from "@/components/EbookCover"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { cn } from "@/lib/utils"
import { continueListening } from "@/lofi/continueListening"
import { cardPalette } from "@/modules/podcasts/homeLook"
import { pushOnce } from "@/modules/podcasts/routes"
import { Arrive } from "@/podcasts/Arrive"
import { PressableScale } from "@/podcasts/PressableScale"
import { SFIcon } from "@/podcasts/SFIcon"

import { PillButton } from "./PillButton"
import { ThinBar } from "./ThinBar"
import { continueCard } from "./continueCard"
import { CONTINUE_CARD } from "./skeletonSizes"
import { useBookCoverColor } from "./useBookCoverColor"
import { useShownProgress } from "./useShownProgress"

type Picked = NonNullable<ReturnType<typeof continueCard<BookWithRelations>>>

/**
 * The book being read, in its cover's colour: a tap on the top opens its page, the wide button
 * plays it and the round one opens its text. Nothing shows without such a book on the phone.
 */
export function ContinueCard({
  books,
}: {
  /** All the books there are. */
  books: readonly BookWithRelations[]
}) {
  const picked = continueCard(books)
  return picked ? (
    <Arrive>
      <Card key={picked.book.uuid} picked={picked} />
    </Arrive>
  ) : null
}

function Card({ picked }: { picked: Picked }) {
  const { book, kind, listen, read } = picked
  const router = useRouter()
  const cover = coverKind(book)
  const color = useBookCoverColor(book, cover)
  const primary = useCSSVariable("--color-primary") as string
  // Null while the colour is not known: a plain card with the theme's colours.
  const palette = color ? cardPalette(color) : null
  const progress = useShownProgress(book)
  const author = book.authors[0]?.name
  const line = progress?.line ?? author

  const openRead = () =>
    pushOnce(router, {
      pathname: "/read/[uuid]",
      params: { uuid: book.uuid, format: read! },
    })
  // As a tap on the widget does: a book that plays already goes on, without the jump back that a
  // second Play makes.
  const resume = () => continueListening({ book: book.uuid, format: listen! })
  // A white pill takes the card's colour as its words; on a light card, near black.
  const ink = palette?.text === "#ffffff" ? palette.background : "#111111"

  return (
    <View className="px-safe-or-4 plus:px-safe-or-5 w-full">
      <View
        className={cn("w-full", !palette && "bg-secondary")}
        style={[
          {
            borderRadius: CONTINUE_CARD.radius,
            padding: CONTINUE_CARD.padding,
            gap: CONTINUE_CARD.gap,
          },
          palette
            ? {
                backgroundColor: palette.background,
                boxShadow: "0 8px 20px rgba(0, 0, 0, 0.18)",
              }
            : null,
        ]}
      >
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Continue card, ${book.title}${line ? `, ${line}` : ""}`}
          onPress={() =>
            pushOnce(router, {
              pathname: "/book/[uuid]",
              params: { uuid: book.uuid },
            })
          }
        >
          <View className="flex-row" style={{ gap: CONTINUE_CARD.gap }}>
            <Cover book={book} kind={cover} />
            <View className="min-w-0 flex-1">
              <Text
                className={cn(
                  "text-[11px] font-bold tracking-wider",
                  !palette && "text-muted-foreground",
                )}
                // Not the palette's label colour: at this size it is too faint on a mid-tone card.
                style={
                  palette ? { color: palette.text, opacity: 0.8 } : undefined
                }
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {`CONTINUE · ${kind.toUpperCase()}`}
              </Text>
              <Text
                className="mt-1 text-[19px] leading-[23px] font-bold"
                style={palette ? { color: palette.text } : undefined}
                numberOfLines={2}
                maxFontSizeMultiplier={1.6}
              >
                {book.title}
              </Text>
              {line ? (
                <Text
                  className={cn(
                    "mt-0.5 text-[13px]",
                    !palette && "text-muted-foreground",
                  )}
                  style={[
                    { fontVariant: ["tabular-nums"] },
                    palette ? { color: palette.text, opacity: 0.85 } : null,
                  ]}
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.6}
                >
                  {line}
                </Text>
              ) : null}
              {progress ? (
                <View className="mt-3">
                  <ThinBar
                    fraction={progress.fraction}
                    height={4}
                    {...(palette
                      ? { track: palette.capsule, fill: palette.text }
                      : {})}
                  />
                </View>
              ) : null}
            </View>
          </View>
        </PressableScale>
        <View className="flex-row items-center gap-2">
          {listen ? (
            <PillButton
              className="flex-1"
              label="Resume"
              icon={{ name: "play.fill", fallback: Play, filled: true }}
              tone={palette ? "onColor" : "filled"}
              ink={ink}
              accessibilityLabel={`Resume ${book.title}`}
              onPress={resume}
            />
          ) : (
            <PillButton
              className="flex-1"
              label="Read"
              icon={{ name: "book", fallback: BookOpen }}
              tone={palette ? "onColor" : "filled"}
              ink={ink}
              accessibilityLabel={`Continue reading ${book.title}`}
              onPress={openRead}
            />
          )}
          {listen && read ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`Open the text of ${book.title}`}
              onPress={openRead}
            >
              <View
                className={cn(
                  "h-11 w-11 items-center justify-center rounded-full",
                  !palette && "bg-background",
                )}
                style={
                  palette ? { backgroundColor: palette.capsule } : undefined
                }
              >
                <SFIcon
                  name="book"
                  fallback={BookOpen}
                  size={20}
                  color={palette ? palette.text : primary}
                />
              </View>
            </PressableScale>
          ) : null}
        </View>
      </View>
    </View>
  )
}

/** The text's cover where the book has a text, else the audiobook's square one. */
function coverKind(book: BookWithRelations): "text" | "audio" {
  return book.ebook || book.readaloud ? "text" : "audio"
}

function Cover({
  book,
  kind,
}: {
  book: BookWithRelations
  kind: "text" | "audio"
}) {
  const { width, height } = CONTINUE_CARD.cover
  const text = kind === "text"
  return (
    <View style={{ width, height }} className="justify-center">
      <View
        className="overflow-hidden rounded-md"
        style={{
          width,
          height: text ? height : width,
          backgroundColor: "rgba(127, 127, 127, 0.25)",
        }}
      >
        {text ? <EbookCover book={book} /> : <AudiobookCover book={book} />}
      </View>
    </View>
  )
}
