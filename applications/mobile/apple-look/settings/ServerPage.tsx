// LOFI-FORK: Profile's page Book Server: where the books come from and who is signed in (see
// FORK.md).
import { Link, useRouter } from "expo-router"
import { Plus, Server as ServerIcon } from "lucide-react-native"
import { useState } from "react"
import { Alert, View } from "react-native"

import { LoginButton } from "@/components/LoginButton"
import { Text } from "@/components/ui/text"
import { useRefusedServers } from "@/lofi/refusedServers"
import { pushOnce } from "@/modules/podcasts/routes"
import { EmptyState } from "@/podcasts/EmptyState"
import {
  useDeleteServerMutation,
  useListServersQuery,
} from "@/store/localApi"

import { GroupedRow, GroupedSection } from "../GroupedList"
import { SettingsPage } from "./SettingsPage"
import { SignInAgainRow, SignInRow } from "./SignInButtons"
import { ACCOUNT_ADD_SERVER_HREF } from "./places"
import { ActionRow, FactRow } from "./rows"

type Server = NonNullable<ReturnType<typeof useListServersQuery>["data"]>[number]

export function ServerPage() {
  const router = useRouter()
  const { data: servers } = useListServersQuery()
  const addServer = () => pushOnce(router, ACCOUNT_ADD_SERVER_HREF)
  return (
    <SettingsPage title="Book Server">
      {servers?.length === 0 ? (
        <EmptyState
          icon={ServerIcon}
          title="No Book Server Yet"
          body="Connect your Storyteller server to see your books here."
          action={{ label: "Add Server", onPress: addServer }}
        />
      ) : null}
      {servers?.map((server) => (
        <ServerGroup key={server.uuid} server={server} />
      ))}
      {servers?.length ? (
        <GroupedSection>
          <ActionRow
            title="Add Server"
            symbol={{ name: "plus", fallback: Plus }}
            onPress={addServer}
          />
        </GroupedSection>
      ) : null}
    </SettingsPage>
  )
}

/** One server: its address, who is signed in, and the way out. */
function ServerGroup({ server }: { server: Server }) {
  const [deleteServer] = useDeleteServerMutation()
  const refused = useRefusedServers().some(({ uuid }) => uuid === server.uuid)
  const [problem, setProblem] = useState<string | null>(null)
  const { origin, hostname } = new URL(server.baseUrl)
  const address = new URL("/", origin).toString()
  const signIn = {
    serverUrl: address,
    serverUuid: server.uuid,
    onError: setProblem,
    onDone: () => setProblem(null),
  }

  function confirmLogOut() {
    Alert.alert(
      `Log out of ${hostname}?`,
      "Its books leave this phone, except the ones you have downloaded, bookmarked or highlighted.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log Out",
          style: "destructive",
          onPress: () => void deleteServer({ uuid: server.uuid }),
        },
      ],
    )
  }

  return (
    <GroupedSection
      footer={
        problem ??
        (refused ? undefined : "Your books, places and highlights come from here.")
      }
    >
      <Link href={address} asChild>
        <GroupedRow
          title="Address"
          value={hostname}
          hideChevron
          accessibilityLabel={`Address, ${hostname}. Opens in the browser`}
          onPress={() => {}}
        />
      </Link>
      {server.username ? (
        <FactRow title="Signed In As" value={server.username} />
      ) : null}
      {server.username && refused ? (
        <View className="px-4 pt-3">
          <Text variant="second" className="text-destructive">
            The server no longer knows this phone. Until you sign in again, no
            new books and covers arrive.
          </Text>
        </View>
      ) : null}
      {server.username ? (
        refused ? (
          <LoginButton {...signIn} as={SignInAgainRow} />
        ) : null
      ) : (
        <LoginButton {...signIn} as={SignInRow} />
      )}
      {server.username ? (
        <ActionRow
          title="Log Out"
          label={`Log out of ${hostname}`}
          destructive
          onPress={confirmLogOut}
        />
      ) : null}
    </GroupedSection>
  )
}
