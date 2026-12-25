// LOFI-FORK: the quiet pills on a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { Bookmark, CircleArrowDown, CircleCheck } from "lucide-react-native"
import { type ReactElement } from "react"
import { View } from "react-native"

import { SmallPill } from "@/apple-look/Buttons"
import { TapMenu } from "@/apple-look/TapMenu"
import { BUTTON } from "@/apple-look/look"
import { type BookWithRelations } from "@/database/books"
import { useListStatusesQuery } from "@/store/localApi"

import {
  type BookEntry,
  type Does,
  downloadEntries,
  entryOf,
  statusEntries,
  statusName,
} from "./bookMenu"
import { downloadLook } from "./bookPage"
import { type Format, carryOn } from "./carryOn"

const GET = { name: "arrow.down.circle", fallback: CircleArrowDown } as const
const HERE = { name: "checkmark.circle", fallback: CircleCheck } as const
const STATUS = { name: "bookmark", fallback: Bookmark } as const

/** A pill is 29 high. What a finger can touch goes this much further, up and down. */
const REACH = (BUTTON.touch - BUTTON.small) / 2

/** What is on the phone, and how the book stands with Mo. Each pill opens a menu. */
export function BookPills({
  book,
  available,
  act,
}: {
  book: BookWithRelations
  available: readonly Format[]
  act: (does: Does) => void
}) {
  const { data: statuses = [] } = useListStatusesQuery()
  // While nothing is on the phone the page's white pill fetches the book.
  const look = carryOn(book) ? downloadLook(book, available) : null
  const { status } = book
  if (!look && !status) return null
  return (
    <View className="flex-row flex-wrap gap-2">
      {look ? (
        <PillMenu
          label="Open download options"
          entries={downloadEntries(book, available)}
          act={act}
        >
          <SmallPill
            label={look.label}
            symbol={look.here ? HERE : GET}
            {...(look.part === undefined ? {} : { heard: look.part })}
            accessibilityLabel={look.label}
          />
        </PillMenu>
      ) : null}
      {status ? (
        <PillMenu
          label={`Reading status, ${statusName(status.name)}`}
          entries={statusEntries(book, statuses)}
          act={act}
        >
          <SmallPill
            label={statusName(status.name)}
            symbol={STATUS}
            accessibilityLabel={statusName(status.name)}
          />
        </PillMenu>
      ) : null}
    </View>
  )
}

function PillMenu({
  label,
  entries,
  act,
  children,
}: {
  label: string
  entries: BookEntry[]
  act: (does: Does) => void
  children: ReactElement
}) {
  return (
    <TapMenu
      trigger={children}
      label={label}
      entries={entries}
      onSelect={(id) => {
        const does = entryOf(entries, id)?.does
        if (does) act(does)
      }}
      style={{ paddingVertical: REACH, marginVertical: -REACH }}
    />
  )
}
