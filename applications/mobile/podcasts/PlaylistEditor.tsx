// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { randomUUID } from "expo-crypto"
import { Stack, useRouter, useSegments } from "expo-router"
import { useEffect, useRef, useState } from "react"
import { Alert } from "react-native"
import { KeyboardAwareScrollView } from "react-native-keyboard-controller"

import { groupedScreenClass } from "@/apple-look/GroupedList"
import { PageTitle } from "@/apple-look/PageTitle"
import {
  deletePlaylist,
  nextPlaylistPosition,
  savePlaylist,
} from "@/modules/podcasts/dbPlaylists"
import { readableError } from "@/modules/podcasts/nativeError"
import { followedOnly } from "@/modules/podcasts/playlistRules"
import {
  type Playlist,
  newPlaylist,
  parseMinutes,
  playlistProblem,
} from "@/modules/podcasts/playlists"
import { tabBase } from "@/modules/podcasts/routes"

import { ListPage } from "./ListPage"
import { InTheRoom } from "./ListState"
import { type Lengths, PlaylistForm } from "./PlaylistForm"
import { PlaylistMissing } from "./PlaylistMissing"
import { RowsSkeleton } from "./RowsSkeleton"
import { useShows } from "./hooks"
import { useBarWord } from "./useBarWord"
import { usePlaylist } from "./usePlaylists"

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
  const [lengths, setLengths] = useState<Lengths>({ shorter: "", longer: "" })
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
      setLengths({
        shorter: shorterThan === null ? "" : String(shorterThan),
        longer: longerThan === null ? "" : String(longerThan),
      })
    }
  }, [creating, existing.data, shows.data, draft])

  const title = creating ? "New Playlist" : "Edit Playlist"
  const source = creating ? "new-playlist" : (`playlist:${id}` as const)

  // The length boxes are text; they become the rules' numbers when saving.
  const finished: Playlist | null = draft && {
    ...draft,
    title: draft.title.trim(),
    rules: {
      ...draft.rules,
      shorterThan: parseMinutes(lengths.shorter),
      longerThan: parseMinutes(lengths.longer),
    },
  }

  async function save() {
    // A second tap before the screen re-draws is ignored, so one playlist is made, not two.
    if (saveStarted.current || !finished) return
    const trouble = playlistProblem(
      finished.title,
      finished.rules,
      finished.autoDownload,
    )
    // An alert, because the button is there wherever the form is scrolled to.
    if (trouble) return Alert.alert("The Playlist Isn’t Ready", trouble)
    saveStarted.current = true
    setSaving(true)
    try {
      await savePlaylist(finished)
      router.back()
    } catch (cause) {
      Alert.alert("The Playlist Couldn’t Be Saved", readableError(cause))
      setSaving(false)
      saveStarted.current = false
    }
  }

  function confirmDelete() {
    Alert.alert(
      `Delete ${finished?.title || "this playlist"}?`,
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
              (cause: unknown) =>
                Alert.alert(
                  "The Playlist Couldn’t Be Deleted",
                  readableError(cause),
                ),
            )
          },
        },
      ],
    )
  }

  return (
    <ListPage
      source={source}
      title={title}
      left={
        <Stack.Toolbar.Button
          {...barWord("Cancel", "xmark")}
          accessibilityLabel="Cancel"
          onPress={() => router.back()}
        />
      }
      buttons={
        <Stack.Toolbar.Button
          {...barWord("Save", "checkmark")}
          variant="done"
          disabled={saving || !draft}
          accessibilityLabel="Save the playlist"
          onPress={save}
        />
      }
    >
      <KeyboardAwareScrollView
        className={`${groupedScreenClass} flex-1`}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
        mode="layout"
        disableScrollOnKeyboardHide
      >
        <PageTitle>{title}</PageTitle>
        {/* One scroll view for all of it: iOS takes its band only off the page's first one. */}
        {draft ? (
          <PlaylistForm
            draft={draft}
            onDraft={setDraft}
            lengths={lengths}
            onLengths={setLengths}
            shows={shows.data ?? []}
            onDelete={creating ? undefined : confirmDelete}
          />
        ) : (
          <InTheRoom>
            {creating ? (
              problem && (
                <PlaylistMissing
                  error={problem}
                  title="The Playlist Couldn’t Be Made"
                />
              )
            ) : existing.loading || shows.loading ? (
              <RowsSkeleton place="card" />
            ) : (
              <PlaylistMissing error={existing.error ?? shows.error} />
            )}
          </InTheRoom>
        )}
      </KeyboardAwareScrollView>
    </ListPage>
  )
}
