// LOFI-FORK: how the account sheet draws upstream's sign-in (components/LoginButton.tsx, see
// FORK.md). It opens the server's own page in iOS's sign-in window, which takes a moment.
import { useState } from "react"
import { View } from "react-native"

import { MainPill } from "@/apple-look/Buttons"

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

/** The page's one button, in the middle of its column. */
export function PagePill({
  label,
  said = label,
  disabled = false,
  onPress,
}: {
  label: string
  /** What VoiceOver reads. */
  said?: string
  disabled?: boolean
  onPress: () => void
}) {
  return (
    <View className="items-center">
      <MainPill
        label={label}
        accessibilityLabel={said}
        disabled={disabled}
        onPress={onPress}
      />
    </View>
  )
}

export function SignInPill({ onPress }: Props) {
  const { busy, press } = useOnce(onPress)
  return (
    <PagePill
      label="Sign In"
      said="Log in to server"
      disabled={busy}
      onPress={press}
    />
  )
}

export function SignInAgainPill({ onPress }: Props) {
  const { busy, press } = useOnce(onPress)
  return <PagePill label="Sign In Again" disabled={busy} onPress={press} />
}
