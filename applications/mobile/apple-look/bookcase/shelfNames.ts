// LOFI-FORK: Mo's own shelves: a new one, another name, away with it (see docs/PLAN.md BS4,
// FORK.md).
import { Alert } from "react-native"

import { addShelf, removeShelf, renameShelf } from "./bookcase"
import { changeBookcase } from "./bookcaseStore"

export function askNewShelf() {
  Alert.prompt("New Shelf", "Give your shelf a name.", (name) => {
    if (name.trim())
      changeBookcase((now) => addShelf(now, name, `own-${Date.now()}`))
  })
}

export function askShelfName(id: string, title: string) {
  Alert.prompt(
    "Rename Shelf",
    undefined,
    (name) => changeBookcase((now) => renameShelf(now, id, name)),
    "plain-text",
    title,
  )
}

export function askRemoveShelf(id: string, title: string) {
  Alert.alert(
    `Remove “${title}”?`,
    "Its books go back to the shelves of their status.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => changeBookcase((now) => removeShelf(now, id)),
      },
    ],
  )
}
