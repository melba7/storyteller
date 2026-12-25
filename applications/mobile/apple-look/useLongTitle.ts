// LOFI-FORK: whether a page's name fits in one line (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { useWindowDimensions } from "react-native"

import { titleLines } from "@/modules/podcasts/episodePage"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { useWhenSeen } from "./useWhenSeen"

/** A page's title grows no further than this (apple-look/PageTitle.tsx). */
const MOST_SCALE = 1.5

/**
 * The name of an author or a series can need more than one line, counted here from its letters. iOS
 * cuts a title off after the first one, so then the page draws it (`<PageTitle whole>`), and `bar` is
 * what its `ScreenBar` needs to know. A short one stays iOS's, which shrinks it into the bar.
 */
export function useLongTitle(title: string) {
  const { width } = usePageFrame()
  const { fontScale } = useWindowDimensions()
  // Beside a strip a large title is always drawn by the page.
  const strip = useWhenSeen(useVerticalBarEdgeIOS()) !== null
  const long = titleLines(title, width, Math.min(MOST_SCALE, fontScale)) > 1
  return { long, bar: { large: strip || !long, titleHidden: long } }
}
