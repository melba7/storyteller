// LOFI-FORK: the short line that says what was just done (see docs/POLISH-DESIGN.md, FORK.md).
import { useEffect, useState, useSyncExternalStore } from "react"
import { AccessibilityInfo, Pressable, View } from "react-native"
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated"

import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { SFIcon } from "@/podcasts/SFIcon"

import { useTone } from "./Tone"
import { BUTTON, MOVE } from "./look"
import { UNDO_SPOKEN_MS, toasts } from "./toastStore"

export { type ToastNote, showToast } from "./toastStore"

let ids = 0

/**
 * Where the line is drawn: a capsule of 48 in the middle, `bottom` above the lower edge of what it
 * stands in (12 above the mini player). Its Undo can be tapped, and the words where they lead to Up
 * Next (`onUpNext`, none while one looks at it). All else goes through it. The host that was put up
 * last draws it, so a page over the tabs brings its own.
 */
export function ToastHost({
  bottom = 12,
  onUpNext,
}: {
  bottom?: number
  onUpNext?: (() => void) | undefined
}) {
  const [id] = useState(() => (ids += 1))
  useEffect(() => toasts.addHost(id), [id])
  const note = useSyncExternalStore(toasts.subscribe, toasts.get)
  const mine = useSyncExternalStore(toasts.subscribe, () => toasts.top() === id)
  const tone = useTone()
  const text = note?.text
  const key = note?.key
  const undoable = note?.undo !== undefined
  const opens = note?.upNext ? onUpNext : undefined
  const tappable = undoable || opens !== undefined
  useEffect(() => {
    if (!mine || !text || key === undefined) return
    AccessibilityInfo.announceForAccessibility(
      undoable ? `${text}. Undo is at the bottom of the screen.` : text,
    )
  }, [mine, text, key, undoable])
  useEffect(() => {
    if (!mine || key === undefined || !tappable) return
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (on) toasts.stay(key, UNDO_SPOKEN_MS)
    })
  }, [mine, key, tappable])
  if (!note || !mine) return null
  const words = (
    <>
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
    </>
  )
  // The words reach to the capsule's edge, or half way to Undo.
  const room = cn(
    "shrink flex-row items-center gap-2 pl-5",
    note.undo ? "pr-2" : "pr-5",
  )
  const height = { minHeight: BUTTON.height }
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
        className="bg-secondary max-w-full flex-row items-center rounded-full"
        style={{
          boxShadow: "0px 4px 24px rgba(0, 0, 0, 0.25)",
          // In a player it has the cover's colour like all else there.
          ...(tone.kind === "cover" ? { backgroundColor: tone.pill } : null),
        }}
      >
        {opens ? (
          <Pressable
            className={cn(room, "active:opacity-60")}
            style={height}
            accessibilityRole="button"
            accessibilityLabel={note.text}
            accessibilityHint="Opens Up Next"
            onPress={() => {
              toasts.hide()
              opens()
            }}
          >
            {words}
          </Pressable>
        ) : (
          <View pointerEvents="none" className={room} style={height}>
            {words}
          </View>
        )}
        {note.undo ? (
          <Pressable
            className="justify-center pr-5 pl-2 active:opacity-60"
            style={height}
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
