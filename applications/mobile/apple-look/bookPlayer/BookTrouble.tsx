// LOFI-FORK: the Books player when it has nothing to play (see docs/POLISH-DESIGN.md, FORK.md).
import { BookX } from "lucide-react-native"
import { ScrollView } from "react-native"

import { lyingFold } from "@/apple-look/foldRules"
import { CloseButton } from "@/apple-look/player/PlayerBars"
import { PlayerStage } from "@/apple-look/player/PlayerStage"
import { type PlayerColors } from "@/apple-look/player/playerColors"
import { usePlayerPlan } from "@/apple-look/player/usePlayerPlan"
import { EmptyState } from "@/podcasts/EmptyState"

const PROBLEMS = {
  missing: {
    title: "Book Not Found",
    body: "It may have been removed from this phone.",
  },
  broken: {
    title: "This Book Didn’t Open",
    body: "Its files may be missing or damaged.",
  },
} as const

interface Way {
  label: string
  onPress: () => void
}

/**
 * What is wrong and the ways on, in the middle of the free room, as on every page that has nothing.
 * It stands on the player's own ground, with Close at its place.
 */
export function BookTrouble({
  problem,
  colors,
  ways,
  onClose,
}: {
  problem: keyof typeof PROBLEMS
  colors: PlayerColors
  /** The one in the capsule, and a plain word under it. What is gone has none: Close is there. */
  ways?: { action: Way; second?: Way }
  onClose: () => void
}) {
  const words = PROBLEMS[problem]
  const laid = usePlayerPlan({ colors, title: words.title, middle: false })
  const { insets, bent } = laid.window
  // Half folded and upright, a finger finds everything under the fold.
  const fold = bent ? lyingFold(laid.window) : null
  return (
    <PlayerStage
      testID="books-player"
      colors={colors}
      laid={laid}
      close={<CloseButton label="Close the player" onPress={onClose} />}
      onClose={onClose}
    >
      {/* It scrolls when the words are very large. */}
      <ScrollView
        className="absolute"
        style={{ ...insets, top: fold ?? insets.top }}
        contentContainerStyle={{ flexGrow: 1 }}
        contentInsetAdjustmentBehavior="never"
        alwaysBounceVertical={false}
      >
        <EmptyState icon={BookX} {...words} {...ways} colors={colors} />
      </ScrollView>
    </PlayerStage>
  )
}
