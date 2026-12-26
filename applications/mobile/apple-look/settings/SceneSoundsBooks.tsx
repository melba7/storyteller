// LOFI-FORK: the Sounds page's group of books with scene sounds, and how the Mac is doing (see
// FORK.md). The rules are in lofi/sceneSounds.ts.
import { View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { bookHref } from "@/apple-look/bookRoutes"
import { EbookCover } from "@/components/EbookCover"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import {
  type MacBook,
  macLine,
  sceneSoundsFor,
  soundsSummary,
} from "@/lofi/sceneSounds"
import { useSceneSounds } from "@/lofi/useSceneSounds"
import { type LofiStatus } from "@/modules/lofi-score"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { useListBooksQuery } from "@/store/localApi"

import { PICTURE, PICTURE_INSET, PictureRow } from "./PictureRow"
import { FactRow, Problem } from "./rows"
import { useLeaveSheet } from "./useLeaveSheet"

const NO_BOOKS: BookWithRelations[] = []

/** The books first that are being made, then the ready ones, then the rest, each by title. */
const ORDER = { making: 0, stuck: 1, waiting: 2, ready: 3 } as const

export function SceneSoundsBooks({ status }: { status: LofiStatus }) {
  const folder = status.folder.linkedFolder ?? null
  const shared = useSceneSounds(folder)
  const leave = useLeaveSheet()
  const { data: library = NO_BOOKS } = useListBooksQuery()
  if (!folder) return null
  const mac = shared.status
  const books = [...(mac?.books ?? [])].sort(
    (a, b) => ORDER[a.state] - ORDER[b.state] || a.title.localeCompare(b.title),
  )
  // A book asked for that the Mac has not listed yet.
  const asked = shared.requests.filter(
    (r) => !books.some((b) => b.uuid === r.uuid),
  )
  const rows: { uuid: string; title: string; mac?: MacBook }[] = [
    ...books.map((b) => ({ uuid: b.uuid, title: b.title, mac: b })),
    ...asked.map((r) => ({ uuid: r.uuid, title: r.title })),
  ]
  return (
    <GroupedSection
      title="Scene Sounds"
      footer="Ask for a book from the … menu on its page. Your Mac makes the sounds and they arrive here by themselves."
      separatorInset={PICTURE_INSET}
    >
      <FactRow
        title={soundsSummary(mac, folder)}
        line={
          <View className="gap-1">
            {mac?.problem || shared.problem ? (
              <Problem>{mac?.problem ?? shared.problem}</Problem>
            ) : null}
            <Text variant="caption" className="text-muted-foreground">
              {macLine(mac, Date.now())}
            </Text>
          </View>
        }
      />
      {rows.map(({ uuid, title }) => {
        const book = uuid ? library.find((b) => b.uuid === uuid) : undefined
        const shown = sceneSoundsFor(uuid, mac, shared.requests, folder, false)
        // In this list "Scene Sounds" goes without saying: a ready book says when it was made.
        const line =
          shown.kind === "ready"
            ? (shown.detail ?? "Ready")
            : "detail" in shown && shown.detail
              ? `${shown.label} · ${shown.detail}`
              : shown.label
        return (
          <PictureRow
            key={uuid || title}
            title={book?.title ?? title}
            line={line}
            picture={
              <View
                className="bg-secondary overflow-hidden rounded-[5px]"
                style={{ width: PICTURE, height: PICTURE * 1.5 }}
              >
                {book ? <EbookCover book={book} /> : null}
              </View>
            }
            {...(book
              ? { onPress: () => leave(bookHref(lastTabSegments(), book.uuid)) }
              : {})}
          />
        )
      })}
    </GroupedSection>
  )
}
