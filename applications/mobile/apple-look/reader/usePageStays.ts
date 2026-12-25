// LOFI-FORK: see pageStays.ts, which has the rule and its tests.
import { useState } from "react"

import { useAppSelector } from "@/store/appState"
import { getIsPlaying } from "@/store/selectors/bookshelfSelectors"

import { pageStays } from "./pageStays"

/** Whether the reader has its page now. `inFront` is false while the app is in the background. */
export function usePageStays(inFront: boolean): boolean {
  const isPlaying = useAppSelector(getIsPlaying)
  const [stayed, setStayed] = useState(inFront)
  const stays = pageStays(stayed, inFront, isPlaying)
  if (stays !== stayed) setStayed(stays)
  return stays
}
