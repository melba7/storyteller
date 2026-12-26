// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments, useTheme } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { CloudOff, SearchX } from "lucide-react-native"
import { useMemo, useState } from "react"
import { Alert } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { ToneProvider } from "@/apple-look/Tone"
import { colorOf } from "@/apple-look/tone"
import { useCoverColors } from "@/apple-look/useCoverColors"
import { useIsFocused } from "@/hooks/useIsFocused"
import { unsubscribe } from "@/modules/podcasts/db"
import { episodesInView } from "@/modules/podcasts/episodeList"
import { isLocalFeedUrl } from "@/modules/podcasts/localFiles"
import { readableError } from "@/modules/podcasts/nativeError"
import { pushOnce, settingsHref, tabBase } from "@/modules/podcasts/routes"
import { PLAIN_PAGE, whiteClock } from "@/modules/podcasts/showPage"

import { ComingPage } from "./ComingPage"
import { EmptyState } from "./EmptyState"
import { TRY_AGAIN, useLibraryAction } from "./ListState"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { SelectionBar } from "./SelectionBar"
import { showBarItems } from "./ShowBarButtons"
import { ShowEpisodeList } from "./ShowEpisodes"
import { ShowHeader, ShowPane } from "./ShowHeader"
import { TopShade } from "./TopShade"
import { useArtworkColor } from "./useArtworkColor"
import { useBarOverPicture } from "./useBarOverPicture"
import { useClearTop } from "./useClearTop"
import { useSelection } from "./useSelection"
import { useShowList } from "./useShowList"

/**
 * A show's page. All of it has the colour of the show's cover: the show at the top and its episodes
 * under it, or on the open iPhone Duo beside it, the show at the left and its episodes at the
 * right. In light mode only the show has the colour, and the episodes stand on white.
 */
export function PodcastShow({ id }: { id: string }) {
  const router = useRouter()
  const segments = useSegments()
  const { dark } = useTheme()
  // Set while the show is being removed: the page keeps what it shows until it has slid away.
  const [leaving, setLeaving] = useState(false)
  const list = useShowList(id, leaving)
  const { show, episodes, items, found, searching, setProblem } = list
  const current = show.data ?? null
  const colors = useCoverColors(current?.imageUrl, useArtworkColor(current))
  const page = colors?.page ?? PLAIN_PAGE
  const selection = useSelection()
  const { start } = selection
  const { barHeight, away, headGone, onHeadBottom, onScroll } =
    useBarOverPicture()
  const beside = useStandingFold() !== null
  const focused = useIsFocused()
  const clearTop = useClearTop()
  const toLibrary = useLibraryAction()
  const shows = useMemo(
    () => new Map(current ? [[current.id, current]] : []),
    [current],
  )

  function confirmUnfollow(title: string) {
    const own = isLocalFeedUrl(current?.feedUrl ?? "")
    Alert.alert(
      own ? `Delete ${title}?` : `Unfollow ${title}?`,
      own
        ? "Every file you added is deleted from this phone. The originals in the Files app stay."
        : "The show and its episodes are removed from your library.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: own ? "Delete" : "Unfollow",
          style: "destructive",
          onPress: () => {
            setLeaving(true)
            unsubscribe(id).then(
              () => {
                goBack()
              },
              (cause: unknown) => {
                setLeaving(false)
                setProblem(readableError(cause))
              },
            )
          },
        },
      ],
    )
  }

  /** Back within this tab's stack, not into the other tab. */
  function goBack() {
    if (router.canGoBack()) router.back()
    else router.navigate(tabBase(segments))
  }

  const head = current
    ? {
        show: current,
        page,
        problem: list.problem,
        episodes: episodes.data,
        barHeight,
      }
    : null
  return (
    <ComingPage>
      {show.loading ? (
        <BelowBar>
          <RowsSkeleton episodes />
        </BelowBar>
      ) : !head ? (
        <BelowBar>
          <EmptyState
            icon={show.error ? CloudOff : SearchX}
            {...(show.error
              ? { tone: "error" as const, action: TRY_AGAIN }
              : { action: toLibrary })}
            title={show.error ? "This Show Didn’t Open" : "Show Not Found"}
            body={show.error ?? "This show isn’t in your library."}
          />
        </BelowBar>
      ) : (
        <ToneProvider cover={dark ? page : null}>
          <Halves left={<ShowPane {...head} />}>
            <ShowEpisodeList
              showId={id}
              list={list}
              selection={selection}
              bar={{ barHeight, onScroll }}
              head={
                beside ? null : <ShowHeader {...head} onBottom={onHeadBottom} />
              }
            />
            {selection.on ? (
              <SelectionBar
                selection={selection}
                episodes={
                  searching
                    ? found.results.map((hit) => hit.episode)
                    : episodesInView(items)
                }
                shows={shows}
              />
            ) : null}
          </Halves>
          <TopShade
            page={dark || !headGone ? colorOf(page) : null}
            shown={away}
            barHeight={barHeight}
          />
        </ToneProvider>
      )}
      <Stack.Screen options={clearTop} />
      {/* White clock and battery while the coloured head is under them. */}
      {whiteClock({
        focused,
        hasHead: Boolean(current),
        headGone: headGone || beside,
      }) ? (
        <StatusBar style="light" verticalBarBehaviorIOS="automatic" />
      ) : null}
      <ScreenBar
        title={current ? current.title : "Show"}
        titleHidden
        right={
          current
            ? showBarItems({
                show: current,
                episodes: episodes.data ?? [],
                filter: list.filter,
                onFilter: list.onFilter,
                onSelect: start,
                onSettings: () =>
                  pushOnce(router, settingsHref(segments, current.id)),
                onUnfollow: () => confirmUnfollow(current.title),
              })
            : undefined
        }
      />
    </ComingPage>
  )
}
