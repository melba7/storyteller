// LOFI-FORK: the podcasts section's trending episodes (see FORK.md).
//
// Pure helpers for a row of Apple's episode chart: its grey line and the preview episode its
// "..." menu acts on.
import { agoLabel } from "./homeLook"
import { shortLength } from "./lengths"
import { type Show, type StoredEpisode } from "./library"
import { previewEpisodeId, previewShowId } from "./preview"
import { DEFAULT_SHOW_SETTINGS } from "./showSettings"
import { type ChartEpisode } from "./topEpisodes"

/**
 * The grey line under a trending episode's title, as Apple writes it: "20h ago · 3h 33m".
 * With neither known it is the show's name, so the row still says something.
 */
export function trendingLine(episode: ChartEpisode, now: number): string {
  const parts = [
    episode.publishedAt == null ? "" : agoLabel(episode.publishedAt, now),
    shortLength(episode.durationSeconds),
  ].filter((part) => part !== "")
  return parts.length > 0 ? parts.join(" · ") : episode.showName
}

/**
 * The chart episode as the show's preview would hold it, with the same ids, so Play Next,
 * Play Last and Share treat it as that preview's episode. Null without the feed's guid and the
 * audio address, which only the lookup gives.
 */
export function chartPreview(
  episode: ChartEpisode,
): { episode: StoredEpisode; show: Show } | null {
  if (!episode.guid || !episode.audioUrl) return null
  const showId = previewShowId(episode.feedUrl)
  return {
    episode: {
      id: previewEpisodeId(episode.feedUrl, episode.guid),
      showId,
      guid: episode.guid,
      title: episode.title,
      publishedAt: episode.publishedAt ?? null,
      durationSeconds: episode.durationSeconds ?? null,
      notes: "",
      audioUrl: episode.audioUrl,
      audioType: "",
      audioBytes: null,
      imageUrl: episode.imageUrl,
      season: null,
      number: null,
      transcriptUrl: null,
      transcriptType: null,
      chaptersUrl: null,
      people: [],
      positionSeconds: 0,
      played: false,
      lastPlayedAt: null,
      archived: false,
      starredAt: null,
    },
    show: {
      id: showId,
      feedUrl: episode.feedUrl,
      title: episode.showName,
      author: null,
      description: "",
      imageUrl: episode.imageUrl,
      link: null,
      language: null,
      addedAt: 0,
      refreshedAt: 0,
      artworkColor: null,
      ownPosition: null,
      categories: [],
      funding: [],
      people: [],
      settings: DEFAULT_SHOW_SETTINGS,
    },
  }
}
