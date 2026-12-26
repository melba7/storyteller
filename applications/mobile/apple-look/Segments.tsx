// LOFI-FORK: a choice between a few words, one beside the other (see docs/POLISH-DESIGN.md,
// FORK.md).
import { useEffect, useMemo, useRef } from "react"
import { Pressable, View, type ViewStyle } from "react-native"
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
import { CHOICE, partsByWords } from "./segmentParts"
import { choiceOn } from "./tone"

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
 * A capsule with one lighter part that moves to the word that is chosen, as iOS's own. It begins
 * where the page's content does, brings no sides of its own and is as wide as the content, up to
 * `CHOICE.most`. `place` is for a switch that is drawn on several pages at once and moves on all of
 * them (apple-look/SectionSwitch.tsx). `byWords` is for more words than equal parts have room for:
 * such a one is always as wide as what it stands in. So is one that has `fill`, for a sheet's
 * column, in which every group goes from edge to edge.
 */
export function Segments<Id extends string>({
  items,
  chosen,
  onChoose,
  label,
  place: shared,
  byWords = false,
  fill = byWords,
}: {
  items: readonly Segment<Id>[]
  chosen: Id
  onChoose: (id: Id) => void
  /** What is chosen here, for VoiceOver. */
  label?: string
  place?: SharedValue<number>
  byWords?: boolean
  fill?: boolean
}) {
  const parts = byWords ? partsByWords(items.map((item) => item.label)) : null
  const tone = useTone()
  const look = useMemo(() => choiceOn(tone), [tone])
  const partLook = {
    backgroundColor: look.part,
    ...(look.shadow ? { boxShadow: look.shadow } : {}),
  }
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
      className="w-full flex-row"
      style={{
        height: CHOICE.height,
        maxWidth: fill ? undefined : CHOICE.most,
      }}
      accessibilityLabel={label}
      accessibilityRole="tablist"
    >
      <View
        pointerEvents="none"
        className="absolute inset-0 rounded-full"
        style={{ backgroundColor: look.track, padding: CHOICE.inset }}
      >
        <View className="flex-1 flex-row">
          {reduceMotion ? (
            items.map(({ id }, at) => (
              <FadingPart
                key={id}
                place={place}
                at={at}
                wide={parts?.[at]?.width ?? 1}
                look={partLook}
              />
            ))
          ) : parts ? (
            <StretchingPart place={place} parts={parts} look={partLook} />
          ) : (
            <MovingPart place={place} of={items.length} look={partLook} />
          )}
        </View>
      </View>
      {items.map(({ id, label: word, testID }, at) => (
        <Pressable
          key={id}
          testID={testID}
          className={cn(
            "items-center justify-center active:opacity-70",
            parts ? "px-0.5" : "flex-1 px-3",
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
          {/* Each word has the middle of its own part, so none moves when the weight changes. */}
          <Text
            variant={id === chosen ? "pill" : "caption"}
            style={{ color: id === chosen ? look.ink : look.word }}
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
  look,
}: {
  place: SharedValue<number>
  of: number
  look: ViewStyle
}) {
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: `${place.value * 100}%` }],
  }))
  return (
    <Animated.View
      className="h-full rounded-full"
      style={[look, { width: `${100 / of}%` }, moved]}
    />
  )
}

/** The same where the parts are not equally wide. */
function StretchingPart({
  place,
  parts,
  look,
}: {
  place: SharedValue<number>
  parts: { left: number; width: number }[]
  look: ViewStyle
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
      style={[look, moved]}
    />
  )
}

function FadingPart({
  place,
  at,
  wide,
  look,
}: {
  place: SharedValue<number>
  at: number
  /** Its share of the row. */
  wide: number
  look: ViewStyle
}) {
  const shown = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(place.value - at)),
  }))
  return (
    <Animated.View
      className="h-full rounded-full"
      style={[look, { flex: wide }, shown]}
    />
  )
}
