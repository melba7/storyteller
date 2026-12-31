// LOFI-FORK: the bin that shows while something is carried on the bookcase (see docs/PLAN.md BS6,
// FORK.md).
import { Trash2 } from "lucide-react-native"
import { View } from "react-native"
import Animated, { FadeIn, FadeOut } from "react-native-reanimated"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"

import { binFrame } from "./binPlace"

/** Over the mini player while a book or an ornament is carried; red while it is over it. */
export function Bin({ hot }: { hot: boolean }) {
  const { width, height } = useWindowFrame()
  const frame = binFrame(width, height)
  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      pointerEvents="none"
      accessibilityElementsHidden
      style={{ position: "absolute", ...frame }}
    >
      <View
        className="flex-1 flex-row items-center justify-center gap-2 rounded-full"
        style={{
          backgroundColor: hot ? "#ff3b30" : "rgba(60,60,67,0.85)",
          transform: [{ scale: hot ? 1.08 : 1 }],
          boxShadow: "0 8px 20px rgba(0,0,0,0.25)",
        }}
      >
        <Icon as={Trash2} size={20} className="text-white" />
        <Text className="text-[16px] font-semibold text-white">
          {hot ? "Let Go to Delete" : "Delete"}
        </Text>
      </View>
    </Animated.View>
  )
}
