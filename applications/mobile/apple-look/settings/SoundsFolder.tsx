// LOFI-FORK: the folder the sounds, scores and teaching files come from (see FORK.md).
import { useRouter } from "expo-router"
import { FolderInput, FolderSync } from "lucide-react-native"
import { useState } from "react"
import { Alert, View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import { type LofiAtmosphere } from "@/lofi/useLofiAtmosphere"
import { type LofiStatus } from "@/modules/lofi-score"
import {
  atmosphereSourceLabel,
  copyingLabel,
  linkedFolderLabel,
} from "@/modules/lofi-score/status"
import { NOTHING_MOVED, exchangeDetail } from "@/modules/podcasts/macExchange"
import { useExchange } from "@/modules/podcasts/macExchangeStore"
import { pushOnce } from "@/modules/podcasts/routes"

import { importedWords, syncedWords } from "./folderWords"
import { ACCOUNT_CREDITS_HREF } from "./places"
import { ActionRow, FactRow, LinkRow } from "./rows"

const words = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

export function SoundsFolder({
  atmosphere,
  status,
}: {
  atmosphere: LofiAtmosphere
  status: LofiStatus
}) {
  const router = useRouter()
  const exchange = useExchange()
  const [working, setWorking] = useState<"import" | "sync" | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const linked = status.folder.linkedFolder
  // The copy runs in the app, not in this page: coming back while it is still going shows its
  // count again.
  const copying = linked ? copyingLabel(linked) : null
  const busy = working !== null || !!linked?.syncing

  async function run(
    what: "import" | "sync",
    work: () => Promise<string | null>,
  ) {
    setWorking(what)
    setMessage(null)
    try {
      setMessage(await work())
    } catch (error) {
      setMessage(words(error))
    } finally {
      setWorking(null)
    }
  }

  function confirmRemove() {
    Alert.alert(
      "Remove imported sounds?",
      "The sounds copied to this phone are deleted and the linked folder is forgotten. Picking the folder again copies them back.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => void atmosphere.removeImportedSounds(),
        },
      ],
    )
  }

  return (
    <>
      <GroupedSection
        title="Sounds Folder"
        footer={
          linked
            ? "New sounds, book scores and tracks in this folder are copied by themselves when the app opens."
            : "Pick the folder your Mac scores into, for example from iCloud Drive. New sounds and scores then arrive by themselves."
        }
      >
        <FactRow
          title={linked ? `“${linked.name}”` : "No Folder Linked"}
          line={
            <Lines
              all={[
                linked
                  ? linkedFolderLabel(linked).replace(/^.*?”\. ?/, "")
                  : "",
                atmosphereSourceLabel(status.atmosphere),
                status.atmosphere.edition === "personal"
                  ? "This build may also play recordings that are for personal use only."
                  : "",
              ]}
            />
          }
        />
        <ActionRow
          title={linked ? "Pick a Different Folder" : "Import a Sounds Folder"}
          symbol={{ name: "folder", fallback: FolderInput }}
          line={working === "import" ? (copying ?? "Importing…") : undefined}
          busy={working === "import"}
          disabled={busy}
          onPress={() =>
            void run("import", async () => {
              const summary = await atmosphere.importSoundsFolder()
              return summary && importedWords(summary)
            })
          }
        />
        {linked ? (
          <ActionRow
            title="Check for New Files Now"
            symbol={{
              name: "arrow.triangle.2.circlepath",
              fallback: FolderSync,
            }}
            line={
              working !== "import" && (working === "sync" || copying)
                ? (copying ?? "Checking…")
                : undefined
            }
            busy={working === "sync" || (working === null && busy)}
            disabled={busy}
            onPress={() =>
              void run("sync", async () => {
                const summary = await atmosphere.syncSoundsFolder()
                return summary && syncedWords(summary)
              })
            }
          />
        ) : null}
        {message || status.lastError ? (
          <View className="px-5 py-3" accessibilityLiveRegion="polite">
            {message ? <Text variant="second">{message}</Text> : null}
            {status.lastError ? (
              <Text variant="second" className="text-destructive">
                Last problem: {status.lastError}
              </Text>
            ) : null}
          </View>
        ) : null}
      </GroupedSection>
      <GroupedSection title="Your Mac">
        <FactRow
          title="Last Exchange with Your Mac"
          line={
            exchange === null
              ? NOTHING_MOVED
              : exchangeDetail(exchange, Date.now())
          }
        />
      </GroupedSection>
      <GroupedSection>
        {status.atmosphere.source === "imported" ||
        status.atmosphere.source === "mixed" ? (
          <LinkRow
            title="Sound Credits"
            onPress={() => pushOnce(router, ACCOUNT_CREDITS_HREF)}
          />
        ) : null}
        {linked ? (
          <ActionRow
            title="Stop Keeping It Up to Date"
            label="Stop keeping the sounds folder up to date"
            disabled={busy}
            onPress={() => void atmosphere.unlinkSoundsFolder()}
          />
        ) : null}
        {status.folder.imported ? (
          <ActionRow
            title="Remove Imported Sounds"
            destructive
            disabled={busy}
            onPress={confirmRemove}
          />
        ) : null}
      </GroupedSection>
    </>
  )
}

/** A few short sentences under each other, without the empty ones. */
function Lines({ all }: { all: string[] }) {
  return all.filter((line) => line !== "").join("\n")
}
