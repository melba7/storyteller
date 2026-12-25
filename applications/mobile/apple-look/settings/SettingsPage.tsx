// LOFI-FORK: the frame of every page of settings (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { ScrollView, View } from "react-native"
import { KeyboardAwareScrollView } from "react-native-keyboard-controller"

import { SheetGroups, groupedScreenClass } from "@/apple-look/GroupedList"
import { PageTitle } from "@/apple-look/PageTitle"
import { useTone } from "@/apple-look/Tone"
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
  /** A large title, for the sheet's first page. A page of a tab always has one. */
  large?: boolean
  /** Buttons for the bar, as in `ScreenBar`. A sheet's first page has "Done" without them. */
  left?: ReactNode
  right?: ReactNode
  form?: boolean
  /** A page of a tab, not of a sheet: it has a page's colours and always a way back. */
  inTab?: boolean
  children: ReactNode
}) {
  const tone = useTone()
  const sides = columnSides(usePageFrame())
  // The title stands where the page's text would begin, not over the column in the middle.
  const top = inTab ? (
    <View
      style={{
        marginLeft: -sides.paddingLeft,
        marginRight: -sides.paddingRight,
      }}
    >
      <PageTitle>{title}</PageTitle>
    </View>
  ) : null
  const Bar = inTab ? ScreenBar : SettingsBar
  const page = {
    className: `flex-1 ${inTab ? groupedScreenClass : "bg-sheet"}`,
    contentContainerStyle: { ...sides, flexGrow: 1, paddingBottom: 48 },
    contentInsetAdjustmentBehavior: "automatic" as const,
    // On a page in a cover's colour the groups stand on that.
    style: tone.kind === "cover" ? { backgroundColor: tone.page } : undefined,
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
          {top}
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <ScrollView {...page} contentInsetAdjustmentBehavior="automatic">
          {top}
          {children}
        </ScrollView>
      )}
      <Bar title={title} large={large || inTab} left={left} right={right} />
    </>
  )
  if (inTab) return content
  return <SheetGroups>{content}</SheetGroups>
}
