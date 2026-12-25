// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import { History as HistoryIcon } from "lucide-react-native"
import { Alert } from "react-native"

import { clearHistory } from "@/modules/podcasts/dbEpisodes"
import { readableError } from "@/modules/podcasts/nativeError"

import { EpisodeListScreen } from "./EpisodeListScreen"
import { type Beside } from "./ListPage"
import { useLatestAction } from "./ListState"
import { useHistory } from "./useEpisodeLists"

function confirmClear() {
  Alert.alert(
    "Clear your listening history?",
    "The list is emptied. Where you are in each episode, and what is played, stays.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: () => {
          clearHistory().catch((cause: unknown) =>
            Alert.alert("Couldn't clear the history", readableError(cause)),
          )
        },
      },
    ],
  )
}

/** Listening history: the episodes you listened to, by day, the latest first. */
export function History({ beside }: { beside?: Beside }) {
  const history = useHistory()
  return (
    <EpisodeListScreen
      source="history"
      title="History"
      episodes={history}
      days
      beside={beside}
      empty={{
        icon: HistoryIcon,
        title: "No History Yet",
        body: "Episodes you listen to show up here, by day.",
        action: useLatestAction(),
      }}
      menu={
        history.data?.length
          ? [
              <Stack.Toolbar.MenuAction
                key="clear"
                icon="trash"
                destructive
                onPress={confirmClear}
              >
                Clear History
              </Stack.Toolbar.MenuAction>,
            ]
          : []
      }
    />
  )
}
