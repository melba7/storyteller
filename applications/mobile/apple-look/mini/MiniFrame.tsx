// LOFI-FORK: the look of the tab bar's one mini player (see docs/POLISH-DESIGN.md, FORK.md).
import { NativeTabs } from "expo-router/native-tabs"
import { Pause, Play } from "lucide-react-native"
import { type ReactNode, useState } from "react"
import {
  type LayoutChangeEvent,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { type MenuLayout } from "@/modules/podcasts/episodeMenuModel"
import { HOLDS, OwnSwipeView } from "@/modules/podcasts/ownSwipeView"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"
import { tap } from "@/podcasts/haptics"
import { openHeldMenu } from "@/podcasts/heldMenu"

import { MINI_SKIP, MiniButton, type SymbolProps } from "./MiniButton"
import { type MiniForm, firstWidth, miniForm } from "./miniRules"

/** How far the letters grow: the glass is as high as iOS makes it. */
const MAX_SCALE = 1.2

/** Apple's sizes: all is smaller on the short glass, with air at its round ends. */
const SHORT = { sides: { paddingRight: 14 }, before: 16, gap: 9, cover: 30 }
const LONG = {
  sides: { paddingLeft: 8, paddingRight: 5 },
  before: 10,
  gap: 11,
  cover: 32,
}
const SYMBOLS = {
  short: { play: 17, skip: 17 },
  long: { play: 29, skip: MINI_SKIP },
} as const

/** The shape iOS gives the mini player at this moment. */
export function useMiniForm(): {
  form: MiniForm
  /** 0 until it is measured. */
  width: number
  onLayout: (event: LayoutChangeEvent) => void
} {
  const shrunk = NativeTabs.BottomAccessory.usePlacement() === "inline"
  const window = useWindowDimensions()
  const [width, setWidth] = useState(0)
  return {
    form: miniForm(width || firstWidth(window.width), shrunk),
    width,
    onLayout: (event) => setWidth(event.nativeEvent.layout.width),
  }
}

/** What the menu holds that opens on holding the mini player (and from "…" in the long one). */
export interface MiniMenu {
  layout: MenuLayout
  select: (id: string) => void
}

/** A line about what just happened, with its Undo ("Skipped a 33 s ad"). */
export interface MiniNote {
  words: string
  undoLabel: string
  onUndo: () => void
  /** The words take the picture's and the title's place, because there is no room beside them. */
  alone: boolean
}

/**
 * What stands on the glass: the picture, the title over the date or the chapter, play and forward.
 * Shrunk between the tab bar's circles it leaves forward out. On an open iPhone Duo it is the long
 * one: speed, back, play, forward and the sleep timer at the left, then the words, then "…" and two
 * more. A tap on the words opens the player, and holding them opens the menu. A long title ends in
 * "…": the glass has no one colour for a fade to end in.
 */
export function MiniFrame({
  testID,
  form,
  onLayout,
  label,
  picture,
  title,
  line,
  note,
  menu,
  onOpen,
  play,
  forward,
  long,
}: {
  testID: string
  form: MiniForm
  onLayout: (event: LayoutChangeEvent) => void
  /** What VoiceOver reads for the words. */
  label: string
  picture: (size: number) => ReactNode
  title: string
  line: string
  note?: MiniNote | null
  menu: MiniMenu | null
  onOpen: () => void
  play: {
    playing: boolean
    busy: boolean
    onPress: () => void
  }
  forward: SymbolProps
  /** What only the long one has room for. */
  long: { before: ReactNode; sleep: ReactNode; after: ReactNode } | null
}) {
  const isLong = form === "long" && long !== null
  const sizes = isLong ? LONG : SHORT
  const symbols = isLong ? SYMBOLS.long : SYMBOLS.short
  const controls = (
    <>
      <MiniButton
        symbol={play.playing ? "pause.fill" : "play.fill"}
        fallback={play.playing ? Pause : Play}
        label={play.playing ? "Pause" : "Play"}
        width={isLong ? 48 : 44}
        size={symbols.play}
        busy={play.busy}
        onPress={play.onPress}
      />
      {form === "shrunk" ? null : (
        <MiniButton {...forward} size={symbols.skip} width={isLong ? 48 : 44} />
      )}
    </>
  )
  return (
    <View
      className="flex-1 flex-row items-center"
      style={sizes.sides}
      onLayout={onLayout}
    >
      {isLong ? (
        <>
          {long.before}
          {controls}
          {long.sleep}
        </>
      ) : null}
      <Held menu={menu} title={title}>
        {(onLongPress) => (
          <Pressable
            testID={testID}
            className="flex-1 flex-row items-center active:opacity-60"
            style={{ paddingLeft: sizes.before, gap: sizes.gap }}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => {
              tap()
              onOpen()
            }}
            onLongPress={onLongPress}
          >
            {/* Not drawn while the note has the row, but kept, or it would load anew after it. */}
            <View className={note?.alone ? "hidden" : ""}>
              {picture(sizes.cover)}
            </View>
            {note?.alone ? (
              <Text
                variant="date"
                className="flex-1 pl-2"
                numberOfLines={2}
                maxFontSizeMultiplier={MAX_SCALE}
              >
                {note.words}
              </Text>
            ) : (
              <Words
                isLong={isLong}
                title={title}
                line={note ? note.words : line}
              />
            )}
          </Pressable>
        )}
      </Held>
      {note ? <Undo label={note.undoLabel} onPress={note.onUndo} /> : null}
      {isLong ? long.after : controls}
    </View>
  )
}

/** The title over the date or the chapter. */
function Words({
  isLong,
  title,
  line,
}: {
  isLong: boolean
  title: string
  line: string
}) {
  return (
    <View className="flex-1">
      <Text
        variant={isLong ? "pill" : "date"}
        // 13 and 12 points, 16 apart.
        className={isLong ? "" : "leading-[14.32px]"}
        numberOfLines={1}
        maxFontSizeMultiplier={MAX_SCALE}
      >
        {title}
      </Text>
      {line ? (
        <Text
          variant={isLong ? "caption" : "date"}
          className={
            isLong ? "" : "text-[10.74px] leading-[14.32px] font-normal"
          }
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_SCALE}
        >
          {line}
        </Text>
      ) : null}
    </View>
  )
}

/** iOS's own menu for what is held, or the same entries in a sheet for an older build of the app. */
function Held({
  menu,
  title,
  children,
}: {
  menu: MiniMenu | null
  title: string
  children: (onLongPress: (() => void) | undefined) => ReactNode
}) {
  const { card } = useTone()
  return (
    <OwnSwipeView
      style={{ flex: 1, alignSelf: "stretch" }}
      swipes={false}
      // iOS lifts the words off the glass, over whatever the page has there.
      holdGround={card}
      holdMargin={0}
      holdCorner={24}
      {...(menu && HOLDS
        ? {
            hold: layoutEntries(menu.layout),
            onHold: ({ nativeEvent }) => menu.select(nativeEvent.id),
          }
        : {})}
    >
      {children(
        menu && !HOLDS
          ? () => openHeldMenu(title, menu.layout, menu.select)
          : undefined,
      )}
    </OwnSwipeView>
  )
}

function Undo({ label, onPress }: { label: string; onPress: () => void }) {
  const tone = useTone()
  return (
    <Pressable
      className="mx-1 rounded-full px-3 py-1.5 active:opacity-60"
      style={{ backgroundColor: tone.pill }}
      hitSlop={{ top: 8, bottom: 8, left: 4 }}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
    >
      <Text variant="pill" maxFontSizeMultiplier={1.15}>
        Undo
      </Text>
    </Pressable>
  )
}
