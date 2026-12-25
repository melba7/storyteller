// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CloudOff, SearchX, WifiOff } from "lucide-react-native"
import { View } from "react-native"

import { WordButton } from "@/apple-look/Buttons"
import { Text } from "@/components/ui/text"

import { EmptyState } from "./EmptyState"
import { ResultsSkeleton, Sides } from "./ResultRow"
import { useOffline } from "./useConnection"

/** Results while they are looked for, at the sides of their page or half. */
export function SearchPart({ rows, first }: { rows: number; first: boolean }) {
  return (
    <Sides>
      <ResultsSkeleton rows={rows} first={first} />
    </Sides>
  )
}

/** A part of the answer is missing, said beside what was found. */
export function SearchNote({
  problem,
  onRetry,
}: {
  problem: string
  onRetry: () => void
}) {
  const offline = useOffline()
  return (
    <Sides>
      <View className="flex-row flex-wrap items-center gap-x-3 pt-3">
        <Text
          variant="caption"
          className="text-muted-foreground shrink"
          accessibilityRole="alert"
        >
          {offline
            ? "You're offline. Only your own shows were searched."
            : problem}
        </Text>
        <WordButton
          label="Try Again"
          accessibilityLabel="Try Again"
          onPress={onRetry}
        />
      </View>
    </Sides>
  )
}

/** A search that did not work, or could not without a connection. */
export function SearchFailed({
  problem,
  onRetry,
  onTranscripts,
}: {
  problem: string
  onRetry: () => void
  /** The other part, which works without a connection. */
  onTranscripts?: () => void
}) {
  const offline = useOffline()
  return offline && onTranscripts ? (
    <EmptyState
      icon={WifiOff}
      title="You're offline"
      body="Apple's podcasts can't be searched now, and nothing in your own shows matches. What was said in saved episodes can still be searched."
      action={{ label: "Search Transcripts", onPress: onTranscripts }}
    />
  ) : (
    <EmptyState
      icon={CloudOff}
      tone="error"
      title="Search didn't work"
      body={problem}
      action={{ label: "Try Again", onPress: onRetry }}
    />
  )
}

/** Nothing was found. `shows` is true when there are shows, and only the episodes are missing. */
export function SearchNothing({
  shows,
  onTranscripts,
}: {
  shows: boolean
  onTranscripts: () => void
}) {
  return (
    <EmptyState
      icon={SearchX}
      title={shows ? "No episodes found" : "No podcasts found"}
      body={
        shows
          ? "There are shows with these words, but no episodes."
          : "Try fewer words, or paste the show's link."
      }
      action={{ label: "Search Transcripts", onPress: onTranscripts }}
    />
  )
}
