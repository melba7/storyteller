// LOFI-FORK: Profile's page Your Files: audio from the Files app (see FORK.md).
import { FolderPlus } from "lucide-react-native"

import { LOCAL_SHOW_ID } from "@/modules/podcasts/localFiles"
import { showHref } from "@/modules/podcasts/routes"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { addAudioFiles } from "@/podcasts/addAudioFiles"
import { useEpisodes } from "@/podcasts/hooks"

import { GroupedSection } from "../GroupedList"
import { SettingsPage } from "./SettingsPage"
import { ActionRow, LinkRow } from "./rows"
import { useLeaveSheet } from "./useLeaveSheet"

/** "3 files", for the row that leads to them. */
export function filesValue(count: number | undefined): string | undefined {
  if (count === undefined) return undefined
  return count === 0 ? "None" : `${count} ${count === 1 ? "File" : "Files"}`
}

export function FilesPage() {
  const leave = useLeaveSheet()
  const count = useEpisodes(LOCAL_SHOW_ID).data?.length ?? 0
  return (
    <SettingsPage title="Your Files">
      <GroupedSection footer="Audio from the Files app plays offline, goes in Up Next and gets a transcript, like a download.">
        {count > 0 ? (
          <LinkRow
            title="Show Your Files"
            value={String(count)}
            onPress={() =>
              leave(showHref(lastTabSegments(), LOCAL_SHOW_ID))
            }
          />
        ) : null}
        <ActionRow
          title="Add Audio Files"
          label="Add audio files from the Files app"
          symbol={{ name: "folder.badge.plus", fallback: FolderPlus }}
          onPress={() => void addAudioFiles()}
        />
      </GroupedSection>
    </SettingsPage>
  )
}
