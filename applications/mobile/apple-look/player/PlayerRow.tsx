// LOFI-FORK: the last row of both players, three to five quiet symbols (see FORK.md).
import { type LucideIcon } from "lucide-react-native"
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { BUTTON } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"
import { tap } from "@/podcasts/haptics"

import { PlayerButton } from "./PlayerButton"
import { usePlayerColors, usePlayerSpot } from "./PlayerGround"
import { PlacedRow } from "./PlayerTransport"
import { AD_COLOR, ON_AD, quietFill } from "./playerColors"
import { ROW, SKIP_AD, lastRowPlaces, wordsRoom } from "./playerPlan"

export interface RowSymbol {
  key: string
  symbol: SFSymbol
  fallback: LucideIcon
  /** What VoiceOver reads. */
  label: string
  onPress: () => void
  /** Its panel is open: a filled circle with the symbol in the ground's colour. */
  lit?: boolean
  testID?: string
}

/** Skip Ad: no symbol says it, because the one for it means "next" everywhere on an iPhone. */
export interface RowWords {
  key: string
  words: string
  /** What VoiceOver reads. */
  label: string
  onPress: () => void
  /** Filled in amber: an ad is being played. */
  amber: boolean
}

/** Something that brings its own button, such as AirPlay. */
export interface RowNode {
  key: string
  node: ReactNode
}

/** The size of its symbols, which are semibold. */
export const ROW_SYMBOL = 20
/** The circle behind a symbol whose panel is open. */
export const LIT = 38

/** The outer ones stand under the speed and the sleep timer. */
export function PlayerRow({
  items,
}: {
  items: readonly (RowSymbol | RowWords | RowNode)[]
}) {
  const { width } = usePlayerSpot()
  return (
    <PlacedRow places={lastRowPlaces(width, items.length)} height={ROW.last}>
      {items.map((item) =>
        "node" in item ? (
          <View key={item.key} className="w-12 items-center">
            {item.node}
          </View>
        ) : "words" in item ? (
          <Worded
            key={item.key}
            item={item}
            width={wordsRoom(width, items.length)}
          />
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
  return (
    <PlayerButton
      label={item.label}
      onPress={item.onPress}
      width={BUTTON.touch + 4}
      height={ROW.last}
      disc={LIT}
      selected={item.lit}
      testID={item.testID}
      haptic={item.lit === undefined ? "tap" : "pick"}
    >
      <View
        className="items-center justify-center rounded-full"
        style={{
          width: LIT,
          height: LIT,
          backgroundColor: item.lit ? colors.tint : undefined,
        }}
      >
        <SFIcon
          name={item.symbol}
          size={ROW_SYMBOL}
          weight="semibold"
          color={item.lit ? ground : colors.tint}
          fallback={item.fallback}
        />
      </View>
    </PlayerButton>
  )
}

/** The words in a capsule: quiet, or amber. The capsule keeps its size and its place. */
function Worded({ item, width }: { item: RowWords; width: number }) {
  const colors = usePlayerColors()
  return (
    <Pressable
      className="items-center justify-center active:opacity-60"
      style={{ width, height: ROW.last }}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      onPress={() => {
        tap()
        item.onPress()
      }}
    >
      <View
        className="justify-center rounded-full px-[11px]"
        style={{
          height: SKIP_AD.height,
          backgroundColor: item.amber ? AD_COLOR : quietFill(colors),
        }}
      >
        <Text
          variant="pill"
          style={{ color: item.amber ? ON_AD : colors.quiet }}
          numberOfLines={1}
          maxFontSizeMultiplier={1.15}
        >
          {item.words}
        </Text>
      </View>
    </Pressable>
  )
}
