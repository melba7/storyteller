// LOFI-FORK: a choice between a few words, one beside the other (see docs/POLISH-DESIGN.md,
// FORK.md).
import { useEffect, useRef } from "react"
import { Pressable, View } from "react-native"
import Animated, {
  ReduceMotion,
  type SharedValue,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { pick } from "@/podcasts/haptics"

import { useTone } from "./Tone"
import { MOVE } from "./look"
import { partsByWords } from "./segmentParts"

/** How far the chosen part stands from the capsule's edge. */
const INSET = 3

export interface Segment<Id extends string> {
  id: Id
  label: string
  testID?: string
}

/** Moves the chosen part. With Reduce Motion it fades over, in the same time. */
export function moveTo(place: SharedValue<number>, index: number): void {
  place.value = withTiming(index, {
    duration: MOVE.quick,
    reduceMotion: ReduceMotion.Never,
  })
}

/**
 * A capsule 36 pt high, 44 to touch, with one part that moves to the word that is chosen. It is as
 * wide as what it stands in and brings no sides of its own. `place` is for a switch that is drawn
 * on several pages at once and moves on all of them (apple-look/SectionSwitch.tsx). `byWords` for
 * more words than equal parts have room for.
 */
export function Segments<Id extends string>({
  items,
  chosen,
  onChoose,
  label,
  place: shared,
  byWords = false,
}: {
  items: readonly Segment<Id>[]
  chosen: Id
  onChoose: (id: Id) => void
  /** What is chosen here, for VoiceOver. */
  label?: string
  place?: SharedValue<number>
  byWords?: boolean
}) {
  const parts = byWords ? partsByWords(items.map((item) => item.label)) : null
  const tone = useTone()
  const reduceMotion = useReducedMotion()
  const index = Math.max(
    0,
    items.findIndex(({ id }) => id === chosen),
  )
  const own = useSharedValue(index)
  const place = shared ?? own
  const aim = useRef(index)
  // Also when something else than a tap changes it. A tap has moved it already.
  useEffect(() => {
    if (shared || aim.current === index) return
    aim.current = index
    moveTo(own, index)
  }, [index, own, shared])
  return (
    <View
      className="h-11 w-full flex-row"
      accessibilityLabel={label}
      accessibilityRole="tablist"
    >
      <View
        pointerEvents="none"
        className="absolute inset-x-0 top-1 bottom-1 rounded-full"
        style={{ backgroundColor: tone.card, padding: INSET }}
      >
        <View className="flex-1 flex-row">
          {reduceMotion ? (
            items.map(({ id }, at) => (
              <FadingPart
                key={id}
                place={place}
                at={at}
                wide={parts?.[at]?.width ?? 1}
                color={tone.pill}
              />
            ))
          ) : parts ? (
            <StretchingPart place={place} parts={parts} color={tone.pill} />
          ) : (
            <MovingPart place={place} of={items.length} color={tone.pill} />
          )}
        </View>
      </View>
      {items.map(({ id, label: word, testID }, at) => (
        <Pressable
          key={id}
          testID={testID}
          className={cn(
            "items-center justify-center active:opacity-70",
            parts ? "px-1" : "flex-1 px-3",
          )}
          style={parts && { width: `${parts[at]!.width}%` }}
          accessibilityRole="tab"
          accessibilityLabel={word}
          accessibilityState={{ selected: id === chosen }}
          onPress={() => {
            if (id !== chosen) pick()
            // The part sets off at once, however long the page needs to change.
            if (!shared && aim.current !== at) {
              aim.current = at
              moveTo(own, at)
            }
            onChoose(id)
          }}
        >
          <Text
            variant="coverName"
            style={{ color: tone.ink }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            adjustsFontSizeToFit={byWords}
            minimumFontScale={0.8}
          >
            {word}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

function MovingPart({
  place,
  of,
  color,
}: {
  place: SharedValue<number>
  of: number
  color: string
}) {
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: `${place.value * 100}%` }],
  }))
  return (
    <Animated.View
      className="h-full rounded-full"
      style={[{ width: `${100 / of}%`, backgroundColor: color }, moved]}
    />
  )
}

/** The same where the parts are not equally wide. */
function StretchingPart({
  place,
  parts,
  color,
}: {
  place: SharedValue<number>
  parts: { left: number; width: number }[]
  color: string
}) {
  const steps = parts.map((_, at) => at)
  const lefts = parts.map((part) => part.left)
  const widths = parts.map((part) => part.width)
  const moved = useAnimatedStyle(() => ({
    left: `${interpolate(place.value, steps, lefts)}%`,
    width: `${interpolate(place.value, steps, widths)}%`,
  }))
  return (
    <Animated.View
      className="absolute inset-y-0 rounded-full"
      style={[{ backgroundColor: color }, moved]}
    />
  )
}

function FadingPart({
  place,
  at,
  wide,
  color,
}: {
  place: SharedValue<number>
  at: number
  /** Its share of the row. */
  wide: number
  color: string
}) {
  const shown = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(place.value - at)),
  }))
  return (
    <Animated.View
      className="h-full rounded-full"
      style={[{ flex: wide, backgroundColor: color }, shown]}
    />
  )
}
