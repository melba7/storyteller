// LOFI-FORK: iOS's minus and plus for a number in a settings row (see FORK.md).
import { Minus, Plus } from "lucide-react-native"
import { useEffect, useRef } from "react"
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { cn } from "@/lib/utils"
import { SFIcon } from "@/podcasts/SFIcon"
import { pick } from "@/podcasts/haptics"

import { steppedValue } from "./steps"

/** How long a finger stays before the number runs on, and how fast it runs, in milliseconds. */
const HOLD = 400
const RUN = 90

type Props = {
  /** What the number is, for VoiceOver. */
  label: string
  value: number
  /** The number as it is read out: "10 seconds". */
  said: string
  min: number
  max: number
  step: number
  disabled?: boolean | undefined
  onChange: (value: number) => void
}

/**
 * A capsule with minus and plus. Holding one lets the number run. VoiceOver has it as one thing to
 * swipe up and down on.
 */
export function Stepper({
  label,
  value,
  said,
  min,
  max,
  step,
  disabled = false,
  onChange,
}: Props) {
  const tone = useTone()
  // Taps faster than the setting is saved add up, instead of all starting from the same number.
  const wanted = useRef(value)
  const running = useRef<ReturnType<typeof setInterval> | null>(null)
  useEffect(() => {
    if (running.current === null) wanted.current = value
  }, [value])
  useEffect(() => stop, [])

  function stop() {
    if (running.current !== null) clearInterval(running.current)
    running.current = null
  }

  function change(direction: 1 | -1) {
    const next = steppedValue(wanted.current, direction, { min, max, step })
    if (next === wanted.current) {
      stop()
      return
    }
    wanted.current = next
    pick()
    onChange(next)
  }

  function run(direction: 1 | -1) {
    stop()
    change(direction)
    running.current = setInterval(() => change(direction), RUN)
  }

  const half = (direction: 1 | -1) => {
    const off = disabled || (direction === 1 ? value >= max : value <= min)
    return (
      <Pressable
        className={cn(
          "flex-1 items-center justify-center active:opacity-50",
          off && "opacity-30",
        )}
        disabled={off}
        delayLongPress={HOLD}
        onPress={() => change(direction)}
        onLongPress={() => run(direction)}
        onPressOut={stop}
      >
        <SFIcon
          name={direction === 1 ? "plus" : "minus"}
          fallback={direction === 1 ? Plus : Minus}
          size={15}
          color={tone.ink}
        />
      </Pressable>
    )
  }

  return (
    <View
      // The finger has more room than the capsule. The row does not grow with it.
      className="-my-[5px] flex-row"
      style={{ width: 94, height: BUTTON.touch }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      accessibilityValue={{ text: said }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (!disabled) change(nativeEvent.actionName === "increment" ? 1 : -1)
      }}
    >
      <View
        pointerEvents="none"
        className="absolute inset-x-0 top-1.5 bottom-1.5 items-center justify-center rounded-full"
        style={{ backgroundColor: tone.pill }}
      >
        <View
          className="h-[18px] w-px"
          style={{ backgroundColor: tone.quiet, opacity: 0.35 }}
        />
      </View>
      {half(-1)}
      {half(1)}
    </View>
  )
}
