import { Stack as RouterStack } from "expo-router"
import { LibraryBig } from "lucide-react-native"
import { type ComponentProps, type ReactNode } from "react"
import { View } from "react-native"

import { LargeTitleBar } from "@/apple-look/LargeTitleBar"
import { BooksGrid } from "@/apple-look/books/BooksGrid"
import { useLongTitle } from "@/apple-look/useLongTitle"
import { type BookWithRelations } from "@/database/books"
import { usesSystemHeader } from "@/lib/nativeChrome"

import { BackButton } from "./BackButton"
import { MiniPlayerWidget } from "./MiniPlayerWidget"
import { ScreenBackButton } from "./ScreenBackButton"
import { Stack } from "./ui/Stack"
import { Text } from "./ui/text"

interface Props {
  title: string
  books: BookWithRelations[]
  /** What the page shows when there are no books. */
  empty?: ComponentProps<typeof BooksGrid>["empty"]
  header?: ReactNode
  refreshable?: boolean
  /** False while the author, the series or whatever the books are of is still read. */
  ready?: boolean
  /** The author or the series whose page this is (apple-look/books/tileWords.ts). */
  about?: ComponentProps<typeof BooksGrid>["about"]
}

export function BookGrid({
  title,
  books,
  empty = {
    icon: LibraryBig,
    title: "No Books Here",
    body: "Books show here once your library has them.",
  },
  header,
  refreshable = true,
  ready = true,
  about,
}: Props) {
  const { long, bar } = useLongTitle(title)
  const grid = (
    <BooksGrid
      {...(usesSystemHeader ? { title, long } : {})}
      books={books}
      empty={empty}
      refreshable={refreshable}
      ready={ready}
      about={about}
      {...(header && usesSystemHeader ? { header } : {})}
    />
  )

  if (usesSystemHeader) {
    // The list comes first so that iOS can shrink the large title as it scrolls.
    return (
      <>
        {grid}
        {/* Header options rather than views, so that iOS is free to host the
            bar — and the back action in particular — in the iPhone Duo rail. */}
        <RouterStack.Header style={{ shadowColor: "transparent" }} />
        <LargeTitleBar {...bar} title={title} />
        <ScreenBackButton />
        <MiniPlayerWidget />
      </>
    )
  }

  return (
    <Stack className="pt-safe flex-1 items-stretch">
      <View className="px-safe-or-2 w-full flex-row items-center justify-start gap-2 self-start">
        <BackButton />

        <Text className="my-2" variant="h3">
          {title}
        </Text>
      </View>

      {header}

      {grid}
      <MiniPlayerWidget />
    </Stack>
  )
}
