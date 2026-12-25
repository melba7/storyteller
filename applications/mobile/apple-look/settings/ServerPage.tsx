// LOFI-FORK: the Settings page Book Server: where the books come from and who is signed in (see
// FORK.md).
import { Link, useRouter } from "expo-router"
import { Plus, Server as ServerIcon } from "lucide-react-native"
import { useState } from "react"
import { Alert, View } from "react-native"

import { GroupedRow, GroupedSection } from "@/apple-look/GroupedList"
import { LoginButton } from "@/components/LoginButton"
import { Text } from "@/components/ui/text"
import { useRefusedServers } from "@/lofi/refusedServers"
import { pushOnce } from "@/modules/podcasts/routes"
import { EmptyState } from "@/podcasts/EmptyState"
import { useDeleteServerMutation, useListServersQuery } from "@/store/localApi"

import { SettingsPage } from "./SettingsPage"
import { SignInAgainPill, SignInPill } from "./SignInButtons"
import { ACCOUNT_ADD_SERVER_HREF } from "./places"
import { ActionRow, FactRow, Problem } from "./rows"

type Server = NonNullable<
  ReturnType<typeof useListServersQuery>["data"]
>[number]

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

/** One server: what is wrong with its sign-in, its address, who is signed in, and the way out. */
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
      `Log Out of ${hostname}?`,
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

  const signedOut = !server.username
  return (
    <>
      {signedOut || refused ? (
        <GroupedSection footer={problem ? <Problem>{problem}</Problem> : null}>
          <View className="gap-1.5 px-5 pt-5 pb-6">
            <Text variant="headline" className="text-center">
              {signedOut ? "You’re Not Signed In" : "Your Sign-In Has Ended"}
            </Text>
            <Text
              variant="second"
              className="text-muted-foreground pb-4 text-center"
            >
              {signedOut
                ? "Sign in to see your books and to keep your places."
                : "Sign in again to get new books and covers, and to keep your places."}
            </Text>
            <LoginButton
              {...signIn}
              as={signedOut ? SignInPill : SignInAgainPill}
            />
          </View>
        </GroupedSection>
      ) : null}
      <GroupedSection
        footer={
          signedOut || refused
            ? undefined
            : "Your books, places and highlights come from here."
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
        {signedOut ? null : (
          <FactRow title="Signed In As" value={server.username} />
        )}
        {signedOut ? null : (
          <ActionRow
            title="Log Out"
            label={`Log out of ${hostname}`}
            destructive
            onPress={confirmLogOut}
          />
        )}
      </GroupedSection>
    </>
  )
}
