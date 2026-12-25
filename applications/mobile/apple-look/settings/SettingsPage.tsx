// LOFI-FORK: the frame of every page of settings (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { ScrollView } from "react-native"
import { KeyboardAwareScrollView } from "react-native-keyboard-controller"

import { SheetGroups, groupedScreenClass } from "@/apple-look/GroupedList"
import { SheetTone } from "@/apple-look/Tone"
import { ScreenBar } from "@/podcasts/ScreenBar"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { SettingsBar } from "./SettingsBar"
import { columnSides } from "./column"

/**
 * One column of groups under iOS's own bar, on the ground that lets the groups stand out. On a wide
 * sheet the column stays in the middle. `form` is for a page with a field to type in: the page then
 * makes room for the keyboard.
 */
export function SettingsPage({
  title,
  large = false,
  left,
  right,
  form = false,
  inTab = false,
  children,
}: {
  title: string
  /** A large title, for the sheet's first page. */
  large?: boolean
  /** Buttons for the bar, as in `ScreenBar`. A sheet's first page has "Done" without them. */
  left?: ReactNode
  right?: ReactNode
  form?: boolean
  /** A page of a tab, not of a sheet: it has a page's colours and always a way back. */
  inTab?: boolean
  children: ReactNode
}) {
  const sides = columnSides(usePageFrame())
  const Bar = inTab ? ScreenBar : SettingsBar
  const page = {
    className: `flex-1 ${inTab ? groupedScreenClass : "bg-sheet"}`,
    contentContainerStyle: { ...sides, flexGrow: 1, paddingBottom: 48 },
    contentInsetAdjustmentBehavior: "automatic" as const,
  }
  const content = (
    <>
      {form ? (
        <KeyboardAwareScrollView
          {...page}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          mode="layout"
          disableScrollOnKeyboardHide
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <ScrollView {...page} contentInsetAdjustmentBehavior="automatic">
          {children}
        </ScrollView>
      )}
      <Bar title={title} large={large} left={left} right={right} />
    </>
  )
  if (inTab) return content
  return (
    <SheetTone>
      <SheetGroups>{content}</SheetGroups>
    </SheetTone>
  )
}
