// LOFI-FORK: the bar of a settings page (see docs/POLISH-DESIGN.md, FORK.md).
import { Stack, useNavigation, useRoute, useRouter } from "expo-router"
import { type ReactElement, use } from "react"
import { useWindowDimensions } from "react-native"
import { useCSSVariable } from "uniwind"

import { sheetTitleSize } from "@/apple-look/largeTitle"

import { InOwnSheet } from "./OwnSheet"

/**
 * The title, 19 semibold in the bar's row, and the way out at the leading top: iOS's own way back,
 * or on the first page of a sheet the round X (Settings, and a page that is opened by itself, such as
 * Custom Fonts from the reader). A closed iPhone Duo has it at the top of the strip.
 */
export function SettingsBar({
  title,
  left,
  right,
}: {
  title: string
  /** X as Cancel, on a page that saves something. It has the filled check at the right. */
  left?: ReactElement | undefined
  /** Buttons and menus, each with a key: iOS's bar finds them in an array, but not in a fragment. */
  right?: ReactElement | readonly ReactElement[] | undefined
}) {
  const router = useRouter()
  const navigation = useNavigation()
  const route = useRoute()
  const { fontScale } = useWindowDimensions()
  const color = useCSSVariable("--color-foreground") as string
  const alone = use(InOwnSheet)
  // By its key, not by the state's index: a page that has just come still sees the state before it.
  const first = alone || navigation.getState()?.routes[0]?.key === route.key
  const close = (
    <Stack.Toolbar.Button
      icon="xmark"
      accessibilityLabel="Close"
      // The whole sheet goes, also when it is the account sheet's own stack that is asked.
      onPress={() => (alone ? router.back() : navigation.getParent()?.goBack())}
    />
  )
  const atTheLeft = left ?? (first ? close : undefined)
  return (
    <>
      <Stack.Title
        style={{
          fontSize: sheetTitleSize(fontScale),
          fontWeight: "600",
          color,
        }}
      >
        {title}
      </Stack.Title>
      {atTheLeft ? (
        <Stack.Toolbar placement="left">{atTheLeft}</Stack.Toolbar>
      ) : null}
      {right ? <Stack.Toolbar placement="right">{right}</Stack.Toolbar> : null}
    </>
  )
}
