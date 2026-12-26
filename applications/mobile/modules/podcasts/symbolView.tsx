// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The app's symbols as a native view (SymbolView.swift). It is null where the app does not have it:
// Android, the web, and a build made before it.
import {
  requireNativeViewManager,
  requireOptionalNativeModule,
} from "expo-modules-core"
import type { ComponentType } from "react"
import type { ProcessedColorValue, StyleProp, ViewStyle } from "react-native"

type SymbolModule = {
  measure: (
    name: string,
    points: number,
    weight: string,
  ) => [width: number, height: number] | null
}

type SymbolViewProps = {
  name: string
  points: number
  weight: string
  tint?: ProcessedColorValue | null | undefined
  moves?: boolean
  pointerEvents?: "none"
  style?: StyleProp<ViewStyle>
}

const native = requireOptionalNativeModule<SymbolModule>("PodcastsSymbol")

export const SymbolView: ComponentType<SymbolViewProps> | null =
  native === null ? null : requireNativeViewManager("PodcastsSymbol")

const sizes = new Map<string, readonly [number, number]>()

/** How wide and high a symbol is, asked once for each. */
export function symbolSize(
  name: string,
  points: number,
  weight: string,
): readonly [number, number] {
  const key = `${name} ${points} ${weight}`
  const known = sizes.get(key)
  if (known) return known
  const size = native?.measure(name, points, weight) ?? [points, points]
  sizes.set(key, size)
  return size
}
