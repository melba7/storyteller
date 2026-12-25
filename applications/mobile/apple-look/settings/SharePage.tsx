// LOFI-FORK: the Settings page Import and Export: audio of one's own, and one's shows to and from
// other apps (see FORK.md).
import { Download, FolderPlus, Upload } from "lucide-react-native"
import { useState } from "react"
import { Alert, View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import {
  NOT_LINKED,
  describeStatus,
  useAppleSyncStatus,
} from "@/modules/podcasts/appleStatus"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { LOCAL_SHOW_ID } from "@/modules/podcasts/localFiles"
import { readableError } from "@/modules/podcasts/nativeError"
import { exportOpmlFile, importOpmlFile } from "@/modules/podcasts/opmlFiles"
import { progressLine } from "@/modules/podcasts/opmlImport"
import { showHref } from "@/modules/podcasts/routes"
import { addAudioFiles } from "@/podcasts/addAudioFiles"
import { useEpisodes } from "@/podcasts/hooks"

import { SettingsPage } from "./SettingsPage"
import { importResult } from "./importResult"
import { ActionRow, FactRow, LinkRow } from "./rows"
import { useLeaveSheet } from "./useLeaveSheet"

export function SharePage() {
  return (
    <SettingsPage title="Import and Export">
      <FilesGroup />
      <OpmlGroup />
      <AppleGroup />
    </SettingsPage>
  )
}

/** Audio from the Files app, which the app keeps as a show of its own. */
function FilesGroup() {
  const leave = useLeaveSheet()
  const count = useEpisodes(LOCAL_SHOW_ID).data?.length ?? 0
  return (
    <GroupedSection
      title="Your Files"
      footer="Audio from the Files app plays like a downloaded episode, with a transcript."
    >
      {count > 0 ? (
        <LinkRow
          title="Show Your Files"
          value={String(count)}
          onPress={() => leave(showHref(lastTabSegments(), LOCAL_SHOW_ID))}
        />
      ) : null}
      <ActionRow
        title="Add Audio Files"
        label="Add audio files from the Files app"
        symbol={{ name: "folder.badge.plus", fallback: FolderPlus }}
        onPress={() => void addAudioFiles()}
      />
    </GroupedSection>
  )
}

/** The shows one follows in Apple Podcasts, which the Mac writes into the linked folder. */
function AppleGroup() {
  const status = useAppleSyncStatus()
  // A folder that was never linked is nothing that went wrong.
  const problem =
    !status.reading && status.problem !== null && status.problem !== NOT_LINKED
  return (
    <GroupedSection
      title="Apple Podcasts"
      footer="The shows you follow in Apple Podcasts come here through your Mac."
    >
      <FactRow
        title="Follow List"
        line={
          <Text
            variant="caption"
            className={problem ? "text-destructive" : "text-muted-foreground"}
          >
            {describeStatus(status, Date.now())}
          </Text>
        }
      />
    </GroupedSection>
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
        Alert.alert("Nothing to Export", "You don’t follow any shows yet.")
      }
    } catch (cause) {
      Alert.alert("Your Shows Couldn’t Be Exported", readableError(cause))
    }
  }

  const busy = progress !== null
  return (
    <GroupedSection
      title="Your Shows"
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
