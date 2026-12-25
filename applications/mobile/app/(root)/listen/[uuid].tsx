// The Books player stands in the frame both players share (apple-look/player, see FORK.md).
import { SafeAreaProvider } from "react-native-safe-area-context"

import { BookPlayerPage } from "@/apple-look/bookPlayer/BookPlayerPage"

/**
 * The player has its own safe-area provider, as the podcast player's has (podcasts/player.tsx): on
 * an open iPhone Duo the window's strip of buttons is not beside its controls.
 */
export default function PlayerSheet() {
  return (
    <SafeAreaProvider>
      <BookPlayerPage />
    </SafeAreaProvider>
  )
}
