// LOFI-FORK: the Apple Podcasts look for the Books side (see FORK.md).

/** iOS's size for a page's large title at the phone's normal text size. */
const LARGE_TITLE = 34

/**
 * The size of a page's large title for the phone's text size. The native header leaves a title with
 * a colour of its own at 34, so with very large text it was smaller than the headings under it.
 * iOS lets large titles grow at a little under half the pace of the text; here up to one and a half
 * times.
 */
export function largeTitleSize(fontScale: number): number {
  const grown = 1 + (fontScale - 1) * 0.45
  return Math.round(LARGE_TITLE * Math.min(1.5, Math.max(1, grown)))
}
