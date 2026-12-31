// LOFI-FORK: whose podcasts the linked folder holds (see FORK.md).
//
// The linked sounds folder brings the book sounds and the ad finders, and it also holds one
// person's podcasts: the Apple Podcasts follow list the Mac writes, and the notes, diary and list
// of next episodes the phone writes for the Mac. When someone else shared the folder with this
// person through iCloud Drive (Mo's LofiMusic on Shanzeh's phone), those stay theirs: this phone
// neither follows that list nor writes its own files there. A switch in Import and Export can
// say otherwise. The rules are here, so they are tested; folderShareStore.ts keeps the choice.
import type { LinkedFolderOwner } from "@/modules/lofi-score"

/** "auto" follows whose the folder is; "on" and "off" are the listener's own choice. */
export type FolderPodcastsChoice = "auto" | "on" | "off"

export function parseChoice(text: string | null): FolderPodcastsChoice {
  return text === "on" || text === "off" ? text : "auto"
}

/** Whether this phone takes the folder's follow list and writes its podcast notes there. */
export function usesFolderPodcasts(
  owner: LinkedFolderOwner,
  choice: FolderPodcastsChoice,
): boolean {
  if (choice !== "auto") return choice === "on"
  return owner !== "someoneElse"
}

/** The words under the switch. */
export function folderPodcastsFooter(
  owner: LinkedFolderOwner,
  uses: boolean,
): string {
  if (owner === "someoneElse")
    return uses
      ? "The sounds folder was shared with you. Its follow list and podcast notes are the other person’s, and this phone uses them too."
      : "The sounds folder was shared with you. Your shows stay your own: this phone brings sounds from it, but not the other person’s follow list."
  return uses
    ? "The shows you follow in Apple Podcasts come here through your Mac."
    : "This phone keeps its own shows and does not take the follow list from your Mac."
}
