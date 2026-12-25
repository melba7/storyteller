// LOFI-FORK: the bar under the reader's page (see docs/POLISH-DESIGN.md, FORK.md).
import { FastForward, Pause, Play, Rewind } from "lucide-react-native"
import { type ReactNode } from "react"
import { Pressable, View, useWindowDimensions } from "react-native"
import { GestureDetector } from "react-native-gesture-handler"

import { GlassCapsule } from "@/apple-look/GlassCapsule"
import { RADIUS } from "@/apple-look/look"
import { MINI_SKIP, MiniButton } from "@/apple-look/mini/MiniButton"
import { AudiobookCover } from "@/components/AudiobookCover"
import { EbookCover } from "@/components/EbookCover"
import { HideableView } from "@/components/ui/HideableView"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { Storyteller } from "@/modules/readium"
import { tap } from "@/podcasts/haptics"
import { nextFragmentPressed, previousFragmentPressed } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  getIsAudioLoading,
  getIsPlaying,
} from "@/store/selectors/bookshelfSelectors"

import { ReaderTrack, TRACK_SIDES } from "./ReaderTrack"
import { steppedTo } from "./placeDrag"
import { type OpenBook, openContents, openPlayer } from "./readerLinks"
import { type ReaderPlace, lineForm, lineWidth } from "./readerPlace"
import { usePlaceDrag } from "./usePlaceDrag"

/** The sizes of the app's mini player (apple-look/mini/MiniFrame.tsx), short and long. */
const SHORT = { before: 16, gap: 9, cover: 30, play: 17, skip: 17, button: 44 }
const LONG = {
  before: 10,
  gap: 11,
  cover: 32,
  play: 29,
  skip: MINI_SKIP,
  button: 48,
}
const MAX_SCALE = 1.2
/**
 * The app's long one also has the speed before its three buttons and the sleep timer after them, 48
 * wide each. Without them play, the cover and the words still stand where they do there.
 */
const AROUND_BUTTONS = { paddingLeft: 8 + 48, paddingRight: 48 }

interface Props {
  book: BookWithRelations
  format: OpenBook["format"]
  place: ReaderPlace
  hidden: boolean
  /** The chapter, the track or the book. */
  title: string
  /**
   * What stands under it of a place in the chapter: "Page 3 of 12 · 45%" or "12m left · 45%", and
   * the same as VoiceOver says it.
   */
  tell: (at: number) => { told: string; spoken: string }
  progress: { stop: number; now: number }
  /** Goes to a place in the chapter. Without it the track only shows how far one is. */
  onProgress?: ((next: number) => void) | undefined
}

/**
 * The app's mini player with the page of the book on it: the cover, the chapter over the page, and
 * play. A tap on the words opens the player; a book without a voice opens its contents. A track
 * along the lower edge goes through the chapter, and a sideways drag anywhere on the bar moves it.
 */
export function ReaderLine({
  book,
  format,
  place,
  hidden,
  title,
  tell,
  progress,
  onProgress,
}: Props) {
  const { line } = place
  const width = lineWidth(useWindowDimensions(), line)
  const form = lineForm(width)
  const isLong = form === "long"
  const voice = format === "readaloud"
  const { gesture, at, down } = usePlaceDrag({
    ...progress,
    width: width - 2 * TRACK_SIDES,
    onPlace: onProgress,
  })
  const { told, spoken } = tell(Math.round(at))
  return (
    <HideableView hidden={hidden} className="absolute" style={line}>
      <GlassCapsule>
        <GestureDetector gesture={gesture}>
          <View
            className="flex-row items-center"
            style={{ height: line.height, paddingRight: isLong ? 20 : 14 }}
          >
            {voice && isLong ? (
              <View className="flex-row" style={AROUND_BUTTONS}>
                <Buttons long sentences />
              </View>
            ) : null}
            <Words
              book={book}
              open={{ uuid: book.uuid, format }}
              long={isLong}
              before={voice && isLong ? LONG.before : SHORT.before}
              title={title}
              told={told}
              spoken={spoken}
            />
            {voice && !isLong ? (
              <Buttons sentences={form === "sentences"} />
            ) : null}
            <ReaderTrack
              share={progress.stop > 0 ? at / progress.stop : 0}
              down={down}
              spoken={spoken}
              onStep={
                onProgress &&
                ((on) =>
                  onProgress(steppedTo({ from: at, stop: progress.stop, on })))
              }
            />
          </View>
        </GestureDetector>
      </GlassCapsule>
    </HideableView>
  )
}

