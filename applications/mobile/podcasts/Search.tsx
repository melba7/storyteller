// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { CloudOff, SearchX } from "lucide-react-native"
import { useState } from "react"
import { ActivityIndicator, FlatList, View } from "react-native"

import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { Text } from "@/components/ui/text"
import { type DirectoryShow } from "@/modules/podcasts/directory"
import { isFollowLink, searchesToo } from "@/modules/podcasts/followLinkText"
import { WIDE_FROM } from "@/modules/podcasts/pageFrame"
import { type SpokenResult } from "@/modules/podcasts/spokenSearch"

import { CategoryTiles } from "./CategoryTiles"
import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { RowsSkeleton } from "./RowsSkeleton"
import { ScreenBar } from "./ScreenBar"
import {
  type EpisodeRowData,
  ResultRow,
  type Scope,
  ScopeControl,
  useEpisodeSearch,
} from "./SearchEpisodes"
import { FollowLinkRow, ShowResult, useShowSearch } from "./SearchShows"
import { SectionHeader } from "./SectionHeader"
import { SpokenGroup, SpokenNotes } from "./SpokenResults"
import { useShows } from "./hooks"
import { useStatusBarStyle } from "./usePodcastsTheme"
import { closeOpenRow } from "./useSwipeRow"

type Item =
  | { kind: "header"; key: string; title: string }
  | { kind: "show"; key: string; show: DirectoryShow }
  | { kind: "episode"; key: string; row: EpisodeRowData }
  | { kind: "spoken"; key: string; group: SpokenResult }

/**
 * The Search tab (the system search tab, with the native search bar): the Books and Podcasts
 * switch and the categories while nothing is typed, then, under a scope control, shows and episodes from Apple's directory
 * ("All podcasts"), episodes of the shows you follow ("Your shows") or the words said in
 * downloaded episodes ("Spoken"). A pasted feed or Apple Podcasts link is followed.
 */
export function Search() {
  const statusBarStyle = useStatusBarStyle()
  const wide = useWindowFrame().width >= WIDE_FROM
  const [scope, setScope] = useState<Scope>("all")
  const [term, setTerm] = useState("")
  const link = isFollowLink(term)
  const typed = term.trim() !== ""
  // A link is followed, not searched for, unless it is a bare dotted word such as "node.js".
  const searched = link && !searchesToo(term) ? "" : term
  const shows = useShowSearch(searched, scope === "all")
  const episodes = useEpisodeSearch(scope, searched)
  const state = episodes.state
  const showById = new Map((useShows().data ?? []).map((s) => [s.id, s]))

  const headed = (key: string, title: string, rest: Item[]): Item[] =>
    rest.length > 0 ? [{ kind: "header", key, title }, ...rest] : []
  const items: Item[] = [
    ...headed(
      "header:shows",
      "Shows",
      scope === "all"
        ? shows.results.map((show) => ({
            kind: "show" as const,
            key: `show:${show.id}`,
            show,
          }))
        : [],
    ),
    ...headed(
      "header:mine",
      "From your shows",
      scope === "all"
        ? episodes.mineRows.map((row) => ({
            kind: "episode" as const,
            key: `mine:${row.key}`,
            row,
          }))
        : [],
    ),
    ...headed(
      "header:episodes",
      scope === "all" ? "All episodes" : "Episodes",
      episodes.rows.map((row) => ({
        kind: "episode" as const,
        key: `episode:${row.key}`,
        row,
      })),
    ),
    ...(scope === "spoken"
      ? episodes.spoken.map((group) => ({
          kind: "spoken" as const,
          key: `spoken:${group.episode.id}`,
          group,
        }))
      : []),
  ]
  const searching = state.searching || (scope === "all" && shows.searching)
  const failed = scope === "all" ? (shows.error ?? state.error) : state.error

  return (
    <>
      <FlatList<Item>
        className="bg-background flex-1"
        onScrollBeginDrag={closeOpenRow}
        data={typed ? items : []}
        initialNumToRender={6}
        maxToRenderPerBatch={4}
        windowSize={7}
        keyExtractor={(item) => item.key}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="pb-6"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          typed ? (
            <View className="px-safe-or-4 plus:px-safe-or-5 gap-3 pt-2 pb-1">
              <ScopeControl scope={scope} onChange={setScope} />
              {link ? <FollowLinkRow term={term} /> : null}
              {/* With nothing found yet, the list below says how it stands. */}
              {items.length === 0 ? null : searching ? (
                <ActivityIndicator accessibilityLabel="Searching" />
              ) : failed ? (
                <Text
                  className="text-destructive text-sm"
                  accessibilityRole="alert"
                >
                  {failed}
                </Text>
              ) : null}
              {scope === "spoken" ? (
                <SpokenNotes
                  results={episodes.spoken}
                  typed={typed}
                  waiting={state.searching || state.error !== null}
                />
              ) : null}
            </View>
          ) : (
            <View>
              <SectionSwitch current="podcasts" />
              {/* The tiles pad themselves to the page frame: more padding here would not fit
                  them. */}
              <View className="pt-4">
                <CategoryTiles />
              </View>
            </View>
          )
        }
        ListEmptyComponent={
          !typed ? undefined : searching ? (
            <RowsSkeleton place="page" />
          ) : failed ? (
            <EmptyState
              icon={CloudOff}
              tone="error"
              title="Search didn't work"
              body={failed}
            />
          ) : !link && scope !== "spoken" ? (
            <EmptyState
              icon={SearchX}
              title={
                scope === "all" ? "No podcasts found" : "No episodes found"
              }
              body={
                scope === "all"
                  ? "Try fewer words, or paste the show's link."
                  : "Only the shows you follow are searched here."
              }
            />
          ) : undefined
        }
        renderItem={({ item }) => {
          if (item.kind === "header") {
            return <SectionHeader title={item.title} />
          }
          const libraryShow =
            item.kind === "episode" && item.row.episode
              ? showById.get(item.row.episode.showId)
              : undefined
          return (
            <View className="px-safe-or-4 plus:px-safe-or-5 py-1.5">
              {item.kind === "show" ? (
                <ShowResult show={item.show} />
              ) : item.kind === "episode" ? (
                item.row.episode && libraryShow ? (
                  <EpisodeRow episode={item.row.episode} show={libraryShow} />
                ) : (
                  <ResultRow
                    title={item.row.title}
                    line={item.row.line}
                    imageUrl={item.row.imageUrl}
                    onPress={item.row.open}
                  />
                )
              ) : (
                <SpokenGroup item={item.group} />
              )}
            </View>
          )
        }}
      />
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      {/* No account button here: an open search on an iPhone Duo shows the button twice, and on
          other iPhones an open search hides the whole bar. */}
      <ScreenBar large title="Search" />
      <Stack.SearchBar
        // On a wide window iOS puts the field into the bar, with room for two words.
        placeholder={
          wide ? "Search podcasts" : "Shows, episodes and words said"
        }
        autoCapitalize="none"
        hideWhenScrolling={false}
        onChangeText={(event) => setTerm(event.nativeEvent.text)}
        onCancelButtonPress={() => setTerm("")}
      />
    </>
  )
}
