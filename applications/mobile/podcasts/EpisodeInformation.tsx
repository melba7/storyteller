// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter, useSegments } from "expo-router"
import { ChevronRight } from "lucide-react-native"
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import {
  type EpisodeFact,
  type FactId,
  episodeFacts,
} from "@/modules/podcasts/episodePage"
import { settledFacts } from "@/modules/podcasts/episodeStatus"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { isLocalEpisodeId, isLocalFeedUrl } from "@/modules/podcasts/localFiles"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import {
  publisherHref,
  pushOnce,
  showHref,
  timedPress,
} from "@/modules/podcasts/routes"

import { EpisodeSection, useEpisodeColumn } from "./EpisodeSection"
import { SFIcon } from "./SFIcon"
import { useAdsInfo } from "./useAds"
import { useBigWords } from "./useBigWords"
import { useDownload } from "./useDownloads"
import { useTranscript } from "./useTranscripts"

/** From this width on there is room for three columns. */
const THREE_FROM = 480
const GAP = { across: 16, down: 18 } as const

/**
 * What the feed says about the episode, in columns, and what is settled about its transcript and its
 * ads when no section says it. The show and its publisher are links.
 */
export function EpisodeInformation({
  episode,
  show,
}: {
  episode: StoredEpisode
  show: Show | null
}) {
  const router = useRouter()
  const segments = useSegments()
  const column = useEpisodeColumn()
  const bigWords = useBigWords()
  const download = useDownload(episode.id)
  const transcript = useTranscript(episode.id)
  const ads = useAdsInfo(episode.id)
  const inPlayer = usePlayerValue((view) => view.episode?.id === episode.id)
  const facts = [
    ...episodeFacts(
      episode,
      show,
      download?.state === "downloaded" ? download.bytes : undefined,
    ),
    // Nothing is looked for in an added file.
    ...(isLocalEpisodeId(episode.id)
      ? []
      : settledFacts({
          download,
          transcript,
          ads,
          transcriptUrl: episode.transcriptUrl,
          inPlayer,
        })),
  ]
  if (facts.length === 0) return null
  const own = isLocalFeedUrl(show?.feedUrl ?? "")
  const opens: Partial<Record<FactId, () => void>> = {
    ...(show
      ? { show: () => pushOnce(router, showHref(segments, show.id)) }
      : {}),
    ...(show?.author && !own
      ? {
          publisher: () =>
            pushOnce(router, publisherHref(segments, show.author ?? "")),
        }
      : {}),
  }
  const across = bigWords ? 1 : column >= THREE_FROM ? 3 : 2
  const width = Math.floor((column - GAP.across * (across - 1)) / across)
  return (
    <EpisodeSection title="Information">
      <View
        className="flex-row flex-wrap"
        style={{ columnGap: GAP.across, rowGap: GAP.down }}
      >
        {facts.map((fact) => (
          <View key={fact.id} style={{ width }}>
            <Fact fact={fact} onPress={opens[fact.id]} />
          </View>
        ))}
      </View>
    </EpisodeSection>
  )
}

function Fact({
  fact: { label, value },
  onPress,
}: {
  fact: EpisodeFact
  onPress: (() => void) | undefined
}) {
  const tone = useTone()
  const words = (
    <>
      <Text
        variant="second"
        className="font-medium"
        style={{ color: tone.ink }}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View className="flex-row items-center gap-[5px]">
        <Text
          variant="second"
          className="shrink"
          style={{ color: onPress ? tone.accent : tone.quiet }}
          numberOfLines={3}
        >
          {value}
        </Text>
        {onPress ? (
          <SFIcon
            name="chevron.right"
            size={12}
            color={tone.quiet}
            fallback={ChevronRight}
          />
        ) : null}
      </View>
    </>
  )
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={`${label}, ${value}`}>
        {words}
      </View>
    )
  }
  return (
    <Pressable
      className="active:opacity-60"
      accessibilityRole="link"
      accessibilityLabel={`${label}, ${value}`}
      onPress={timedPress(onPress)}
    >
      {words}
    </Pressable>
  )
}
