// LOFI-FORK: the servers that no longer take the phone's login (see FORK.md). readerFollow.ts loads
// this file for its listener.
//
// A login runs out after a month without the app, or when it is ended on the server. Every answer is
// a 401 then: no covers, no new books, and places and statuses stay on the phone. Nothing said so.
import { useSyncExternalStore } from "react"

import { type RootState } from "@/store/appState"
import { startAppListening } from "@/store/listeners/listenerMiddleware"
import { localApi, useListServersQuery } from "@/store/localApi"
import { serverApi } from "@/store/serverApi"
import { type UUID } from "@/uuid"

/** The servers that did not take the login when they were last asked for their books and answered. */
let refused: readonly UUID[] = []
const pages = new Set<() => void>()

function keep(servers: readonly UUID[]) {
  refused = servers
  for (const page of pages) page()
}

function subscribe(page: () => void) {
  pages.add(page)
  return () => {
    pages.delete(page)
  }
}

export function refusedServers(state: RootState) {
  const { data: servers = [] } = localApi.endpoints.listServers.select()(state)
  return servers.filter(({ uuid }) => refused.includes(uuid))
}

export function useRefusedServers() {
  const { data: servers = [] } = useListServersQuery()
  const uuids = useSyncExternalStore(subscribe, () => refused)
  return servers.filter(({ uuid }) => uuids.includes(uuid))
}

startAppListening({
  matcher: serverApi.endpoints.listBooks.matchRejected,
  effect: ({ meta, payload }) => {
    const { serverUuid } = meta.arg.originalArgs
    // Any other error, like no network, says nothing about the login.
    if (payload?.status === 401 && !refused.includes(serverUuid))
      keep([...refused, serverUuid])
  },
})

startAppListening({
  matcher: serverApi.endpoints.listBooks.matchFulfilled,
  effect: ({ meta }) => {
    const { serverUuid } = meta.arg.originalArgs
    if (refused.includes(serverUuid))
      keep(refused.filter((uuid) => uuid !== serverUuid))
  },
})

// The servers are read again after every sign-in. The books of one that was refused are too, or the
// phone would only ask for them at its next start.
startAppListening({
  matcher: localApi.util.invalidateTags.match,
  effect: (action, { dispatch, getState }) => {
    if (!action.payload.includes("Servers")) return
    for (const { uuid: serverUuid } of refusedServers(getState()))
      void dispatch(
        serverApi.endpoints.listBooks.initiate(
          { serverUuid },
          { forceRefetch: true, subscribe: false },
        ),
      )
  },
})
