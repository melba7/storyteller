// LOFI-FORK: the GitHub backup of the Mac's ad finding (see FORK.md).
import { useEffect, useState } from "react"
import { Alert, View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import {
  DEFAULT_BACKUP_REPO,
  backupRepo,
} from "@/modules/podcasts/githubBackup"
import {
  clearBackup,
  loadBackup,
  saveBackup,
} from "@/modules/podcasts/githubBackupSync"

import { FieldRow } from "./FieldRow"
import { SettingsPage } from "./SettingsPage"
import { PagePill } from "./SignInButtons"
import { ActionRow, FactRow } from "./rows"

const WHAT_FOR =
  "While your Mac is closed, a GitHub job can mark the ads in new episodes. The phone reads them from its private repository."

/**
 * The private repository and the token with which the phone reads the marks the GitHub job made
 * while the Mac was closed. The token is kept in the keychain and never shown again.
 */
export function BackupPage() {
  // Undefined until the keychain has answered, null when nothing is set up.
  const [connected, setConnected] = useState<string | null | undefined>()

  useEffect(() => {
    let live = true
    loadBackup().then(
      (saved) => {
        if (live) setConnected(saved?.repo ?? null)
      },
      () => {
        if (live) setConnected(null)
      },
    )
    return () => {
      live = false
    }
  }, [])

  return (
    <SettingsPage title="GitHub Backup" form>
      {connected ? (
        <GroupedSection footer={WHAT_FOR}>
          <FactRow title="Reading" line={connected} />
          <ActionRow
            title="Disconnect"
            destructive
            onPress={() => askToDisconnect(() => setConnected(null))}
          />
        </GroupedSection>
      ) : connected === null ? (
        <BackupForm onSaved={setConnected} />
      ) : null}
    </SettingsPage>
  )
}

/** The token is gone with it, and GitHub shows a token only once. */
function askToDisconnect(onDone: () => void) {
  Alert.alert(
    "Disconnect GitHub?",
    "The phone forgets the repository and its token. To connect again you need a token once more.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Disconnect",
        style: "destructive",
        onPress: () => void clearBackup().then(onDone),
      },
    ],
  )
}

function BackupForm({ onSaved }: { onSaved: (repo: string) => void }) {
  const [repo, setRepo] = useState(DEFAULT_BACKUP_REPO)
  const [token, setToken] = useState("")
  const [asked, setAsked] = useState(false)
  const badRepo = backupRepo(repo) === null
  const badToken = token.trim() === ""

  async function save() {
    setAsked(true)
    if (await saveBackup(repo, token)) onSaved(repo.trim())
  }

  return (
    <>
      <GroupedSection title="Repository" footer={WHAT_FOR}>
        <FieldRow
          label="Backup repository"
          value={repo}
          problem={asked && badRepo ? "Type it as owner/name." : null}
          // A second line when the words are large. On one line the name's end was missing.
          multiline
          submitBehavior="blurAndSubmit"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setRepo}
        />
      </GroupedSection>
      <GroupedSection
        title="Token"
        footer="It is kept in the phone’s keychain and never shown again."
      >
        <FieldRow
          label="Backup token"
          placeholder="Paste the token here"
          value={token}
          problem={asked && badToken ? "The token is missing." : null}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setToken}
        />
      </GroupedSection>
      <View className="pt-6">
        <PagePill label="Connect" onPress={() => void save()} />
      </View>
    </>
  )
}
