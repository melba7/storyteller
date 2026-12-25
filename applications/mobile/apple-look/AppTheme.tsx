// LOFI-FORK: the app's own colours around both halves (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode, useEffect } from "react"

import { usePodcastsTheme } from "@/podcasts/usePodcastsTheme"

import { ThemeScope } from "./ThemeScope"
import { measureCoversAhead } from "./measureAhead"

/**
 * Stands around everything but the reading page: Apple's black or white, or the theme chosen under
 * Appearance. The reading themes (Day, Night, Sepia and Mo's own) do not reach in here.
 */
export function AppTheme({ children }: { children: ReactNode }) {
  const { name } = usePodcastsTheme()
  // The pages in a cover's colour are part of the look, so their colours are made ready from here
  useEffect(measureCoversAhead, [])
  return <ThemeScope name={name}>{children}</ThemeScope>
}
