// LOFI-FORK: a book's scene sounds: the line on its page, the menu entry that asks the Mac for
// them, and the row in the sounds sheet (see FORK.md). The rules are in sceneSounds.ts.
import { skipToken } from "@reduxjs/toolkit/query"
import { AudioLines } from "lucide-react-native"
import { Alert, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { ActionRow, FactRow } from "@/apple-look/settings/rows"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"
import { useGetBookQuery } from "@/store/localApi"
import { type UUID } from "@/uuid"

import { type SceneSounds, sceneSoundsFor } from "./sceneSounds"
import { useLofiAtmosphere } from "./useLofiAtmosphere"
import { useSceneSounds } from "./useSceneSounds"

type Book = { uuid: string; title: string; readaloud?: unknown }

/** What the book's page and its menu need: null where the sounds are not offered. */
export function useSceneSoundsOf(book: Book | null | undefined) {
  // A book's page needs no quick updates: the shared status is read every minute anyway.
  const { available, status } = useLofiAtmosphere(book ? 30_000 : null)
  const folder = status?.folder.linkedFolder ?? null
  const shared = useSceneSounds(folder)
  if (!available || !status || !book?.readaloud) return null
  const hasTrack = status.book?.id === book.uuid && status.atmosphere.track
  const shown = sceneSoundsFor(
    book.uuid,
    shared.status,
    shared.requests,
    folder,
    hasTrack,
  )
  // Without a linked folder the phone can neither ask nor hear back: say nothing but what it has.
  if (!folder && shown.kind !== "ready") return null
  const requested = shared.requests.some((r) => r.uuid === book.uuid)
  return {
    shown,
    requested,
    problem: shared.problem,
    ask: () => confirmAsk(book, shared.ask),
    cancel: () => void shared.ask(book, false),
  }
}

export type SceneSoundsOf = NonNullable<ReturnType<typeof useSceneSoundsOf>>

/** Asking costs some of the Claude plan's usage on the Mac, so it is asked first. */
function confirmAsk(
  book: Book,
  ask: (
    book: { uuid: string; title: string },
    want: boolean,
  ) => Promise<string | null>,
) {
  Alert.alert(
    "Add Scene Sounds?",
    `Your Mac reads “${book.title}” with your Claude plan and picks the sounds for every scene. A novel takes about an hour and uses some of the plan’s limit. The sounds arrive on this phone by themselves.`,
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Add",
        onPress: () => {
          void ask({ uuid: book.uuid, title: book.title }, true).then(
            (problem) => {
              if (problem) Alert.alert("Couldn’t Ask Your Mac", problem)
            },
          )
        },
      },
    ],
  )
}

/** The "…" menu's entry, or null when there is nothing to do. */
export function sceneSoundsEntry(of: SceneSoundsOf | null): {
  id: string
  title: string
  icon: string
  run: () => void
} | null {
  if (!of) return null
  switch (of.shown.kind) {
    case "none":
      return {
        id: "scene-sounds",
        title: "Add Scene Sounds",
        icon: "waveform",
        run: of.ask,
      }
    case "stuck":
      return {
        id: "scene-sounds",
        title: "Try Scene Sounds Again",
        icon: "arrow.clockwise",
        run: of.ask,
      }
    case "waiting":
      return of.requested
        ? {
            id: "scene-sounds",
            title: "Don’t Add Scene Sounds",
            icon: "xmark",
            run: of.cancel,
          }
        : null
    default:
      return null
  }
}

function words(shown: SceneSounds): string {
  return "detail" in shown && shown.detail
    ? `${shown.label} · ${shown.detail}`
    : shown.label
}

/** One quiet line on the book's page: "Scene Sounds · Made 2 days ago". Nothing when it has none. */
export function SceneSoundsLine({ book }: { book: Book }) {
  const tone = useTone()
  const of = useSceneSoundsOf(book)
  if (!of || of.shown.kind === "none") return null
  const said = words(of.shown)
  return (
    <View
      className="flex-row items-center gap-1.5 pt-1.5"
      accessible
      accessibilityLabel={said}
    >
      <SFIcon
        name="waveform"
        fallback={AudioLines}
        size={13}
        color={tone.facts}
      />
      <Text
        variant="caption"
        className="shrink"
        style={{ color: tone.facts, fontVariant: ["tabular-nums"] }}
      >
        {said}
      </Text>
    </View>
  )
}

/** The sounds sheet's row for the open book, where it has no sounds yet or they are coming. */
export function SceneSoundsSheetRow({ bookId }: { bookId: string | null }) {
  const { data: book } = useGetBookQuery(
    bookId ? { uuid: bookId as UUID } : skipToken,
  )
  const of = useSceneSoundsOf(book)
  if (!of || of.shown.kind === "ready") return null
  const entry = sceneSoundsEntry(of)
  const detail = "detail" in of.shown ? of.shown.detail : undefined
  if (entry) {
    return (
      <ActionRow
        title={entry.title}
        line={detail ?? "Your Mac picks the sounds for every scene"}
        symbol={{ name: entry.icon as "waveform", fallback: AudioLines }}
        onPress={entry.run}
      />
    )
  }
  return <FactRow title={of.shown.label} line={detail} />
}
