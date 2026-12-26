// LOFI-FORK: a settings page that is a sheet by itself, outside of the account sheet (see FORK.md).
import { type ReactNode, createContext } from "react"
import { SafeAreaProvider } from "react-native-safe-area-context"

/** Whether the page has a sheet of its own, and with it no way back but to close it. */
export const InOwnSheet = createContext(false)

/** The page's sides come from the sheet it stands in, not from the window behind it. */
export function OwnSheet({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider>
      <InOwnSheet value={true}>{children}</InOwnSheet>
    </SafeAreaProvider>
  )
}
