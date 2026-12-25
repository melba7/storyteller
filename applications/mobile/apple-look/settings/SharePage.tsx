// LOFI-FORK: Profile's page Import and Export: your shows to and from other apps (see FORK.md).
import { Download, Upload } from "lucide-react-native"
import { useState } from "react"
import { Alert, View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import {
  describeStatus,
  useAppleSyncStatus,
} from "@/modules/podcasts/appleStatus"
import { readableError } from "@/modules/podcasts/nativeError"
import { exportOpmlFile, importOpmlFile } from "@/modules/podcasts/opmlFiles"
import { progressLine } from "@/modules/podcasts/opmlImport"

import { SettingsPage } from "./SettingsPage"
import { importResult } from "./importResult"
import { ActionRow, FactRow } from "./rows"

export function SharePage() {
  const status = useAppleSyncStatus()
  const problem = !status.reading && status.problem !== null
  return (
    <SettingsPage title="Import and Export">
      <OpmlGroup />
      <GroupedSection
        title="Apple Podcasts"
        footer="The shows you follow in Apple Podcasts come here through your Mac."
      >
        <FactRow
          title="Follow List"
          line={
            <Text
              variant="second"
              className={problem ? "text-destructive" : "text-muted-foreground"}
            >
              {describeStatus(status, Date.now())}
            </Text>
          }
        />
      </GroupedSection>
    </SettingsPage>
  )
}

/** Your shows as an OPML file, which the other podcast apps can read. */
function OpmlGroup() {
  const [progress, setProgress] = useState<string | null>(null)
  const [result, setResult] = useState<string | null>(null)

  async function importShows() {
    setResult(null)
    setProgress("Reading the file")
    try {
      const outcome = await importOpmlFile((done, total) =>
        setProgress(progressLine(done, total)),
      )
      if (outcome.kind !== "cancelled") setResult(importResult(outcome.summary))
    } catch (cause) {
      setResult(readableError(cause))
    } finally {
      setProgress(null)
    }
  }

  async function exportShows() {
    setResult(null)
    try {
      if ((await exportOpmlFile()) === 0) {
        Alert.alert("Nothing to export", "You don't follow any shows yet.")
      }
    } catch (cause) {
      Alert.alert("Couldn't export your shows", readableError(cause))
    }
  }

  const busy = progress !== null
  return (
    <GroupedSection
      title="Your Shows as a File"
      footer="An OPML file moves your shows to or from another podcast app."
    >
      <ActionRow
        title="Import Shows"
        label="Import shows from an OPML file"
        symbol={{ name: "square.and.arrow.down", fallback: Download }}
        line={progress ?? undefined}
        busy={busy}
        onPress={() => void importShows()}
      />
      <ActionRow
        title="Export Shows"
        label="Export your shows as an OPML file"
        symbol={{ name: "square.and.arrow.up", fallback: Upload }}
        disabled={busy}
        onPress={() => void exportShows()}
      />
      {result === null ? null : (
        <View className="px-5 py-3" accessibilityLiveRegion="polite">
          <Text variant="second">{result}</Text>
        </View>
      )}
    </GroupedSection>
  )
}
