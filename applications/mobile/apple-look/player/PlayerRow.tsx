// LOFI-FORK: the last row of both players, three to five quiet symbols (see FORK.md).
import { type LucideIcon } from "lucide-react-native"
import { type ReactNode } from "react"
import { View } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { BUTTON } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"

import { PlayerButton } from "./PlayerButton"
import { usePlayerColors, usePlayerSpot } from "./PlayerGround"
import { PlacedRow } from "./PlayerTransport"
import { AD_COLOR, ON_AD } from "./playerColors"
import { ROW, lastRowPlaces } from "./playerPlan"

export interface RowSymbol {
  key: string
  symbol: SFSymbol
  fallback: LucideIcon
  /** What VoiceOver reads. */
  label: string
  onPress: () => void
  /** Its panel is open: a filled circle with the symbol in the ground's colour. */
  lit?: boolean
  /** A filled amber capsule with this word: an ad is being played. */
  ad?: string | undefined
  /** Points. The symbols are of different heights at one size. */
  size?: number
}

/** Something that brings its own button, such as AirPlay. */
export interface RowNode {
  key: string
  node: ReactNode
}

const LIT = 38
/** The capsule is no higher than the note above it, and its finger's room no less than a button's. */
const AD_HIGH = 32
const AD_BOX = 92

/** The outer ones stand under the speed and the sleep timer. */
export function PlayerRow({
  items,
}: {
  items: readonly (RowSymbol | RowNode)[]
}) {
  const { width } = usePlayerSpot()
  return (
    <PlacedRow places={lastRowPlaces(width, items.length)} height={ROW.last}>
      {items.map((item) =>
        "node" in item ? (
          <View key={item.key} className="w-12 items-center">
            {item.node}
          </View>
        ) : (
          <Quiet key={item.key} item={item} />
        ),
      )}
    </PlacedRow>
  )
}

function Quiet({ item }: { item: RowSymbol }) {
  const colors = usePlayerColors()
  const { ground } = usePlayerSpot()
  const filled = item.ad ? AD_COLOR : item.lit ? colors.tint : undefined
  const color = item.ad ? ON_AD : item.lit ? ground : colors.tint
  return (
    <PlayerButton
      label={item.label}
      onPress={item.onPress}
      width={item.ad ? AD_BOX : BUTTON.touch + 4}
      height={ROW.last}
      disc={item.ad ? 0 : LIT}
      selected={item.lit}
      haptic={item.lit === undefined ? "tap" : "pick"}
    >
      <View
        className="flex-row items-center justify-center gap-1.5 rounded-full"
        style={{
          minWidth: LIT,
          height: item.ad ? AD_HIGH : LIT,
          paddingHorizontal: item.ad ? 11 : 0,
          backgroundColor: filled,
        }}
      >
        <SFIcon
          name={item.symbol}
          size={item.ad ? 13 : (item.size ?? 20)}
          color={color}
          fallback={item.fallback}
        />
        {item.ad ? (
          <Text
            variant="pill"
            style={{ color }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.15}
          >
            {item.ad}
          </Text>
        ) : null}
      </View>
    </PlayerButton>
  )
}
