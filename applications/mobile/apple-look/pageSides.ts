// LOFI-FORK: how far from the side a page starts (see FORK.md).

/**
 * From this window width on (the big iPhones, both screens of the Duo, an iPad) iOS puts a page's
 * large title 20 pt from the side instead of 16, so all that stands under it starts there too.
 * The `plus:` classes change at the same width (see podcasts/themes.css).
 */
export const PLUS_FROM = 414

/** How far from the side iOS puts a page's large title. The open Duo has its own (foldRules.ts). */
export function pageSide(windowWidth: number): number {
  return windowWidth >= PLUS_FROM ? 20 : 16
}
