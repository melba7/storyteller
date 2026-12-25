// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Podcast } from "lucide-react-native"
import { ScrollView } from "react-native"

import { EmptyState } from "./EmptyState"
import { ScreenBar } from "./ScreenBar"

/** Every show of one publisher (see docs/POLISH-DESIGN.md). */
export function PublisherPage({ name }: { name: string }) {
  return (
    <>
      <ScrollView
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
      >
        <EmptyState
          icon={Podcast}
          title="No Shows"
          body="This publisher has no shows here."
        />
      </ScrollView>
      <ScreenBar large title={name} />
    </>
  )
}
