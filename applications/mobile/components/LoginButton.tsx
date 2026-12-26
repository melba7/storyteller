import * as Linking from "expo-linking"
import { useRouter } from "expo-router"
import * as WebBrowser from "expo-web-browser"
import { jwtDecode } from "jwt-decode"
import { type ComponentType } from "react" // LOFI-FORK

import { type Token } from "@/apiModels"
import { saveServerSession } from "@/auth/saveServerSession"
import { describeError } from "@/describeError" // LOFI-FORK
import { newestAddress } from "@/lofi/serverMove" // LOFI-FORK
import { logger } from "@/logger"
import { useAppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"
import { type UUID } from "@/uuid"

import { Button } from "./ui/button"
import { Text } from "./ui/text"

interface Props {
  serverUrl: string
  serverUuid?: UUID
  // LOFI-FORK: the account sheet draws it its own way, says itself what went wrong, and stays open
  as?: ComponentType<{ onPress: () => Promise<void> }> | undefined
  onError?: (message: string) => void
  onDone?: () => void
}

export function LoginButton({ serverUrl, serverUuid, ...own }: Props) {
  const router = useRouter()
  const dispatch = useAppDispatch()
  // LOFI-FORK
  const Press = (own.as ?? Button) as typeof Button
  const alert = own.onError ?? globalThis.alert
  return (
    <Press
      accessibilityLabel="Log in to server"
      size="flex"
      onPress={async () => {
        // LOFI-FORK: with no address, or half of one, nothing happened at all
        if (!/^https?:\/\/[^/]/i.test(serverUrl.trim())) {
          alert(
            "Enter your server’s full address, starting with http:// or https://.",
          )
          return
        }
        // LOFI-FORK: what is sent to an address that points to another one gets lost on the way
        const address = await newestAddress(serverUrl.trim())
        const redirectUrl = Linking.createURL("settings")
        const tokenUrl = new URL("/api/v2/token/app", address)
        const result = await WebBrowser.openAuthSessionAsync(
          tokenUrl.toString(),
          redirectUrl,
        )

        // LOFI-FORK: closing the sign-in page is not a failure
        if (result.type === "cancel" || result.type === "dismiss") return

        if (result.type !== "success") {
          const errorMessage = `Failed to log in: Auth session result - ${result.type}`
          logger.error(errorMessage)
          alert(errorMessage)
          return
        }

        const token = Linking.parse(result.url).queryParams?.["token"] as
          | string
          | undefined

        if (!token) {
          const errorMessage = `Failed to log in: Server did not return an auth token`
          logger.error(errorMessage)
          alert(errorMessage)
          return
        }

        const decoded = jwtDecode(token)
        const username = decoded.sub
        if (!username) {
          const errorMessage = `Failed to log in: Auth token is missing username`
          logger.error(errorMessage)
          alert(errorMessage)
          return
        }

        const response = await fetch(tokenUrl, {
          method: "POST",
          body: JSON.stringify({ token }),
        })

        if (!response.ok) {
          const errorMessage = `Failed to log in: ${response.status} - ${await response.text()}`
          logger.error(errorMessage)
          alert(errorMessage)
          return
        }

        const sessionToken = (await response.json()) as Token

        // LOFI-FORK: another reader than the one whose books are on the phone is refused
        try {
          await saveServerSession({
            serverUrl: address,
            sessionToken,
            username,
            ...(serverUuid ? { serverUuid } : {}),
          })
        } catch (error) {
          alert(describeError(error))
          return
        }

        dispatch(localApi.util.invalidateTags(["Servers"]))

        if (own.onDone) return own.onDone() // LOFI-FORK
        router.replace("settings")
      }}
    >
      <Text>Login</Text>
    </Press>
  )
}
