// LOFI-FORK: a pull on a page of Books (see FORK.md).
import { useState } from "react"

import { useListAllServerBooks } from "@/hooks/useListAllServerBooks"
import { useAppDispatch } from "@/store/appState"
import { useListServersQuery } from "@/store/localApi"
import { serverApi } from "@/store/serverApi"

import { serverProblem } from "./serverProblem"

/**
 * The servers are asked for their books when the page opens, and again with every pull. A pull that
 * did not reach a server says so. The app's own try says nothing: on a train the books on the phone
 * are all one wants.
 */
export function useRefreshBooks() {
  const dispatch = useAppDispatch()
  const { isLoading } = useListAllServerBooks()
  const { data: servers = [] } = useListServersQuery()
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
