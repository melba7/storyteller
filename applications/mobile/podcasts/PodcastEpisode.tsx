// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { CloudOff, SearchX } from "lucide-react-native"
import { useCallback } from "react"
import { ScrollView, View } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { useTone } from "@/apple-look/Tone"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { type ListSource } from "@/modules/podcasts/listSource"
import { tabBase } from "@/modules/podcasts/routes"

import { EmptyState } from "./EmptyState"
import { EpisodeBody } from "./EpisodeBody"
import { useEpisodeMenu } from "./EpisodeMenu"
import { EpisodeInPane, useEpisodeTop } from "./EpisodePane"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { ShowEpisodes } from "./ShowEpisodes"
import { SourceList } from "./SourceList"
import { TopShade } from "./TopShade"
import { episodeBarItems } from "./episodeBarItems"
import { useBarOverPicture } from "./useBarOverPicture"
import { useClearTop } from "./useClearTop"
import { type EpisodeOnPage, useEpisodePage } from "./useEpisodePage"

/** What a page keeps free under its last section. */
const BOTTOM = 40

/**
 * An episode's page on the app's own ground: the picture, the date, the title, the show as a link,
 * the pill with the time left and three round buttons, the notes as plain text, and then only what
 * there is: chapters, ads, bookmarks, people, the transcript and facts. On the open iPhone Duo it
 * stands at the left, and at the right the list it was opened from (`from`), or the show's episodes.
 * A tap on another row there changes the episode and opens no page.
 */
export function PodcastEpisode({
  id,
  from,
}: {
  id: string
  from: ListSource | null
}) {
  const router = useRouter()
  const segments = useSegments()
  const beside = useStandingFold() !== null
  const page = useEpisodePage(id)
  const { episode, show, loading, problem } = page
  const clearTop = useClearTop()
  const onChoose = useCallback(
    (next: string) => router.setParams({ id: next }),
    [router],
  )

  if (!episode) {
    return (
      <>
        <BelowBar>
          {loading ? (
            <RowsSkeleton />
          ) : (
            <EmptyState
              icon={problem ? CloudOff : SearchX}
              {...(problem ? { tone: "error" as const } : {})}
              title={problem ? "This Episode Didn't Open" : "Episode Not Found"}
              body={problem ?? "This episode isn't in your library."}
              action={{
                label: "Back",
                onPress: () => {
                  // Back within this tab's stack, not into the other tab.
                  if (router.canGoBack()) router.back()
                  else router.navigate(tabBase(segments))
                },
              }}
            />
          )}
        </BelowBar>
        <Stack.Screen options={clearTop} />
        <ScreenBar title="Episode" titleHidden />
      </>
    )
  }
  return (
    <>
      <Halves left={<EpisodeInPane {...page} />}>
        {beside ? (
          <ListBeside
            source={from ?? `show:${episode.showId}`}
            chosen={id}
            onChoose={onChoose}
          />
        ) : (
          <EpisodeAlone {...page} episode={episode} />
        )}
      </Halves>
      <Stack.Screen options={clearTop} />
      <EpisodeBar episode={episode} show={show} />
    </>
  )
}

/** The page of one column. */
function EpisodeAlone({
  episode,
  show,
  problem,
}: EpisodeOnPage & { episode: StoredEpisode }) {
  const tone = useTone()
  const { place, marginTop } = useEpisodeTop(episode.title)
  const { barHeight, away, onScroll } = useBarOverPicture()
  return (
    <>
      <ScrollView
        className="flex-1"
        style={{ backgroundColor: tone.page }}
        contentInsetAdjustmentBehavior="automatic"
        scrollEventThrottle={32}
        onScroll={onScroll}
      >
        <View style={{ marginTop, paddingBottom: BOTTOM }}>
          <EpisodeBody
            episode={episode}
            show={show}
            place={place}
            problem={problem}
          />
        </View>
      </ScrollView>
      <TopShade page={null} shown={away} barHeight={barHeight} />
    </>
  )
}

function ListBeside(beside: {
  source: ListSource
  chosen: string
  onChoose: (episodeId: string) => void
}) {
  const { source, ...list } = beside
  return source.startsWith("show:") ? (
    <ShowEpisodes showId={source.slice("show:".length)} {...list} />
  ) : (
    <SourceList {...beside} />
  )
}

/** The bar draws again by itself when the episode's marks change. */
function EpisodeBar({
  episode,
  show,
}: {
  episode: StoredEpisode
  show: Show | null
}) {
  const menu = useEpisodeMenu(episode, show, { here: { episode: true } })
  return (
    <ScreenBar
      title={episode.title}
      titleHidden
      right={episodeBarItems(menu)}
    />
  )
}
