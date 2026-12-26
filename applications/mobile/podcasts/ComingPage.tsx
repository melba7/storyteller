// LOFI-FORK: when a page that was opened has come (see podcasts/pageCame.ts, FORK.md).
import { NavigationContext } from "expo-router/react-navigation"
import { type ReactNode, createContext, use, useEffect, useState } from "react"

import { whenPageCame } from "./pageCame"

const Came = createContext(true)

/** Goes around a page that slides in, so that what is under its first screen can wait. */
export function ComingPage({ children }: { children: ReactNode }) {
  const page = use(NavigationContext)
  const [came, setCame] = useState(false)
  useEffect(
    () =>
      came
        ? undefined
        : whenPageCame(
            page && {
              addListener: (type, listener) =>
                page.addListener(type as never, listener as never),
            },
            () => setCame(true),
          ),
    [came, page],
  )
  return <Came value={came}>{children}</Came>
}

/** False while the page around it is still on its way. True from then on, and in any other place. */
export function usePageCame(): boolean {
  return use(Came)
}
