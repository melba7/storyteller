// LOFI-FORK: the frame of every page of settings (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { ScrollView } from "react-native"
import { KeyboardAwareScrollView } from "react-native-keyboard-controller"

import { usePageFrame } from "@/podcasts/usePageFrame"

import { SheetGroups } from "../GroupedList"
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
  children,
}: {
  title: string
  /** A large title, for the sheet's first page. */
  large?: boolean
  /** Buttons for the bar, as in `ScreenBar`. A sheet's first page has "Done" without them. */
  left?: ReactNode
  right?: ReactNode
  form?: boolean
  children: ReactNode
}) {
  const sides = columnSides(usePageFrame())
  const page = {
    className: "bg-sheet flex-1",
    contentContainerStyle: { ...sides, flexGrow: 1, paddingBottom: 48 },
    contentInsetAdjustmentBehavior: "automatic" as const,
  }
  return (
    <SheetGroups>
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
      <SettingsBar title={title} large={large} left={left} right={right} />
    </SheetGroups>
  )
}
