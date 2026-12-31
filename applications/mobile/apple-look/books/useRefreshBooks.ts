// LOFI-FORK: a pull on a page of Books (see FORK.md).
import { useIsFocused } from "expo-router"
import { useEffect, useState } from "react"

import { useIsNotBackground } from "@/hooks/useIsNotBackground"
import { useListAllServerBooks } from "@/hooks/useListAllServerBooks"
import { askForNewBooks } from "@/lofi/freshBooks"
import { useAppDispatch } from "@/store/appState"
import { useListServersQuery } from "@/store/localApi"
import { serverApi } from "@/store/serverApi"
import { type UUID } from "@/uuid"

import { serverProblem } from "./serverProblem"

const NO_SERVERS: { uuid: UUID }[] = []

/**
 * The servers are asked for their books when the page opens, when one comes back to it after an hour
 * or more, and with every pull. A pull that did not reach a server says so. The app's own try says
 * nothing: on a train the books on the phone are all one wants.
 */
export function useRefreshBooks() {
  const dispatch = useAppDispatch()
  const { isLoading } = useListAllServerBooks()
  const { data: servers = NO_SERVERS } = useListServersQuery()
  const inFront = useIsNotBackground()
  const looking = useIsFocused() && inFront
  useEffect(() => {
    if (looking) askForNewBooks(servers, dispatch)
  }, [looking, servers, dispatch])
  const [pulling, setPulling] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function refresh() {
    setPulling(true)
    setProblem(null)
    const answers = await Promise.all(
      servers.map(({ uuid }) =>
        dispatch(
          serverApi.endpoints.listBooks.initiate(
            { serverUuid: uuid },
            { forceRefetch: true, subscribe: false },
          ),
        ),
      ),
    )
    setProblem(serverProblem(answers.map(({ error }) => error)))
    setPulling(false)
  }

  return {
    refreshing: isLoading || pulling,
    problem,
    refresh: () => void refresh(),
  }
}
