// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { oneParam } from "@/modules/podcasts/routes"
import { PodcastPreview } from "@/podcasts/PodcastPreview"

export default function PodcastPreviewScreen() {
  // A link can repeat a parameter (expo-router then gives a list) or leave one out.
  const { feed, guid, audio, title, image } = useLocalSearchParams()
  return (
    <PodcastPreview
      feedUrl={oneParam(feed) ?? ""}
      image={oneParam(image)}
      episode={{
        guid: oneParam(guid),
        audioUrl: oneParam(audio),
        title: oneParam(title),
      }}
    />
  )
}
