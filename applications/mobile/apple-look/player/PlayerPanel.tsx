// LOFI-FORK: the queue, the chapters or the notes in the picture's place (see FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
} from "react-native-reanimated"

import { MOVE, RADIUS } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { PressableScale } from "@/podcasts/PressableScale"

import { usePlayerColors } from "./PlayerGround"
import { type PlayerSecondLine } from "./PlayerWords"
import {
  HEADING_ROW,
  HEAD_PICTURE,
  type PlayerPlan,
  UNDER_HEAD,
  WORDS_MAX_SCALE,
} from "./playerPlan"

export interface PlayerPanelContent {
  /** Which panel it is. Another one fades in. */
  key: string
  /** "Playing Next", "Chapters". */
  heading: string
  /** A few words with the heading, such as "9h 4m": behind it, or under it beside the picture. */
  facts?: string | null | undefined
  /**
   * The panel's one own control, at the right end of the heading's row: Done where no button in the
   * player's last row closes it, or the transcript's Search.
   */
  action?: ReactNode
  /** The list. It scrolls by itself and leaves `PANEL_FOOT` free under its last row. */
  children: ReactNode
}

/** What a panel's list keeps free under its last row, so that it comes clear of the fade. */
export const PANEL_FOOT = 48

/** A panel fades in and rises a little, without a bounce. */
const RISE = FadeInDown.springify()
  .duration(MOVE.panel)
  .dampingRatio(1)
  .withInitialValues({ transform: [{ translateY: 16 }] })
const FADE_IN = FadeIn.duration(MOVE.still).reduceMotion(ReduceMotion.Never)
const FADE_OUT = FadeOut.duration(150).reduceMotion(ReduceMotion.Never)

/**
 * In one column its head says what plays: the small picture the big one shrank into, the title and
 * the show. Where the words keep standing (`apart`: beside it, or under the fold of a phone that is
 * half folded) the head is the panel's own name, so the title is on the page once.
 */
export function PlayerPanel({
  panel,
  place,
  apart,
  picture,
  title,
  second,
  menu,
  progress,
  head,
  fadeTo,
  listed,
  onPicture,
}: {
  panel: PlayerPanelContent
  place: PlayerPlan["panel"]
  apart: boolean
  /** Draws the small picture. */
  picture: (width: number, height: number) => ReactNode
  title: string
  second?: PlayerSecondLine | null | undefined
  menu?: ReactNode
  progress: SharedValue<number>
  /** How high the head is. */
  head: number
  /** The ground's colour at the panel's foot. */
  fadeTo: string
  /** Its list is drawn. A player that opens with a panel draws the head first. */
  listed: boolean
  /** Brings the big picture back. */
  onPicture: () => void
}) {
  const reduceMotion = useReducedMotion()
  // The small picture takes over from the big one as that arrives.
  const arrive = useAnimatedStyle(() => ({
    opacity: progress.get() > 0.97 ? 1 : 0,
  }))
  const heading = (
    <PanelHeading heading={panel.heading} facts={panel.facts} big={apart} />
  )
  return (
    <View
      style={{
        position: "absolute",
        left: place.left,
        top: place.top,
        width: place.width,
        height: place.height,
      }}
    >
      <Animated.View
        entering={FADE_IN}
        exiting={FADE_OUT}
        className="flex-row items-center gap-3"
        style={{ height: head }}
      >
        <Animated.View style={arrive}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Show the picture"
            onPress={onPicture}
          >
            <View
              style={{
                height: HEAD_PICTURE,
                borderRadius: RADIUS.cover,
                overflow: "hidden",
              }}
            >
              {picture(HEAD_PICTURE, HEAD_PICTURE)}
            </View>
          </PressableScale>
        </Animated.View>
        {apart ? (
          <>
            <View className="flex-1">{heading}</View>
            {panel.action}
          </>
        ) : (
          <>
            <HeadWords title={title} second={second} />
            {menu}
          </>
        )}
      </Animated.View>
      {/* A new one for each panel, so one fades out as the next comes in. */}
      <Animated.View
        key={panel.key}
        style={{ flex: 1 }}
        entering={reduceMotion ? FADE_IN : RISE}
        exiting={FADE_OUT}
      >
        {apart ? (
          <View style={{ height: UNDER_HEAD }} />
        ) : (
          <View
            className="flex-row items-center gap-3 pt-2"
            style={{ minHeight: HEADING_ROW }}
          >
            <View className="flex-1">{heading}</View>
            {panel.action}
          </View>
        )}
        <View className="flex-1">
          {listed ? panel.children : null}
          <PanelFade height={place.fade} color={fadeTo} />
        </View>
      </Animated.View>
    </View>
  )
}

function PanelHeading({
  heading,
  facts,
  big,
}: {
  heading: string
  facts?: string | null | undefined
  big: boolean
}) {
  const colors = usePlayerColors()
  return (
    <View className={big ? "" : "flex-row items-baseline gap-1.5"}>
      <Text
        variant={big ? "heading" : "rowTitle"}
        role="heading"
        style={{ color: colors.ink }}
        numberOfLines={1}
        maxFontSizeMultiplier={WORDS_MAX_SCALE}
      >
        {heading}
      </Text>
      {facts ? (
        <Text
          variant="caption"
          className="shrink"
          style={{ color: colors.tint }}
          numberOfLines={1}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
          accessibilityLabel={facts}
        >
          {big ? facts : `· ${facts}`}
        </Text>
      ) : null}
    </View>
  )
}

function HeadWords({
  title,
  second,
}: {
  title: string
  second?: PlayerSecondLine | null | undefined
}) {
  const colors = usePlayerColors()
  return (
    <View className="flex-1">
      <Text
        variant="rowTitle"
        role="heading"
        style={{ color: colors.ink }}
        numberOfLines={1}
        maxFontSizeMultiplier={WORDS_MAX_SCALE}
      >
        {title}
      </Text>
      {second ? (
        <Text
          variant="body"
          style={{ color: colors.tint }}
          numberOfLines={1}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
          {...(second.onPress
            ? {
                accessibilityRole: "button" as const,
                accessibilityLabel: second.accessibilityLabel ?? second.label,
                onPress: second.onPress,
              }
            : {})}
        >
          {second.label}
        </Text>
      ) : null}
    </View>
  )
}

/** The end of a list fades into the ground. It is not cut off in the middle of a row. */
export function PanelFade({
  height,
  color,
  edge = "bottom",
}: {
  height: number
  /** The ground's "#rrggbb" there. */
  color: string
  edge?: "top" | "bottom"
}) {
  const foot = edge === "bottom"
  return (
    <View
      pointerEvents="none"
      className="absolute inset-x-0"
      style={{
        height,
        ...(foot ? { bottom: 0 } : { top: 0 }),
        backgroundImage: `linear-gradient(${foot ? 180 : 0}deg, ${color}00, ${color})`,
      }}
    />
  )
}
