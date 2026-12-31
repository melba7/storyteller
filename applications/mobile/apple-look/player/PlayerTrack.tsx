// LOFI-FORK: the track of both players with its two times (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode, useEffect, useState } from "react"
import { View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

import { MOVE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { ownTime } from "@/modules/podcasts/listenSpeed"
import {
  clampPosition,
  formatTime,
  timeLeft,
} from "@/modules/podcasts/playbackRules"
import {
  barFraction,
  positionAt,
  progressFraction,
} from "@/modules/podcasts/playerLook"
import { pick } from "@/podcasts/haptics"

import { usePlayerColors, usePlayerSpot } from "./PlayerGround"
import { AD_COLOR, AD_FAINT } from "./playerColors"
import { ROW, WORDS_MAX_SCALE } from "./playerPlan"

/** A part of the track, as shares of its length. */
export interface TrackStretch {
  left: number
  width: number
  /** Paler: an ad that is not skipped, or one that nobody is sure of. */
  faint?: boolean
}

const HIGH = { rest: 7, touched: 15 } as const
/** A chapter begins after a gap this wide, as in Apple Podcasts. */
const GAP = 2
/** Closer together than this the gaps say nothing any more. */
const LEAST_CHAPTER = 6

/**
 * Drag it, or tap anywhere on it. While a finger is down the track shows the finger's place and
 * grows. The player only moves when it lifts. Chapters are cut into it, ads lie on it in amber.
 */
export function PlayerTrack({
  position,
  duration,
  speed = 1,
  onSeek,
  cuts = [],
  ads = [],
  loaded = null,
  middle,
  middleWide = false,
}: {
  /** Seconds. */
  position: number
  duration: number | null
  /** The time left is said at this speed. */
  speed?: number
  /** Called once, where the listener lets go or taps. */
  onSeek: (seconds: number) => void
  /** Where chapters begin, as shares of the length. */
  cuts?: readonly number[]
  ads?: readonly TrackStretch[]
  /** How much is on the phone already, as a share. */
  loaded?: number | null
  /** Between the two times: the chapter, or a note. */
  middle?: ReactNode
  /** The middle needs the times' room, so they go for as long. */
  middleWide?: boolean
}) {
  const colors = usePlayerColors()
  const spot = usePlayerSpot()
  // The place under the finger, from 0 to 1, or null when nobody is touching the track.
  const [touch, setTouch] = useState<number | null>(null)
  const known = duration !== null && duration > 0
  const reduceMotion = useReducedMotion()
  const grow = useSharedValue(0)
  const touched = touch !== null
  useEffect(() => {
    grow.set(
      withTiming(touched ? 1 : 0, { duration: reduceMotion ? 0 : MOVE.quick }),
    )
  }, [touched, reduceMotion, grow])
  const bar = useAnimatedStyle(() => ({
    height: HIGH.rest + (HIGH.touched - HIGH.rest) * grow.get(),
  }))

  function finish(fraction: number) {
    setTouch(null)
    pick()
    onSeek(positionAt(fraction, duration))
  }

  const { width } = spot
  const pan = Gesture.Pan()
    .enabled(known)
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onBegin((event) => {
      "worklet"
      scheduleOnRN(setTouch, barFraction(event.x, width))
    })
    .onUpdate((event) => {
      "worklet"
      scheduleOnRN(setTouch, barFraction(event.x, width))
    })
    .onEnd((event, success) => {
      "worklet"
      if (success) scheduleOnRN(finish, barFraction(event.x, width))
    })
    .onFinalize((_event, success) => {
      "worklet"
      if (!success) scheduleOnRN(setTouch, null)
    })
  const tap = Gesture.Tap()
    .enabled(known)
    // A finger that pulls the player down from here is no tap: gesture-handler has no limit itself.
    .maxDistance(10)
    .onEnd((event) => {
      "worklet"
      scheduleOnRN(finish, barFraction(event.x, width))
    })

  const fraction = touch ?? progressFraction(position, duration)
  const shown = touch === null ? position : positionAt(touch, duration)
  const gaps = cuts.length * LEAST_CHAPTER < width ? cuts : []
  const time = {
    fontVariant: ["tabular-nums" as const],
    color: touched ? colors.ink : colors.muted,
    opacity: middleWide && !touched ? 0 : 1,
  }
  return (
    <View style={{ height: ROW.track + ROW.times - ROW.timesOver }}>
      <GestureDetector gesture={Gesture.Race(pan, tap)}>
        <View
          className="justify-center"
          style={{ height: ROW.track }}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Seek bar"
          accessibilityValue={{
            text: known
              ? `${formatTime(shown)} played, ${formatTime(ownTime(duration - shown, speed))} left`
              : `${formatTime(shown)} played, unknown length`,
          }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(event) => {
            const step = event.nativeEvent.actionName === "increment" ? 15 : -15
            onSeek(clampPosition(position + step, duration))
          }}
        >
          <Animated.View
            className="overflow-hidden rounded-full"
            style={[bar, { backgroundColor: colors.rest }]}
          >
            {loaded !== null && loaded > fraction ? (
              <Stretch left={0} width={loaded} color={colors.loaded} />
            ) : null}
            <Stretch
              left={0}
              width={fraction}
              color={touched ? colors.ink : colors.fill}
            />
            {ads.map((ad) => (
              <Stretch
                key={`${ad.left}-${ad.width}`}
                left={ad.left}
                width={Math.max(ad.width, 0.006)}
                color={ad.faint ? AD_FAINT : AD_COLOR}
              />
            ))}
            {gaps.map((cut) => (
              <View
                key={cut}
                className="absolute h-full"
                style={{
                  left: cut * width - GAP / 2,
                  width: GAP,
                  backgroundColor: spot.ground,
                }}
              />
            ))}
          </Animated.View>
        </View>
      </GestureDetector>
      <View
        pointerEvents="box-none"
        className="flex-row justify-between gap-3"
        style={{ height: ROW.times, marginTop: -ROW.timesOver }}
      >
        <Text
          variant="time"
          style={time}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
        >
          {formatTime(shown)}
        </Text>
        <View className="flex-1" pointerEvents="none" />
        <Text
          variant="time"
          style={time}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
        >
          {timeLeft(shown, duration, speed).replace("-", "\u2212")}
        </Text>
        <View
          pointerEvents="box-none"
          className="absolute inset-y-0 items-center"
          style={
            middleWide
              ? { left: 0, right: 0 }
              : { left: TIME_ROOM, right: TIME_ROOM }
          }
        >
          {touched ? null : middle}
        </View>
      </View>
    </View>
  )
}

/** The widest of the two times ("−1:23:45") and the gap to what stands between them. */
const TIME_ROOM = 70

function Stretch({
  left,
  width,
  color,
}: {
  left: number
  width: number
  color: string
}) {
  return (
    <View
      className="absolute h-full"
      style={{
        left: `${left * 100}%`,
        width: `${width * 100}%`,
        backgroundColor: color,
      }}
    />
  )
}
