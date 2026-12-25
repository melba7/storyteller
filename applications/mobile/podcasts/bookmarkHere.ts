// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Flag } from "lucide-react-native"
import { Alert } from "react-native"

import { showToast } from "@/apple-look/Toast"
import { defaultBookmarkTitle } from "@/modules/podcasts/bookmarks"
import { addBookmark, deleteBookmark } from "@/modules/podcasts/dbBookmarks"
import { readableError } from "@/modules/podcasts/nativeError"
import { player } from "@/modules/podcasts/playerInstance"

import { done } from "./haptics"

const failed = (title: string) => (cause: unknown) =>
  Alert.alert(title, readableError(cause))

/**
 * Bookmarks the place playing now, titled by its time ("Bookmark at 12:34"), and says so with a
 * way back. The title can be changed in the player's Bookmarks or in Profile's Bookmarks.
 */
export function addBookmarkHere() {
  const { episode, position } = player.getView()
  if (!episode) return
  addBookmark(episode.id, position).then(({ id }) => {
    done()
    showToast({
      text: defaultBookmarkTitle(position),
      symbol: { name: "flag.fill", fallback: Flag },
      undo: () => {
        deleteBookmark(id).catch(failed("The Bookmark Couldn’t Be Removed"))
      },
    })
  }, failed("The Bookmark Couldn’t Be Added"))
}
