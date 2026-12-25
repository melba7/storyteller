// LOFI-FORK: who recorded the sounds (see FORK.md).
import { FileText } from "lucide-react-native"
import { useEffect, useState } from "react"
import { View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import { LofiScore } from "@/modules/lofi-score"
import { plainCredits } from "@/modules/lofi-score/status"
import { EmptyState } from "@/podcasts/EmptyState"

import { SettingsPage } from "./SettingsPage"

export function CreditsPage() {
  // Null until they are read, and "" when the folder came without any.
  const [credits, setCredits] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    Promise.resolve(LofiScore?.getAtmosphereCredits()).then(
      (text) => {
        if (live) setCredits(text ? plainCredits(text) : "")
      },
      () => {
        if (live) setCredits("")
      },
    )
    return () => {
      live = false
    }
  }, [])
  return (
    <SettingsPage title="Sound Credits">
      {credits === null ? null : credits === "" ? (
        <EmptyState
          icon={FileText}
          title="No Credits Here"
          body="The sounds folder came without a CREDITS.md file."
        />
      ) : (
        <GroupedSection>
          <View className="p-4">
            <Text variant="second" selectable>
              {credits}
            </Text>
          </View>
        </GroupedSection>
      )}
    </SettingsPage>
  )
}
