// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { type AdRow, adRows } from "@/modules/podcasts/ads"
import { adsFoundLine } from "@/modules/podcasts/episodeStatus"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { player } from "@/modules/podcasts/playerInstance"

import { EpisodeLine, EpisodeSection } from "./EpisodeSection"
import { useAdNames } from "./useAdNames"
import { useEffectiveAdSettings } from "./useAdSettings"
import { useAdsFile, useAdsInfo } from "./useAds"

/** What stands at the right of an ad. Amber is only for ads that are skipped. */
function state({ undone, unsure, skipped }: AdRow): string {
  if (undone) return "Skip undone"
  return unsure ? "Not sure" : skipped ? "Skipped" : ""
}

/**
 * The ads in this episode, how many there are and who found them: who each one is for, what kind it is and from when to when, and its first
 * words. A tap plays from the ad's start, so the listener can check it. Nothing when none were found.
 */
export function AdsFound({
  episode,
  show,
}: {
  episode: StoredEpisode
  show: Show | null
}) {
  const tone = useTone()
  const file = useAdsFile(episode.id)
  const info = useAdsInfo(episode.id)
  const settings = useEffectiveAdSettings(show)
  const names = useAdNames(episode.id, file, show)
  const rows = file ? adRows(file, settings, names) : []
  if (rows.length === 0) return null
  return (
    <EpisodeSection
      title="Ads in This Episode"
      line={adsFoundLine(rows.length, info)}
    >
      {rows.map((row, index) => {
        const said = state(row)
        return (
          <EpisodeLine
            key={row.key}
            last={index === rows.length - 1}
            label={[`Play from ${row.time}. ${row.label}`, said]
              .filter((part) => part !== "")
              .join(", ")}
            onPress={() => void player.playFrom(episode, show, row.start)}
          >
            <View className="flex-1 gap-0.5">
              <Text
                variant="second"
                className="font-medium"
                style={{ color: tone.ink }}
              >
                {row.advertiser || row.kind}
              </Text>
              <Text
                variant="caption"
                style={{ color: tone.quiet, fontVariant: ["tabular-nums"] }}
              >
                {[row.advertiser ? row.kind : "", `${row.time} to ${row.until}`]
                  .filter((part) => part !== "")
                  .join(" · ")}
              </Text>
              {row.firstWords ? (
                <Text
                  variant="caption"
                  style={{ color: tone.quiet }}
                  numberOfLines={2}
                >
                  {row.firstWords}
                </Text>
              ) : null}
            </View>
            {said === "Skipped" ? (
              <Text variant="caption" className="text-ad">
                {said}
              </Text>
            ) : said ? (
              <Text variant="caption" style={{ color: tone.quiet }}>
                {said}
              </Text>
            ) : null}
          </EpisodeLine>
        )
      })}
    </EpisodeSection>
  )
}
