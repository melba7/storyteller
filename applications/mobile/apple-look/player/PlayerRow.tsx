// LOFI-FORK: the last row of both players, three to five quiet symbols (see FORK.md).
import { type LucideIcon } from "lucide-react-native"
import { type ReactNode } from "react"
import { View } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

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
  /** Filled in amber: an ad is being played. */
  ad?: boolean
  /** Points. The symbols are of different heights at one size. */
  size?: number
}

/** Something that brings its own button, such as AirPlay. */
export interface RowNode {
  key: string
  node: ReactNode
}

const LIT = 38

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
          <View key={item.key}>{item.node}</View>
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
  const filled = item.ad ? AD_COLOR : item.lit ? colors.tint : null
  const color = item.ad ? ON_AD : item.lit ? ground : colors.tint
  return (
    <PlayerButton
      label={item.label}
      onPress={item.onPress}
      width={48}
      height={ROW.last}
      disc={LIT}
      selected={item.lit}
      haptic={item.lit === undefined ? "tap" : "pick"}
    >
      <View
        className="items-center justify-center rounded-full"
        style={{
          width: LIT,
          height: LIT,
          ...(filled === null ? {} : { backgroundColor: filled }),
        }}
      >
        <SFIcon
          name={item.symbol}
          size={item.size ?? 20}
          color={color}
          fallback={item.fallback}
        />
      </View>
    </PlayerButton>
  )
}
