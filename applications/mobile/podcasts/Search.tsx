// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { useMemo, useRef, useState } from "react"
import { FlatList, ScrollView, View } from "react-native"

import { AfterStart } from "@/apple-look/AfterStart"
import { Halves, useStandingFold } from "@/apple-look/Halves"
import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { Segments } from "@/apple-look/Segments"
import { useTabHalf } from "@/apple-look/TabHalf"
import { SPACE } from "@/apple-look/look"
import { useKeyboardAhead } from "@/apple-look/useKeyboardAhead"
import { readSearchAhead } from "@/modules/podcasts/db"
import { isFollowLink, searchesToo } from "@/modules/podcasts/followLinkText"
import { type FoundItem } from "@/modules/podcasts/searchList"
import { type SpokenFound } from "@/modules/podcasts/spoken"
import { type SpokenResult } from "@/modules/podcasts/spokenSearch"

import { CategoryTiles } from "./CategoryTiles"
import { FollowLinkRow } from "./FollowLinkRow"
import { InTheRoom, useFreeHeight } from "./ListState"
import { ResultHeading, ResultsSkeleton, Sides } from "./ResultRow"
import { ScreenBar } from "./ScreenBar"
import { FoundEpisodeItem, useFoundEpisodes } from "./SearchEpisodes"
import { FoundShowList, FoundShowShelf, useFoundShows } from "./SearchShows"
import {
  SearchFailed,
  SearchNote,
  SearchNothing,
  SearchPart,
} from "./SearchStates"
import {
  SpokenEpisodes,
  SpokenGroup,
  SpokenLine,
  SpokenNothing,
  useSpoken,
} from "./SpokenResults"
import { useShows } from "./hooks"
import { useStatusBarStyle } from "./usePodcastsTheme"

const PARTS = [
  { id: "podcasts", label: "Podcasts" },
  { id: "transcripts", label: "Transcripts" },
] as const
type Part = (typeof PARTS)[number]["id"]

type Item =
  | FoundItem
  | { kind: "spoken"; key: string; group: SpokenResult }
  | {
      kind: "line"
      key: string
      group: SpokenResult
      hit: SpokenFound
      last: boolean
    }

/**
 * The Search tab, with iOS's own field: the Books and Podcasts switch and the categories while
 * nothing is typed. Then "Podcasts" has the shows of Apple's directory and the episodes, those of
 * Mo's own shows first, and "Transcripts" the words said in the episodes on this phone. On the open
 * iPhone Duo the shows (or the episodes in which the words were said) stand in the left half. A
 * pasted feed or Apple Podcasts link can be followed.
 */
