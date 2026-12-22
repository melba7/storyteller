// LOFI-FORK: a test page, only on the branch while the glass bug is looked at.
import { GlassView } from "expo-glass-effect"
import { type ReactNode } from "react"
import { Text, View, type ViewStyle } from "react-native"
import { withUniwind } from "uniwind"

import { GlassCapsule } from "@/apple-look/GlassCapsule"

const StyledGlass = withUniwind(GlassView)

function Name({ children }: { children: ReactNode }) {
  return (
    <Text style={{ fontSize: 13, padding: 8, color: "#ff0066" }}>
      {children}
    </Text>
  )
}

const inline: [string, ViewStyle][] = [
  ["B radius 28", { height: 44, borderRadius: 22 }],
  ["C radius 28 clip", { height: 44, borderRadius: 22, overflow: "hidden" }],
  ["D radius 99999", { height: 44, borderRadius: 99999 }],
  ["E radius 100", { height: 44, borderRadius: 100 }],
  ["F radius 23", { height: 44, borderRadius: 23 }],
  ["G no radius", { height: 44 }],
]

export default function GlassPage() {
  return (
    <View style={{ flex: 1, backgroundColor: "#888888" }}>
      <View style={{ position: "absolute", top: 0, left: 0, right: 0 }}>
        {Array.from({ length: 60 }, (_, i) => (
          <Text
            key={i}
            numberOfLines={1}
            style={{
              height: 16,
              fontSize: 13,
              color: i % 2 ? "#ffffff" : "#000000",
              backgroundColor: ["#1144aa", "#ffcc00", "#22aa55", "#eeeeee"][
                i % 4
              ],
            }}
          >
            {"The quick brown fox jumps over the lazy dog again and again"}
          </Text>
        ))}
      </View>
      <View style={{ paddingTop: 70, paddingHorizontal: 24, gap: 10 }}>
        <GlassCapsule className="h-11">
          <Name>A as it is now</Name>
        </GlassCapsule>
        {inline.map(([name, style]) => (
          <GlassView key={name} glassEffectStyle="regular" style={style}>
            <Name>{name}</Name>
          </GlassView>
        ))}
        <View className="rounded-full shadow-lg shadow-black/20">
          <GlassView style={{ height: 44, borderRadius: 22 }}>
            <Name>H shadow wrapper, radius 22</Name>
          </GlassView>
        </View>
        <View className="rounded-full shadow-lg shadow-black/20">
          <GlassView
            style={{ height: 44, borderRadius: 22, overflow: "hidden" }}
          >
            <Name>I shadow wrapper, radius 22, clip</Name>
          </GlassView>
        </View>
        <StyledGlass className="h-11 rounded-[22px]">
          <Name>J classes, radius 22</Name>
        </StyledGlass>
        <StyledGlass className="h-11 overflow-hidden rounded-[22px]">
          <Name>K classes, radius 22, clip</Name>
        </StyledGlass>
        <StyledGlass className="h-11 rounded-full">
          <Name>L classes, rounded-full, no clip</Name>
        </StyledGlass>
        <StyledGlass className="size-11 items-center justify-center overflow-hidden rounded-full">
          <Name>M</Name>
        </StyledGlass>
      </View>
    </View>
  )
}
