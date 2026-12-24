// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useEffect, useState } from "react"
import { View } from "react-native"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Text } from "@/components/ui/text"
import { DEFAULT_BACKUP_REPO } from "@/modules/podcasts/githubBackup"
import {
  clearBackup,
  loadBackup,
  saveBackup,
} from "@/modules/podcasts/githubBackupSync"

/**
 * The "GitHub backup" box of the Ad skipping results page: the private repository and the token
 * with which the phone reads the marks the GitHub job made while the Mac was closed. The token is
 * kept in the keychain and never shown again.
 */
export function GitHubBackupSetup() {
  const [connected, setConnected] = useState<string | null>(null)
  const [repo, setRepo] = useState(DEFAULT_BACKUP_REPO)
  const [token, setToken] = useState("")
  const [note, setNote] = useState("")

  useEffect(() => {
    loadBackup().then(
      (saved) => setConnected(saved?.repo ?? null),
      () => setConnected(null),
    )
  }, [])

  async function save() {
    if (await saveBackup(repo, token)) {
      setConnected(repo.trim())
      setToken("")
      setNote("")
    } else {
      setNote("Type the repository as owner/name and paste the token.")
    }
  }

  async function disconnect() {
    await clearBackup()
    setConnected(null)
  }

  return (
    <View className="bg-secondary rounded-3xl p-4">
      {connected !== null ? (
        <>
          <Text className="font-semibold">Reading {connected}</Text>
          <Text className="text-muted-foreground pt-1 text-sm">
            When your Mac is closed, the marks GitHub made are used here.
          </Text>
          <Button
            variant="ghost"
            className="mt-2 self-start"
            onPress={disconnect}
          >
            <Text>Disconnect</Text>
          </Button>
        </>
      ) : (
        <>
          <Text className="text-muted-foreground pb-2 text-sm">
            While your Mac is closed, a GitHub job can mark new episodes. Paste
            the token that reads its private repository.
          </Text>
          <Input
            // A second line when the words are large. On one line the name's end was missing.
            multiline
            submitBehavior="blurAndSubmit"
            className="py-2.5"
            value={repo}
            onChangeText={setRepo}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Backup repository"
          />
          <Input
            className="mt-2 py-2.5"
            value={token}
            onChangeText={setToken}
            placeholder="Token"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Backup token"
          />
          {note ? (
            <Text className="text-destructive pt-2 text-sm">{note}</Text>
          ) : null}
          <Button className="mt-3 self-start" onPress={save}>
            <Text>Connect</Text>
          </Button>
        </>
      )}
    </View>
  )
}
