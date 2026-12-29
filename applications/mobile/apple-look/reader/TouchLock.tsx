// LOFI-FORK: the lock that makes the reader's screen deaf to touches (Mo's wish, see FORK.md).
import * as Haptics from "expo-haptics"
import { Lock, LockOpen } from "lucide-react-native"
import { Pressable, Text, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { GlassCapsule } from "@/apple-look/GlassCapsule"
import { BUTTON } from "@/apple-look/look"
import { SFIcon } from "@/podcasts/SFIcon"

import { type ReaderPlace } from "./readerPlace"
import { lockFace, lockSpot } from "./touchLock"

/**
 * While it is locked a clear layer lies over the whole reader and takes every touch, so the phone can
 * be held in any way: no page turns, no bars, no menu. Only the lock itself, which stands on top,
 * still answers. The book plays on, and the buttons of earphones and the lock screen still work.
 */
export function TouchLock({
  bar,
  locked,
  onLocked,
}: {
  bar: ReaderPlace["bar"]
  locked: boolean
  onLocked: (locked: boolean) => void
}) {
  const [ink, accent, onAccent] = useCSSVariable([
    "--color-foreground",
    "--color-primary",
    "--color-primary-foreground",
  ]) as string[]
  const face = lockFace(locked)
  const fallback = locked ? Lock : LockOpen
  const words = bar.kind === "row" ? face.words : null
  const toggle = () => {
    void Haptics.impactAsync(
      locked
        ? Haptics.ImpactFeedbackStyle.Light
        : Haptics.ImpactFeedbackStyle.Medium,
    ).catch(() => {})
    onLocked(!locked)
  }
  const button = (
    <Pressable
      className="flex-row items-center justify-center gap-1.5 rounded-full active:opacity-60"
      style={{
        height: BUTTON.height,
        minWidth: BUTTON.height,
        paddingHorizontal: words ? 16 : 0,
        ...(face.filled ? { backgroundColor: accent } : {}),
      }}
      accessibilityRole="button"
      accessibilityLabel={face.label}
      accessibilityState={{ checked: locked }}
      onPress={toggle}
    >
      <SFIcon
        name={face.symbol}
        fallback={fallback}
        size={face.filled ? 18 : 20}
        color={face.filled ? onAccent : ink}
      />
      {words ? (
        <Text className="text-[15px] font-semibold" style={{ color: onAccent }}>
          {words}
        </Text>
      ) : null}
    </Pressable>
  )
  return (
    <>
      {locked ? (
        <View
          className="absolute inset-0"
          accessible={false}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
        />
      ) : null}
      <View className="absolute" style={lockSpot(bar)}>
        {face.filled ? (
          <View
            className="rounded-full"
            style={{ boxShadow: "0px 2px 10px rgba(0, 0, 0, 0.25)" }}
          >
            {button}
          </View>
        ) : (
          <GlassCapsule>{button}</GlassCapsule>
        )}
      </View>
    </>
  )
}
