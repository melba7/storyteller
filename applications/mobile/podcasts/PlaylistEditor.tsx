// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { randomUUID } from "expo-crypto"
import { Stack, useRouter, useSegments } from "expo-router"
import { useEffect, useRef, useState } from "react"
import { Alert } from "react-native"
import { KeyboardAwareScrollView } from "react-native-keyboard-controller"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Text } from "@/components/ui/text"
import {
  deletePlaylist,
  nextPlaylistPosition,
  savePlaylist,
} from "@/modules/podcasts/dbPlaylists"
import { readableError } from "@/modules/podcasts/nativeError"
import {
  DOWNLOADED_CHOICES,
  PLAYED_CHOICES,
  type PlayedState,
  type PlaylistRules,
  RELEASE_CHOICES,
  SORT_CHOICES,
  followedOnly,
} from "@/modules/podcasts/playlistRules"
import {
  type Playlist,
  newPlaylist,
  parseMinutes,
  playlistProblem,
} from "@/modules/podcasts/playlists"
import { tabBase } from "@/modules/podcasts/routes"

import {
  ChoiceRow,
  Heading,
  PickRows,
  Row,
  SwitchRow,
  showOptions,
} from "./PlaylistFields"
import { PlaylistMissing } from "./PlaylistMissing"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { useShows } from "./hooks"
import { useBarWord } from "./useBarWord"
import { usePlaylist } from "./usePlaylists"

function toggled<T>(list: readonly T[], item: T): T[] {
  return list.includes(item)
    ? list.filter((other) => other !== item)
    : [...list, item]
}

/**
 * Makes a smart playlist (`id` "new") or changes one: its name, the rules, the order and
 * whether its first episodes download by themselves. Deleting asks first.
 */