export function Search() {
  const statusBarStyle = useStatusBarStyle()
  useKeyboardAhead()
  const beside = useStandingFold() !== null
  const room = useFreeHeight()
  const [part, setPart] = useState<Part>("podcasts")
  const [term, setTerm] = useState("")
  const [chosen, setChosen] = useState<string | null>(null)
  const typed = term.trim() !== ""
  const link = isFollowLink(term)
  // A link is followed, not searched for, unless it is a bare dotted word such as "node.js".
  const searched = link && !searchesToo(term) ? "" : term.trim()
  const shows = useFoundShows(part === "podcasts" ? searched : "")
  const episodes = useFoundEpisodes(part === "podcasts" ? searched : "")
  const spoken = useSpoken(part === "transcripts" ? searched : "")
  const library = useShows().data
  const showById = useMemo(
    () => new Map((library ?? []).map((show) => [show.id, show])),
    [library],
  )

  // Other words or another part start at the top: a list that was scrolled is made anew.
  const [round, setRound] = useState(0)
  const top = useRef<number | null>(null)
  const scrolled = useRef(false)
  function fromTop() {
    if (!scrolled.current) return
    scrolled.current = false
    top.current = null
    setRound((old) => old + 1)
  }

  // iOS empties the field when the tab shows its other half, and tells nobody: the words go too.
  const away = useTabHalf() !== "podcasts"
  if (away && term !== "") {
    setTerm("")
    setRound((old) => old + 1)
  }

  const found = shows.shows.length > 0
  const group =
    spoken.results.find(({ episode }) => episode.id === chosen) ??
    spoken.results[0]
  const items = ((): Item[] => {
    if (!typed) return []
    if (part === "podcasts") return episodes.items
    if (!beside) {
      return spoken.results.map((result) => ({
        kind: "spoken",
        key: `spoken:${result.episode.id}`,
        group: result,
      }))
    }
    return (group?.hits ?? []).map((hit, index, hits) => ({
      kind: "line",
      key: `line:${group!.episode.id}:${hit.seconds}`,
      group: group!,
      hit,
      last: index === hits.length - 1,
    }))
  })()

  const problem = shows.searching ? null : (shows.error ?? episodes.error)
  function again() {
    shows.retry()
    episodes.retry()
  }
  const note =
    part === "podcasts" && problem && items.length > 0 ? (
      <SearchNote problem={problem} onRetry={again} />
    ) : null

  const control = (
    <Sides>
      <Segments
        items={PARTS}
        chosen={part}
        label="What to search"
        onChoose={(id) => {
          fromTop()
          setPart(id)
        }}
      />
      {/* A link is never searched for, so it can be followed from either part. */}
      {link && (part === "podcasts" || searched === "") ? (
        <FollowLinkRow term={term} />
      ) : null}
    </Sides>
  )
  const showsPart =
    part !== "podcasts" ? null : found ? (
      <>
        <Sides>
          <ResultHeading title="Shows" first busy={shows.searching} />
          {beside ? <FoundShowList shows={shows.shows} /> : null}
        </Sides>
        {beside ? null : <FoundShowShelf shows={shows.shows} />}
      </>
    ) : shows.searching ? (
      <Sides>
        <ResultsSkeleton rows={beside ? 6 : 3} first />
      </Sides>
    ) : beside ? (
      note
    ) : null

  // The list is as wide as the window: what it says when it is empty stands in its own half.
  function nothing() {
    if (!typed || searched === "") return undefined
    if (part === "transcripts") {
      if (spoken.searching) return <SearchPart rows={5} first={beside} />
      if (spoken.error) {
        return (
          <InTheRoom>
            <SearchFailed problem={spoken.error} onRetry={spoken.retry} />
          </InTheRoom>
        )
      }
      return (
        <InTheRoom>
          <SpokenNothing onPodcasts={() => setPart("podcasts")} />
        </InTheRoom>
      )
    }
    if (episodes.searching) return <SearchPart rows={5} first={beside} />
    if (problem) {
      return (
        <InTheRoom>
          <SearchFailed
            problem={problem}
            onRetry={again}
            onTranscripts={() => setPart("transcripts")}
          />
        </InTheRoom>
      )
    }
    if (shows.searching) return undefined
    return (
      <InTheRoom>
        <SearchNothing
          shows={found}
          onTranscripts={() => setPart("transcripts")}
        />
      </InTheRoom>
    )
  }

  return (
    <>
      <Halves
        left={
          typed ? (
            <ScrollView
              className="bg-background flex-1"
              contentInsetAdjustmentBehavior="automatic"
              contentContainerStyle={{ paddingBottom: SPACE.shelves }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              {control}
              {part === "podcasts" ? (
                showsPart
              ) : (
                <Sides>
                  <SpokenEpisodes
                    items={spoken.results}
                    chosen={group?.episode.id ?? null}
                    onChoose={(id) => {
                      fromTop()
                      setChosen(id)
                    }}
                  />
                </Sides>
              )}
            </ScrollView>
          ) : null
        }
      >
        <FlatList<Item>
          key={round}
          className="bg-background flex-1"
          data={items}
          initialNumToRender={8}
          maxToRenderPerBatch={6}
          windowSize={7}
          keyExtractor={(item) => item.key}
          contentInsetAdjustmentBehavior="automatic"
          // What it says stands in the middle of what the bars and the mini player leave.
          contentContainerStyle={{
            minHeight: room,
            paddingBottom: typed && items.length === 0 ? 0 : SPACE.shelves,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onScrollBeginDrag={({ nativeEvent }) => {
            top.current ??= nativeEvent.contentOffset.y
          }}
          onScrollEndDrag={({ nativeEvent }) => {
            scrolled.current = nativeEvent.contentOffset.y > (top.current ?? 0)
          }}
          ListHeaderComponent={
            !typed ? (
              <View>
                <PageTitle search>Search</PageTitle>
                <SectionSwitch current="podcasts" />
                <View style={{ paddingTop: SPACE.gridRows }}>
                  <AfterStart>
                    <CategoryTiles />
                  </AfterStart>
                </View>
              </View>
            ) : beside ? undefined : (
              <View>
                {control}
                {showsPart}
              </View>
            )
          }
          ListEmptyComponent={nothing()}
          ListFooterComponent={
            beside && !found ? undefined : (note ?? undefined)
          }
          renderItem={({ item, index }) => (
            <Sides>
              {item.kind === "spoken" ? (
                <SpokenGroup item={item.group} />
              ) : item.kind === "line" ? (
                <>
                  {index === 0 ? (
                    <ResultHeading title={item.group.episode.title} first />
                  ) : null}
                  <SpokenLine
                    item={item.group}
                    hit={item.hit}
                    last={item.last}
                  />
                </>
              ) : (
                <FoundEpisodeItem
                  item={item}
                  showById={showById}
                  first={beside && index === 0}
                  busy={index === 0 && episodes.searching}
                  onMore={episodes.showMore}
                />
              )}
            </Sides>
          )}
        />
      </Halves>
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      {/* No account button here: an open search on an iPhone Duo shows the button twice, and on
          other iPhones an open search hides the whole bar. */}
      <ScreenBar large search title="Search" />
      <Stack.SearchBar
        // On a wide window iOS puts the field into the bar, with room for two words. They are the
        // same in every position, so nothing changes when the phone is opened.
        placeholder="Search Podcasts"
        autoCapitalize="none"
        hideWhenScrolling={false}
        onFocus={readSearchAhead}
        onChangeText={(event) => {
          const { text } = event.nativeEvent
          if (text.trim() !== term.trim()) fromTop()
          setTerm(text)
        }}
        onCancelButtonPress={() => {
          fromTop()
          setTerm("")
        }}
      />
    </>
  )
}
