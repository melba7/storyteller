// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { CloseButton } from "@/apple-look/player/PlayerBars"

/** Closes the player. How it looks says its place (apple-look/player/PlayerBars.tsx). */
export function PlayerClose({ onClose }: { onClose: () => void }) {
  const button = {
    testID: "podcasts-player-close",
    label: "Close the player",
  }
  return <CloseButton {...button} onPress={onClose} />
}
