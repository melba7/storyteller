import * as SecureStore from "expo-secure-store"

import { type Token } from "@/apiModels"
import { createServer, getServer, updateServer } from "@/database/servers"
import { serverAt, serverMovedTo } from "@/lofi/serverMove" // LOFI-FORK
import { type UUID, randomUUID } from "@/uuid"

type Props = {
  serverUrl: string
  sessionToken: Token
  username: string
  serverUuid?: UUID
}

export async function saveServerSession({
  serverUrl,
  sessionToken,
  username,
  serverUuid,
}: Props) {
  let uuid!: UUID
  if (!serverUuid) {
    // LOFI-FORK: with a "/" at its end the same address made a second server, and so did a new one
    const existingServer =
      (await serverAt(serverUrl)) ?? (await serverMovedTo(serverUrl, username))
    uuid =
      existingServer?.uuid ??
      (
        await createServer({
          uuid: randomUUID(),
          baseUrl: serverUrl,
        })
      ).uuid
  } else {
    uuid = serverUuid
  }

  // LOFI-FORK: the sign-in page takes whoever Safari knows, but the books here are one reader's
  const { username: reader } = await getServer(uuid)
  if (reader && reader !== username)
    throw new Error(
      `You signed in as “${username}”, but the books on this phone are “${reader}”’s. To change the reader, log out of this server in the app first.`,
    )

  await SecureStore.setItemAsync(
    `server.${uuid}.token`,
    sessionToken.access_token,
    { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK },
  )

  // LOFI-FORK: signing in again also takes the address that the server has moved to
  await updateServer(uuid, { username, baseUrl: serverUrl })

  return uuid
}
