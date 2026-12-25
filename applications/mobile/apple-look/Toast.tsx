// LOFI-FORK: the short line that says what was just done (see docs/POLISH-DESIGN.md, FORK.md).
import { useEffect, useState, useSyncExternalStore } from "react"
import { AccessibilityInfo, Pressable, View } from "react-native"
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated"

import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"

import { useTone } from "./Tone"
import { BUTTON, MOVE } from "./look"
import { UNDO_SPOKEN_MS, toasts } from "./toastStore"

export { type ToastNote, showToast } from "./toastStore"

let ids = 0

/**
 * Where the line is drawn: a capsule of 48 in the middle, `bottom` above the lower edge of what it
 * stands in (12 above the mini player). Only its Undo can be tapped, all else goes through it. The
 * host that was put up last draws it, so a page over the tabs brings its own.
 */
export function ToastHost({ bottom = 12 }: { bottom?: number }) {
  const [id] = useState(() => (ids += 1))
  useEffect(() => toasts.addHost(id), [id])
  const note = useSyncExternalStore(toasts.subscribe, toasts.get)
  const mine = useSyncExternalStore(toasts.subscribe, () => toasts.top() === id)
  const tone = useTone()
  const text = note?.text
  const key = note?.key
  const undoable = note?.undo !== undefined
  useEffect(() => {
    if (!mine || !text || key === undefined) return
    AccessibilityInfo.announceForAccessibility(
      undoable ? `${text}. Undo is at the bottom of the screen.` : text,
    )
    if (!undoable) return
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (on) toasts.stay(key, UNDO_SPOKEN_MS)
    })
  }, [mine, text, key, undoable])
  if (!note || !mine) return null
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 items-center px-5"
      style={{ bottom }}
    >
      <Animated.View
        key={note.key}
        entering={FadeInDown.duration(MOVE.quick)}
        exiting={FadeOut.duration(MOVE.quick)}
        pointerEvents="box-none"
        className="bg-secondary max-w-full flex-row items-center gap-2 rounded-full px-5"
        style={{
          minHeight: BUTTON.height,
          boxShadow: "0px 4px 24px rgba(0, 0, 0, 0.25)",
          // In a player it has the cover's colour like all else there.
          ...(tone.kind === "cover" ? { backgroundColor: tone.pill } : null),
        }}
      >
        {note.symbol ? (
          <SFIcon {...note.symbol} size={17} color={tone.accent} />
        ) : null}
        <Text
          variant="cardTitle"
          className="shrink"
          style={{ color: tone.ink }}
          numberOfLines={2}
        >
          {note.text}
        </Text>
        {note.undo ? (
          <Pressable
            className="ml-2 justify-center active:opacity-60"
            style={{ minHeight: BUTTON.touch }}
            hitSlop={{ left: 8, right: 16 }}
            accessibilityRole="button"
            accessibilityLabel={`Undo: ${note.text}`}
            onPress={toasts.undo}
          >
            <Text variant="cardTitle" style={{ color: tone.accent }}>
              Undo
            </Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  )
}
