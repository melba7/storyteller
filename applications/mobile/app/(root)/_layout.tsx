import { Stack } from "expo-router"
import { Platform, useWindowDimensions } from "react-native"
import { useReducedMotion } from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import { largeTitleSize } from "@/apple-look/largeTitle"
import { BackButton } from "@/components/BackButton"
import { usesSystemHeader } from "@/lib/nativeChrome"

/**
 * The JavaScript back button, for platforms that do not draw a system header.
 *
 * A `headerLeft` React view becomes a bar button item with a custom view, and
 * iOS leaves custom views out of the iPhone Duo rail — which pins the whole bar
 * to the top of the screen. iOS screens contribute a native item instead; see
 * `ScreenBackButton`.
 */
function javaScriptBackButton(fallback = "/") {
  return usesSystemHeader
    ? {}
    : {
        headerBackVisible: false,
        headerLeft: () => <BackButton fallback={fallback} />,
      }
}

/** The system's bar of a settings page in a sheet, which has its own title and buttons. */
const sheetBar = {
  headerShown: usesSystemHeader,
  headerTransparent: true,
  headerShadowVisible: false,
  headerBackButtonDisplayMode: "minimal",
} as const

export default function ModalLayout() {
  const modalPresentation = Platform.OS === "android" ? "formSheet" : "modal"
  const reduceMotion = useReducedMotion()
  const primary = useCSSVariable("--color-primary") as string
  const foreground = useCSSVariable("--color-foreground") as string
  const { fontScale } = useWindowDimensions()

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerTintColor: primary,
        headerTitleStyle: { color: foreground },
        headerLargeTitleStyle: {
          color: foreground,
          fontSize: largeTitleSize(fontScale),
        },
        ...(reduceMotion ? { animation: "none" } : {}),
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerShown: usesSystemHeader,
          headerTransparent: true,
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="settings"
        options={{
          headerShown: true,
          headerShadowVisible: false,
          title: "Settings",
          ...javaScriptBackButton(),
        }}
      />
      {/* A swipe back must not lead from Podcasts to Books. The switch at the top does. */}
      <Stack.Screen name="podcasts" options={{ gestureEnabled: false }} />
      {/* The book's paper has a colour of its own, which a slide from the side would show late. */}
      <Stack.Screen
        name="read/[uuid]"
        options={{ gestureEnabled: false, animation: "fade" }}
      />
      <Stack.Screen
        name="navigation-menu"
        options={{
          presentation: "formSheet",
          sheetAllowedDetents: "fitToContents",
          sheetGrabberVisible: false,
          sheetLargestUndimmedDetentIndex: "none",
        }}
      />
      <Stack.Screen
        name="speed-menu"
        options={{
          presentation: "formSheet",
          sheetAllowedDetents: "fitToContents",
          sheetGrabberVisible: false,
          sheetLargestUndimmedDetentIndex: "none",
        }}
      />
      <Stack.Screen
        name="sleep"
        options={{
          presentation: "formSheet",
          sheetAllowedDetents: "fitToContents",
          sheetGrabberVisible: false,
          sheetLargestUndimmedDetentIndex: "none",
        }}
      />
      <Stack.Screen
        name="sounds"
        options={{
          presentation: "formSheet",
          sheetAllowedDetents: "fitToContents",
          sheetGrabberVisible: false,
          sheetLargestUndimmedDetentIndex: "none",
        }}
      />
      <Stack.Screen
        name="reading-settings"
        options={{
          presentation: "formSheet",
          sheetAllowedDetents: "fitToContents",
          sheetGrabberVisible: false,
          // The page itself shows what a setting does.
          sheetLargestUndimmedDetentIndex: "last",
        }}
      />
      <Stack.Screen
        name="footnote"
        options={{
          presentation: "formSheet",
          sheetAllowedDetents: "fitToContents",
          sheetGrabberVisible: false,
          sheetLargestUndimmedDetentIndex: "last",
        }}
      />
      <Stack.Screen
        name="book/[uuid]"
        options={{ headerShown: usesSystemHeader, title: "" }}
      />
      <Stack.Screen name="shelf/[type]" />
      <Stack.Screen name="author/[uuid]" />
      <Stack.Screen
        name="server"
        options={{
          headerShown: true,
          headerShadowVisible: false,
          title: "Select server",
          ...javaScriptBackButton("/settings"),
        }}
      />
      <Stack.Screen
        name="listen/[uuid]"
        options={{
          presentation: "transparentModal",
          animation: reduceMotion ? "fade" : "slide_from_bottom",
          contentStyle: { backgroundColor: "transparent" },
        }}
      />
      <Stack.Screen
        name="custom-theme/index"
        options={{
          presentation: modalPresentation,
          sheetShouldOverflowTopInset: true,
          ...sheetBar,
        }}
      />
      <Stack.Screen
        name="custom-theme/new"
        options={{
          presentation: modalPresentation,
          sheetShouldOverflowTopInset: true,
          ...sheetBar,
        }}
      />
      <Stack.Screen
        name="custom-theme/[name]"
        options={{
          presentation: modalPresentation,
          sheetShouldOverflowTopInset: true,
          ...sheetBar,
        }}
      />
      <Stack.Screen
        name="custom-fonts"
        options={{
          presentation: modalPresentation,
          sheetShouldOverflowTopInset: true,
          ...sheetBar,
        }}
      />
      {/* It only leads to the account sheet, whose page the log is. */}
      <Stack.Screen name="log" options={{ animation: "none" }} />
    </Stack>
  )
}
