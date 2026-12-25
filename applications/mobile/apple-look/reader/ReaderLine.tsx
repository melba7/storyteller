// LOFI-FORK: the line under the reader's page (see docs/POLISH-DESIGN.md, FORK.md).
import { FastForward, Rewind } from "lucide-react-native"
import {
  Pressable,
  View,
  type ViewStyle,
  useWindowDimensions,
} from "react-native"

import { GlassCapsule } from "@/apple-look/GlassCapsule"
import { BUTTON, RADIUS } from "@/apple-look/look"
import { AudiobookCover } from "@/components/AudiobookCover"
import { EbookCover } from "@/components/EbookCover"
import { PlayPause } from "@/components/PlayPause"
import { ProgressBar } from "@/components/ProgressBar"
import { HideableView } from "@/components/ui/HideableView"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { nextFragmentPressed, previousFragmentPressed } from "@/store/actions"
import { useAppDispatch } from "@/store/appState"

import { BarButton } from "./BarButton"
import { type OpenBook, openContents, openPlayer } from "./readerLinks"
import { type ReaderPlace, lineHasSentences } from "./readerPlace"

const BOX: ViewStyle = { width: BUTTON.touch, height: BUTTON.height }
/** A book's cover is higher than wide, an audiobook's is square. */
const COVER = { width: 22, height: 33 }
const SQUARE = { width: 32, height: 32 }

interface Props {
  book: BookWithRelations
  format: OpenBook["format"]
  place: ReaderPlace
  hidden: boolean
  /** The chapter, the track or the book. */
  title: string
  /** "Page 3 of 12 · 45%" or "12m left · 45%", and the same as VoiceOver says it. */
  told: string
  spoken: string
  /** Whether the line tells listening time and has the audiobook's cover. */
  audio: boolean
  progress: { stop: number; now: number }
  onProgress?: ((next: number) => void) | undefined
}

/**
 * One calm line: the cover, the chapter and the place in the book, and the play button. A tap on it
 * opens the player, as on a mini player; a book without a voice opens its contents. The thin track
 * goes through the chapter's pages. Both come and go with the buttons.
 */
export function ReaderLine({
  book,
  format,
  place,
  hidden,
  title,
  told,
  spoken,
  audio,
  progress,
  onProgress,
}: Props) {
  const dispatch = useAppDispatch()
  const { line, track } = place
  const voice = format === "readaloud"
  const fits = lineHasSentences(useWindowDimensions(), line)
  const sentences = voice && fits
  const open: OpenBook = { uuid: book.uuid, format }
  return (
    <>
      <HideableView hidden={hidden} className="absolute" style={track}>
        <ProgressBar
          slim
          className="h-full"
          trackClassName="h-1"
          fillClassName="bg-foreground/45"
          accessibilityLabel="Place in the chapter"
          stop={progress.stop}
          progress={progress.now}
          onProgressChange={onProgress}
        />
      </HideableView>
      <HideableView hidden={hidden} className="absolute" style={line}>
        <GlassCapsule>
          <View
            className="flex-row items-center pr-1.5"
            style={{ height: line.height }}
          >
            <Pressable
              className="flex-1 flex-row items-center gap-2.5 self-stretch pr-1 pl-3 active:opacity-60"
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${spoken}`}
              accessibilityHint={
                voice ? "Opens the player" : "Opens the contents"
              }
              testID="reader-line"
              onPress={() =>
                voice ? openPlayer(open) : openContents(open, "toc")
              }
            >
              <View
                className="overflow-hidden"
                style={{
                  ...(audio ? SQUARE : COVER),
                  borderRadius: audio ? RADIUS.smallCover : 3,
                }}
              >
                {audio ? (
                  <AudiobookCover book={book} />
                ) : (
                  <EbookCover book={book} />
                )}
              </View>
              <View className="flex-1">
                <Text
                  variant="pill"
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.15}
                >
                  {title}
                </Text>
                <Text
                  variant="time"
                  className="text-muted-foreground"
                  style={{ fontVariant: ["tabular-nums"] }}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.15}
                >
                  {told}
                </Text>
              </View>
            </Pressable>
            {sentences ? (
              <BarButton
                symbol={{
                  name: "backward.fill",
                  fallback: Rewind,
                  filled: true,
                }}
                size={16}
                label="Previous sentence"
                style={BOX}
                onPress={() => dispatch(previousFragmentPressed())}
              />
            ) : null}
            {voice ? <PlayPause automaticRewind={false} size={22} /> : null}
            {sentences ? (
              <BarButton
                symbol={{
                  name: "forward.fill",
                  fallback: FastForward,
                  filled: true,
                }}
                size={16}
                label="Next sentence"
                style={BOX}
                onPress={() => dispatch(nextFragmentPressed())}
              />
            ) : null}
          </View>
        </GlassCapsule>
      </HideableView>
    </>
  )
}
