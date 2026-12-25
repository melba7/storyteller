// LOFI-FORK: a sheet over the reader, in the reading theme (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"

import { useReaderFormSheetBottomInset } from "@/components/toolbarItems/readerFormSheetLayout"

import { SheetGroups } from "@/apple-look/GroupedList"
import { ReaderTheme } from "@/apple-look/ReaderTheme"
import { SheetTop, useSheetFrame } from "@/apple-look/SheetTop"
import { SheetTone } from "@/apple-look/Tone"

/**
 * iOS's own top with the title, and below it what the sheet holds. `height` is the sheet's own, or
 * undefined for one that is as high as what is in it. A player opens some of these sheets too, and
 * they have the app's colours there: `overPages` is false then.
 */
export function ReaderSheet({
  title,
  onBack,
  height: own,
  overPages = true,
  children,
}: {
  title: string
  /** For a page inside the sheet. */
  onBack?: (() => void) | undefined
  height: number | undefined
  overPages?: boolean
  children: ReactNode
}) {
  const { height, sides } = useSheetFrame(own, true)
  const bottomInset = useReaderFormSheetBottomInset()
  const sheet = (
    <SheetTone>
      <SheetGroups>
        <View
          className="bg-sheet overflow-hidden"
          style={{ height, marginBottom: -bottomInset, ...sides }}
        >
          <SheetTop title={title} onBack={onBack} />
          {children}
        </View>
      </SheetGroups>
    </SheetTone>
  )
  return overPages ? <ReaderTheme>{sheet}</ReaderTheme> : sheet
}
