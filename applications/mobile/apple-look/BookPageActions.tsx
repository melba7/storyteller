// LOFI-FORK: the buttons of a book's page: the pills and the row of squares (see FORK.md).
import { useRouter } from "expo-router"
import {
  ArrowDown,
  BookOpen,
  Bookmark,
  CircleArrowDown,
  CircleCheck,
  Clock,
  Flag,
  Headphones,
  Library,
  Square,
  X,
} from "lucide-react-native"
import { Pressable, View } from "react-native"

import { Menu, type MenuAction } from "@/components/ui/menu"
import { type BookWithRelations } from "@/database/books"
import { type Status } from "@/database/statuses"
import { pushOnce } from "@/modules/podcasts/routes"
import { type UUID } from "@/uuid"

import { PillButton } from "./PillButton"
import { SquareAction } from "./SquareAction"
import {
  type Format,
  downloadEntries,
  downloadPill,
  downloadSquare,
  listenPill,
  readPill,
  statusSymbol,
} from "./bookPageActions"
import { bookProgress } from "./bookProgress"

const STATUS_ICONS = {
  later: { name: "bookmark", fallback: Bookmark },
  reading: { name: "clock", fallback: Clock },
  finished: { name: "flag.checkered", fallback: Flag },
} as const

/** A clear button over a face that only draws, so that the menu opens from the face. */
function MenuOver({
  label,
  actions,
}: {
  label: string
  actions: MenuAction[]
}) {
  return (
    <Menu actions={actions} style={{ flex: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{ flex: 1 }}
      />
    </Menu>
  )
}

export function BookPageActions({
  book,
  availableFormats,
  statuses,
  onDownload,
  onCancel,
  onRemove,
  onStatus,
}: {
  book: BookWithRelations
  availableFormats: Format[]
  statuses: Status[] | undefined
  onDownload: (format: Format) => void
  onCancel: (format: Format) => void
  /** Asks before the files go. */
  onRemove: (format: Format) => void
  onStatus: (statusUuid: UUID) => void
}) {
  const router = useRouter()
  const { fraction } = bookProgress(book)
  const listen = listenPill(book, fraction)
  const read = readPill(book, fraction)
  const pill = downloadPill(book, availableFormats)
  const square = downloadSquare(book, availableFormats)
  const { status, collections } = book
  const [collection, ...moreCollections] = collections

  const act = { download: onDownload, cancel: onCancel, remove: onRemove }
  const downloads: MenuAction[] = downloadEntries(book, availableFormats).map(
    ({ format, title, action, disabled }) => ({
      id: `download-${format}`,
      title,
      ...(action === "remove"
        ? { attributes: { destructive: true } }
        : disabled
          ? { attributes: { disabled: true } }
          : {}),
      onPress: () => {
        if (!disabled) act[action](format)
      },
    }),
  )

  function open(pathname: "/listen/[uuid]" | "/read/[uuid]", format: Format) {
    pushOnce(router, { pathname, params: { uuid: book.uuid, format } })
  }

  function openCollection(uuid: UUID) {
    pushOnce(router, { pathname: "/collection/[uuid]", params: { uuid } })
  }

  const downloadIcon =
    square?.progress != null
      ? square.menu
        ? { name: "arrow.down" as const, fallback: ArrowDown }
        : { name: "stop.fill" as const, fallback: Square, filled: true }
      : square?.label === "On phone"
        ? { name: "checkmark.circle" as const, fallback: CircleCheck }
        : { name: "arrow.down.circle" as const, fallback: CircleArrowDown }

  return (
    // No wider than the Continue card, so the pills don't stretch across an open Duo.
    <View className="w-full max-w-[430px] gap-2.5 self-center">
      {listen || read ? (
        <View className="flex-row gap-2.5">
          {listen ? (
            <PillButton
              className="flex-1"
              tone="filled"
              label={listen.label}
              icon={{ name: "headphones", fallback: Headphones }}
              accessibilityLabel={`Listen to ${book.title}`}
              onPress={() => open("/listen/[uuid]", listen.format)}
            />
          ) : null}
          {read ? (
            <PillButton
              className="flex-1"
              tone={listen ? "tinted" : "filled"}
              label={read.label}
              icon={{ name: "book", fallback: BookOpen }}
              accessibilityLabel={`Read ${book.title}`}
              onPress={() => open("/read/[uuid]", read.format)}
            />
          ) : null}
        </View>
      ) : null}
      {pill && !pill.menu ? (
        <PillButton
          tone={pill.action === "cancel" ? "tinted" : "filled"}
          label={pill.label}
          icon={
            pill.action === "cancel"
              ? { name: "xmark", fallback: X }
              : { name: "arrow.down", fallback: ArrowDown }
          }
          accessibilityLabel={pill.accessibilityLabel}
          onPress={() => act[pill.action](pill.format)}
        />
      ) : null}
      {pill?.menu ? (
        <View>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <PillButton
              tone="filled"
              label={pill.label}
              icon={{ name: "arrow.down", fallback: ArrowDown }}
              accessibilityLabel={pill.accessibilityLabel}
              onPress={() => {}}
            />
          </View>
          <View className="absolute inset-0">
            <MenuOver label={pill.accessibilityLabel} actions={downloads} />
          </View>
        </View>
      ) : null}
      <View className="flex-row gap-2.5">
        {square?.menu === false ? (
          <SquareAction
            label={square.label}
            icon={downloadIcon}
            progress={square.progress}
            accessibilityLabel={square.accessibilityLabel}
            onPress={() => act[square.action](square.format)}
          />
        ) : null}
        {square?.menu ? (
          <SquareAction
            label={square.label}
            icon={downloadIcon}
            progress={square.progress}
          >
            <MenuOver label={square.accessibilityLabel} actions={downloads} />
          </SquareAction>
        ) : null}
        {status ? (
          <SquareAction
            label={status.name}
            icon={STATUS_ICONS[statusSymbol(status.name)]}
          >
            <MenuOver
              label={`Reading status, ${status.name}`}
              actions={(statuses ?? []).map((option) => ({
                id: option.uuid,
                title: option.name,
                state: option.uuid === status.uuid ? "on" : "off",
                onPress: () => onStatus(option.uuid),
              }))}
            />
          </SquareAction>
        ) : null}
        {collection && !moreCollections.length ? (
          <SquareAction
            label="Collections"
            icon={{ name: "rectangle.stack", fallback: Library }}
            // Not the words of the collection's button further down.
            accessibilityLabel={`Collections, ${collection.name}`}
            onPress={() => openCollection(collection.uuid)}
          />
        ) : null}
        {moreCollections.length ? (
          <SquareAction
            label="Collections"
            icon={{ name: "rectangle.stack", fallback: Library }}
          >
            <MenuOver
              label="Open collections menu"
              actions={collections.map(({ uuid, name }) => ({
                id: uuid,
                title: name,
                onPress: () => openCollection(uuid),
              }))}
            />
          </SquareAction>
        ) : null}
      </View>
    </View>
  )
}
