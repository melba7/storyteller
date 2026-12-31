// LOFI-FORK: whose podcasts the linked folder holds (see FORK.md).
//
// Keeps the listener's choice in AsyncStorage and asks the native side whose the linked folder
// is. The rules are in folderShare.ts. Not imported by any test, because AsyncStorage and the
// native module are not there.
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useCallback, useEffect, useState } from "react"

import { LofiScore, type LinkedFolderOwner } from "@/modules/lofi-score"

import {
  type FolderPodcastsChoice,
  parseChoice,
  usesFolderPodcasts,
} from "./folderShare"

const KEY = "podcasts.folderPodcasts"

async function owner(): Promise<LinkedFolderOwner> {
  try {
    return (await LofiScore?.linkedFolderOwner()) ?? "notLinked"
  } catch {
    // An older native side without the question: the folder is taken as the listener's own,
    // as before.
    return "notLinked"
  }
}

async function choice(): Promise<FolderPodcastsChoice> {
  return parseChoice(await AsyncStorage.getItem(KEY))
}

/** Whether this phone takes the folder's follow list and writes its podcast notes there now. */
export async function folderPodcastsOn(): Promise<boolean> {
  const [who, chosen] = await Promise.all([owner(), choice()])
  return usesFolderPodcasts(who, chosen)
}

/** Whose the folder is and the switch, for Import and Export. */
export function useFolderPodcasts() {
  const [state, setState] = useState<{
    owner: LinkedFolderOwner
    choice: FolderPodcastsChoice
  } | null>(null)

  useEffect(() => {
    let live = true
    void Promise.all([owner(), choice()]).then(([who, chosen]) => {
      if (live) setState({ owner: who, choice: chosen })
    })
    return () => {
      live = false
    }
  }, [])

  /** Keeps the listener's choice; resolves once it is stored. */
  const setOn = useCallback(async (on: boolean) => {
    const next: FolderPodcastsChoice = on ? "on" : "off"
    setState((old) => old && { ...old, choice: next })
    await AsyncStorage.setItem(KEY, next)
  }, [])

  return (
    state && {
      ...state,
      on: usesFolderPodcasts(state.owner, state.choice),
      setOn,
    }
  )
}
