// LOFI-FORK: the bar of every page, in both halves of the app (see docs/POLISH-DESIGN.md,
// FORK.md).
import { Stack, useRouter } from "expo-router"
import { useHeaderHeight } from "expo-router/react-navigation"
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { CircleUserRound } from "lucide-react-native"
import { Children, Fragment, type ReactNode, isValidElement } from "react"
import { Pressable, ScrollView, useWindowDimensions } from "react-native"
import { useCSSVariable } from "uniwind"

import { useStandingFold } from "@/apple-look/Halves"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { largeTitleSize } from "@/apple-look/largeTitle"
import { fillsScreen } from "@/apple-look/sheetFrame"
import { useWhenSeen } from "@/apple-look/useWhenSeen"
import { ACCOUNT_HREF, pushOnce } from "@/modules/podcasts/routes"

import { SFIcon } from "./SFIcon"
import { dotsLast, foldBarItems } from "./foldBarItems"

export interface ScreenBarProps {
  title: string
  /**
   * Toolbar items for the left side: `Stack.Toolbar.Button`, `Stack.Toolbar.Menu` or a
   * `Stack.Toolbar.View` around React content. Without it the native back button shows.
   */
  left?: ReactNode
  /**
   * Toolbar items for the right side, as `left`: the page's main action first, then the others, at
   * most three. A menu with the symbol "ellipsis" always stands last.
   */
  right?: ReactNode
  /** A large title that leaves with the page; otherwise a small one that stays. */
  large?: boolean
  /**
   * The round account button at the right end of the title's row (a tab root's): it opens Profile
   * as a sheet.
   */
  account?: boolean
  /** Keeps the title for VoiceOver and the back button but draws none. */
  titleHidden?: boolean
  /**
   * The page has two halves on the open phone (apple-look/Halves.tsx). iOS would draw the title
   * over the left one, so the lists have a `PaneTitle` there and the bar draws none.
   */
  halves?: boolean
}

/**
 * The elements of `node` with fragments opened up. A toolbar finds its buttons and menus
 * by their type among its direct children, so a fragment around them would hide them.
 */
function toolbarItems(node: ReactNode): ReactNode[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? toolbarItems(child.props.children)
      : [child],
  )
}

/**
 * The account button. iOS puts a bar's symbols into an iPhone Duo's strip and leaves our own views
 * in the title's row, where Apple's apps have the account picture. It draws the glass around it.
 */
function AccountButton() {
  const router = useRouter()
  const foreground = useCSSVariable("--color-foreground") as string
  return (
    <Pressable
      className="size-9 items-center justify-center active:opacity-60"
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel="Account and settings"
      onPress={() => pushOnce(router, ACCOUNT_HREF)}
    >
      <SFIcon
        name="person.crop.circle"
        size={24}
        color={foreground}
        fallback={CircleUserRound}
      />
    </Pressable>
  )
}

/**
 * The top bar of a page: the stack's native header. The title is drawn by iOS in the system font,
 * bold, in the row of the bar's buttons (modules/podcasts/ios/PageTitleGuard.swift); `left` and
 * `right` fill the header's toolbar. A large title leaves with the page only when the screen's first
 * child is a scroll view with `contentInsetAdjustmentBehavior` "automatic".
 */
export function ScreenBar({
  title,
  left,
  right,
  large = false,
  account = false,
  titleHidden = false,
  halves = false,
}: ScreenBarProps) {
  const foreground = useCSSVariable("--color-foreground") as string
  const { fontScale } = useWindowDimensions()
  const window = useWindowFrame()
  const strip = useWhenSeen(useVerticalBarEdgeIOS())
  const inHalves = useStandingFold() !== null && halves
  const lowStrip = strip !== null && fillsScreen(window)
  const leftItems = toolbarItems(left)
  const ownItems = dotsLast(toolbarItems(right))
  const rightItems = [
    // A tab's root has no way back, so its own buttons fit beside the tabs.
    ...(lowStrip && !account ? foldBarItems(ownItems) : ownItems),
    // Without a strip they stand in one row, and the account's button has a circle of its own.
    ...(account && strip === null && ownItems.length > 0
      ? [<Stack.Toolbar.Spacer key="apart" width={12} />]
      : []),
    ...(account
      ? [
          <Stack.Toolbar.View key="account">
            <AccountButton />
          </Stack.Toolbar.View>,
        ]
      : []),
  ]
  // A hidden title is drawn in no colour rather than swapped for a custom header title: options set
  // through Stack.Screen stay after it unmounts, so the title could never come back. VoiceOver
  // still reads it.
  const color = titleHidden || inHalves ? "transparent" : foreground
  return (
    <>
      <Stack.Title
        large={large}
        style={{ fontWeight: "700", color }}
        largeStyle={{
          fontWeight: "700",
          fontSize: largeTitleSize(fontScale, strip !== null),
          color: inHalves ? "transparent" : foreground,
        }}
      >
        {title}
      </Stack.Title>
      {leftItems.length > 0 ? (
        <Stack.Toolbar placement="left">{leftItems}</Stack.Toolbar>
      ) : null}
      {rightItems.length > 0 ? (
        <Stack.Toolbar placement="right">{rightItems}</Stack.Toolbar>
      ) : null}
    </>
  )
}

/**
 * Wraps a screen's loading or message state, which has no list of its own, so the content
 * starts below the transparent header, not under it, and stays clear of what iOS keeps at the
 * sides (the folded Duo's strip of buttons). It is as high as the room between the bars, so that
 * what stands in its middle stands in the middle of what Mo sees.
 */
export function BelowBar({ children }: { children: ReactNode }) {
  const { left, right, height } = useWindowFrame()
  const above = useHeaderHeight()
  // The mini player, and under it the tabs where they do not stand in a strip at the side.
  const below = left + right > 0 ? 72 : 139
  return (
    <ScrollView
      className="bg-background flex-1"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        minHeight: height - above - below,
        paddingLeft: left,
        paddingRight: right,
      }}
    >
      {children}
    </ScrollView>
  )
}
