// LOFI-FORK: the bar of a Books page, which is the bar of every page (see FORK.md).
import { ScreenBar, type ScreenBarProps } from "@/podcasts/ScreenBar"

/** The same bar as in Podcasts, under the name that the Books pages know it by. */
export function LargeTitleBar(props: ScreenBarProps) {
  return <ScreenBar {...props} />
}