export function PlaylistEditor({ id }: { id: string }) {
  const router = useRouter()
  const segments = useSegments()
  const creating = id === "new"
  const existing = usePlaylist(creating ? "" : id)
  const shows = useShows()
  const barWord = useBarWord()
  const [draft, setDraft] = useState<Playlist | null>(null)
  const [shorter, setShorter] = useState("")
  const [longer, setLonger] = useState("")
  const [problem, setProblem] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const saveStarted = useRef(false)

  useEffect(() => {
    if (draft) return
    if (creating) {
      nextPlaylistPosition().then(
        (position) => setDraft(newPlaylist(randomUUID(), position, Date.now())),
        (cause: unknown) => setProblem(readableError(cause)),
      )
    } else if (existing.data && shows.data) {
      // Shows unfollowed since are dropped, so the editor and Save see what is really picked.
      const followed = shows.data.map((show) => show.id)
      setDraft({
        ...existing.data,
        rules: followedOnly(existing.data.rules, followed),
      })
      const { shorterThan, longerThan } = existing.data.rules
      setShorter(shorterThan === null ? "" : String(shorterThan))
      setLonger(longerThan === null ? "" : String(longerThan))
    }
  }, [creating, existing.data, shows.data, draft])

  if (!draft) {
    return (
      <>
        {(existing.loading || shows.loading) && !creating ? (
          <BelowBar>
            <RowsSkeleton />
          </BelowBar>
        ) : (
          <BelowBar>
            <PlaylistMissing
              error={problem ?? existing.error ?? shows.error}
              {...(creating ? { title: "Couldn't make the playlist" } : {})}
            />
          </BelowBar>
        )}
        <ScreenBar title={creating ? "New playlist" : "Playlist"} />
      </>
    )
  }

  const rules = draft.rules
  const change = (patch: Partial<PlaylistRules>) =>
    setDraft({ ...draft, rules: { ...rules, ...patch } })
  // The length boxes are text; they become the rules' numbers when saving.
  const finished: Playlist = {
    ...draft,
    title: draft.title.trim(),
    rules: {
      ...rules,
      shorterThan: parseMinutes(shorter),
      longerThan: parseMinutes(longer),
    },
  }

  async function save() {
    // A second tap before the screen re-draws is ignored, so one playlist is made, not two.
    if (saveStarted.current) return
    const trouble = playlistProblem(
      finished.title,
      finished.rules,
      finished.autoDownload,
    )
    if (trouble) return setProblem(trouble)
    saveStarted.current = true
    setSaving(true)
    try {
      await savePlaylist(finished)
      router.back()
    } catch (cause) {
      setProblem(readableError(cause))
      setSaving(false)
      saveStarted.current = false
    }
  }

  function confirmDelete() {
    Alert.alert(
      `Delete ${finished.title || "this playlist"}?`,
      "Only the playlist goes. Your episodes stay.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deletePlaylist(draft?.id ?? "").then(
              // Back past the playlist's own page, which is gone now.
              () => router.dismissTo(tabBase(segments)),
              (cause: unknown) => setProblem(readableError(cause)),
            )
          },
        },
      ],
    )
  }

  return (
    <>
      <KeyboardAwareScrollView
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="px-safe-or-4 plus:px-safe-or-5 pb-12"
        keyboardShouldPersistTaps="handled"
        mode="layout"
        disableScrollOnKeyboardHide
      >
        {problem ? (
          <Text className="text-destructive py-2" accessibilityRole="alert">
            {problem}
          </Text>
        ) : null}
        <Heading>Name</Heading>
        <Input
          value={draft.title}
          onChangeText={(title) => setDraft({ ...draft, title })}
          placeholder="Playlist name"
          accessibilityLabel="Playlist name"
          returnKeyType="done"
        />

        <Heading>Shows</Heading>
        <SwitchRow
          title="All shows"
          checked={rules.showIds === null}
          onChange={(on) => change({ showIds: on ? null : [] })}
        />
        {rules.showIds === null ? null : (
          <PickRows
            options={showOptions(shows.data ?? [])}
            picked={rules.showIds}
            onToggle={(show) =>
              change({ showIds: toggled(rules.showIds ?? [], show) })
            }
          />
        )}

        <Heading>Episodes</Heading>
        <Text className="text-muted-foreground pb-1 text-sm">
          Played state (none ticked takes every episode)
        </Text>
        <PickRows
          options={PLAYED_CHOICES}
          picked={rules.played}
          onToggle={(state) =>
            change({ played: toggled(rules.played, state as PlayedState) })
          }
        />
        <ChoiceRow
          title="Released"
          value={rules.release}
          choices={RELEASE_CHOICES}
          onChange={(release) => change({ release })}
        />
        <Row title="Shorter than (minutes)">
          <Input
            className="w-24"
            value={shorter}
            onChangeText={setShorter}
            keyboardType="number-pad"
            // Larger, "Any" no longer fits: iOS shrinks it and it sinks to the field's lower edge.
            maxFontSizeMultiplier={2}
            placeholder="Any"
            accessibilityLabel="Shorter than, in minutes"
          />
        </Row>
        <Row title="Longer than (minutes)">
          <Input
            className="w-24"
            value={longer}
            onChangeText={setLonger}
            keyboardType="number-pad"
            maxFontSizeMultiplier={2}
            placeholder="Any"
            accessibilityLabel="Longer than, in minutes"
          />
        </Row>
        <ChoiceRow
          title="On the phone"
          value={rules.downloaded}
          choices={DOWNLOADED_CHOICES}
          onChange={(downloaded) => change({ downloaded })}
        />
        <SwitchRow
          title="Saved only"
          checked={rules.starredOnly}
          onChange={(starredOnly) => change({ starredOnly })}
        />

        <Heading>Order and downloads</Heading>
        <ChoiceRow
          title="Order"
          value={draft.sort}
          choices={SORT_CHOICES}
          onChange={(sort) => setDraft({ ...draft, sort })}
        />
        <SwitchRow
          title="Download the first episodes"
          body="Keeps the first 5 episodes of this playlist downloaded, on Wi-Fi only."
          checked={draft.autoDownload}
          onChange={(autoDownload) => setDraft({ ...draft, autoDownload })}
        />

        {creating ? null : (
          <Button
            variant="ghost"
            className="mt-6"
            accessibilityLabel="Delete the playlist"
            onPress={confirmDelete}
          >
            <Text className="text-destructive">Delete playlist</Text>
          </Button>
        )}
      </KeyboardAwareScrollView>
      <ScreenBar
        title={creating ? "New playlist" : "Edit playlist"}
        right={
          <Stack.Toolbar.Button
            {...barWord("Save", "checkmark")}
            variant="done"
            disabled={saving}
            accessibilityLabel="Save the playlist"
            onPress={save}
          />
        }
      />
    </>
  )
}
