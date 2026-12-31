// LOFI-FORK: the Settings page Import and Export: audio of one's own, and one's shows to and from
// other apps (see FORK.md).
import { useRouter } from "expo-router"
import { Download, FolderPlus, Upload } from "lucide-react-native"
import { useState } from "react"
import { Alert, View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import {
  NOT_LINKED,
  OWN_SHOWS,
  describeStatus,
  useAppleSyncStatus,
} from "@/modules/podcasts/appleStatus"
import { syncApplePodcasts } from "@/modules/podcasts/appleSync"
import { folderPodcastsFooter } from "@/modules/podcasts/folderShare"
import { useFolderPodcasts } from "@/modules/podcasts/folderShareStore"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { LOCAL_SHOW_ID } from "@/modules/podcasts/localFiles"
import { readableError } from "@/modules/podcasts/nativeError"
import { exportOpmlFile, importOpmlFile } from "@/modules/podcasts/opmlFiles"
import { progressLine } from "@/modules/podcasts/opmlImport"
import { pushOnce, showHref } from "@/modules/podcasts/routes"
import { addAudioFiles } from "@/podcasts/addAudioFiles"
import { useEpisodes } from "@/podcasts/hooks"

import { SettingsPage } from "./SettingsPage"
import { importResult } from "./importResult"
import { ACCOUNT_SOUNDS_HREF } from "./places"
import { ActionRow, FactRow, LinkRow, SwitchRow } from "./rows"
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
  const router = useRouter()
  const status = useAppleSyncStatus()
  const folder = useFolderPodcasts()
  const problem =
    !status.reading && status.problem !== null && status.problem !== OWN_SHOWS
  const line = describeStatus(status, Date.now())
  return (
    <GroupedSection
      title="Apple Podcasts"
      footer={
        folder
          ? folderPodcastsFooter(folder.owner, folder.on)
          : "The shows you follow in Apple Podcasts come here through your Mac."
      }
    >
      {folder ? (
        <SwitchRow
          title="Follow List From the Mac"
          on={folder.on}
          onChange={(on) =>
            void folder.setOn(on).then(() => syncApplePodcasts())
          }
        />
      ) : null}
      {problem && status.problem === NOT_LINKED ? (
        // Nothing went wrong: it only needs the folder, which the page Sounds asks for.
        <LinkRow
          title="Follow List"
          line={line}
          onPress={() => pushOnce(router, ACCOUNT_SOUNDS_HREF)}
        />
      ) : (
        <FactRow
          title="Follow List"
          line={
            <Text
              variant="caption"
              className={problem ? "text-destructive" : "text-muted-foreground"}
            >
              {line}
            </Text>
          }
        />
      )}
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
