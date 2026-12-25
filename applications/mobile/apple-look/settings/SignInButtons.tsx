// LOFI-FORK: how the account sheet draws upstream's sign-in (components/LoginButton.tsx, see
// FORK.md). It opens the server's own page in iOS's sign-in window, which takes a moment.
import { KeyRound } from "lucide-react-native"
import { useState } from "react"

import { MainPill } from "@/apple-look/Buttons"

import { ActionRow } from "./rows"

type Props = { onPress: () => Promise<void> }

/** One press at a time: a second one while iOS's window opens is an error of its own. */
function useOnce(run: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  async function press() {
    setBusy(true)
    try {
      await run()
    } finally {
      setBusy(false)
    }
  }
  return { busy, press: () => void press() }
}

export function SignInPill({ onPress }: Props) {
  const { busy, press } = useOnce(onPress)
  return (
    <MainPill
      wide
      label="Sign In"
      accessibilityLabel="Log in to server"
      disabled={busy}
      onPress={press}
    />
  )
}

export function SignInRow({ onPress }: Props) {
  const { busy, press } = useOnce(onPress)
  return (
    <ActionRow
      title="Sign In"
      label="Log in to server"
      busy={busy}
      onPress={press}
    />
  )
}

export function SignInAgainRow({ onPress }: Props) {
  const { busy, press } = useOnce(onPress)
  return (
    <ActionRow
      title="Sign In Again"
      symbol={{ name: "key", fallback: KeyRound }}
      busy={busy}
      onPress={press}
    />
  )
}
