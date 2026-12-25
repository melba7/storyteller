// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments, useTheme } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { CloudOff, SearchX } from "lucide-react-native"
import { useMemo, useState } from "react"
import { Alert } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { ToneProvider } from "@/apple-look/Tone"
import { useCoverColors } from "@/apple-look/useCoverColors"
import { useIsFocused } from "@/hooks/useIsFocused"
import { unsubscribe } from "@/modules/podcasts/db"
import { episodesInView } from "@/modules/podcasts/episodeList"
import { statusBarOnWash } from "@/modules/podcasts/headerWash"
import { isLocalFeedUrl } from "@/modules/podcasts/localFiles"
import { readableError } from "@/modules/podcasts/nativeError"
import { pushOnce, settingsHref, tabBase } from "@/modules/podcasts/routes"
import { PLAIN_PAGE } from "@/modules/podcasts/showPage"

import { EmptyState } from "./EmptyState"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { SelectionBar } from "./SelectionBar"
import { showBarItems } from "./ShowBarButtons"
import { ShowEpisodeList } from "./ShowEpisodes"
import { ShowHeader, ShowPane } from "./ShowHeader"
import { useBarOverPicture } from "./useBarOverPicture"
import { useSelection } from "./useSelection"
import { useShowList } from "./useShowList"
import { useArtworkColor } from "./useWash"

/**
 * iOS draws a hard band under a bar that lies over a list. The picture goes up to the glass's edge
 * here, so only a soft shade is left of it. The same for the page's whole life: options that change
 * while a page is open stay after it.
 */
export const OVER_PICTURE = { scrollEdgeEffects: { top: "soft" } } as const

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
  const { begin } = selection
  const { barHeight, headGone, onHeadBottom, onScroll } = useBarOverPicture()
  const beside = useStandingFold() !== null
  const focused = useIsFocused()
  const shows = useMemo(
    () => new Map(current ? [[current.id, current]] : []),
    [current],
  )

  function confirmUnsubscribe(title: string) {
    const own = isLocalFeedUrl(current?.feedUrl ?? "")
    Alert.alert(
      own ? `Delete ${title}?` : `Unsubscribe from ${title}?`,
      own
        ? "Every file you added is deleted from this phone. The originals in the Files app stay."
        : "The show and its episodes are removed from your library.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: own ? "Delete" : "Unsubscribe",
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
        onUnfollow: () => confirmUnsubscribe(current.title),
        episodes: episodes.data,
        barHeight,
      }
    : null
  return (
    <>
      {show.loading ? (
        <BelowBar>
          <RowsSkeleton episodes />
        </BelowBar>
      ) : !head ? (
        <BelowBar>
          <EmptyState
            icon={show.error ? CloudOff : SearchX}
            {...(show.error ? { tone: "error" as const } : {})}
            title={show.error ? "This Show Didn't Open" : "Show Not Found"}
            body={show.error ?? "This show isn't in your library."}
            action={{ label: "Back", onPress: goBack }}
          />
        </BelowBar>
      ) : (
        <ToneProvider cover={dark ? page : null}>
          <Halves left={<ShowPane {...head} />}>
            <ShowEpisodeList
              list={list}
              selection={selection}
              bar={{ barHeight, onScroll }}
              head={
                beside ? null : <ShowHeader {...head} onBottom={onHeadBottom} />
              }
            />
          </Halves>
        </ToneProvider>
      )}
      <Stack.Screen options={OVER_PICTURE} />
      {/* White clock and battery while the coloured head is under them. */}
      {statusBarOnWash({
        focused,
        hasData: Boolean(current),
        titleInBar: headGone || beside,
      }) ? (
        <StatusBar style="light" verticalBarBehaviorIOS="automatic" />
      ) : null}
      <ScreenBar
        title={current ? current.title : "Podcast"}
        titleHidden={Boolean(current)}
        right={
          current
            ? showBarItems({
                show: current,
                episodes: episodes.data ?? [],
                filter: list.filter,
                onFilter: list.onFilter,
                onSelect: () => begin(),
                onSettings: () =>
                  pushOnce(router, settingsHref(segments, current.id)),
                onUnfollow: () => confirmUnsubscribe(current.title),
              })
            : undefined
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
    </>
  )
}