/** Play, and beside it one sentence back and on where there is room. */
function Buttons({
  long = false,
  sentences,
}: {
  long?: boolean
  sentences: boolean
}) {
  const dispatch = useAppDispatch()
  const isPlaying = useAppSelector(getIsPlaying)
  const isLoading = useAppSelector(getIsAudioLoading)
  const { play, skip, button } = long ? LONG : SHORT
  return (
    <>
      {sentences ? (
        <MiniButton
          symbol="backward.fill"
          fallback={Rewind}
          label="Previous sentence"
          size={skip}
          width={button}
          onPress={() => dispatch(previousFragmentPressed())}
        />
      ) : null}
      <MiniButton
        symbol={isPlaying ? "pause.fill" : "play.fill"}
        fallback={isPlaying ? Pause : Play}
        label={isPlaying ? "Pause" : "Play"}
        size={play}
        width={button}
        busy={isLoading}
        onPress={() => {
          // While the book still opens, a play would start at its front (see playOnceOpen.ts).
          if (isLoading) return
          if (isPlaying) void Storyteller.pause()
          // From the sentence one sees, not from a little before it.
          else void Storyteller.play(false)
        }}
      />
      {sentences ? (
        <MiniButton
          symbol="forward.fill"
          fallback={FastForward}
          label="Next sentence"
          size={skip}
          width={button}
          onPress={() => dispatch(nextFragmentPressed())}
        />
      ) : null}
    </>
  )
}

/** The cover, and the chapter over the page. A long bar has the page at its right end. */
function Words({
  book,
  open,
  long,
  before,
  title,
  told,
  spoken,
}: {
  book: BookWithRelations
  open: OpenBook
  long: boolean
  before: number
  title: string
  told: string
  spoken: string
}) {
  const voice = open.format === "readaloud"
  const { gap, cover } = long ? LONG : SHORT
  return (
    <Pressable
      className="flex-1 flex-row items-center self-stretch active:opacity-60"
      style={{ paddingLeft: before, gap }}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${spoken}`}
      accessibilityHint={voice ? "Opens the player" : "Opens the contents"}
      testID="reader-line"
      onPress={() => {
        tap()
        if (voice) openPlayer(open)
        else openContents(open, "toc")
      }}
    >
      <Cover size={cover} square={voice}>
        {voice ? <AudiobookCover book={book} /> : <EbookCover book={book} />}
      </Cover>
      <View className={long ? "flex-1 flex-row items-center gap-4" : "flex-1"}>
        <Text
          variant={long ? "pill" : "date"}
          className={long ? "flex-1" : "leading-[14.32px]"}
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_SCALE}
        >
          {title}
        </Text>
        <Text
          variant={long ? "caption" : "date"}
          className={long ? "" : "text-[10.74px] leading-[14.32px] font-normal"}
          style={{ fontVariant: ["tabular-nums"] }}
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_SCALE}
        >
          {told}
        </Text>
      </View>
    </Pressable>
  )
}

/** A book that is heard has the square cover of the mini player, another one its own shape. */
function Cover({
  size,
  square,
  children,
}: {
  size: number
  square: boolean
  children: ReactNode
}) {
  return (
    <View
      className="overflow-hidden"
      style={{
        width: square ? size : Math.round((size * 2) / 3),
        height: size,
        borderRadius: square ? RADIUS.smallCover : 3,
      }}
    >
      {children}
    </View>
  )
}
