// LOFI-FORK: the Apple Podcasts look for the Books side (see FORK.md).

/** iOS's size for a page's large title at the phone's normal text size. */
const LARGE_TITLE = 34
/** The same beside an iPhone Duo's strip, where the title stands in the row of the clock. */
const BESIDE_STRIP = 28

/**
 * The size of a page's large title for the phone's text size: 36 on Mo's phone, and 30 beside the
 * strip. The native header leaves a title with a colour of its own at 34, so with very large text it
 * was smaller than the headings under it. iOS lets large titles grow at about half the pace of the
 * text; here up to one and a half times.
 */
export function largeTitleSize(fontScale: number, strip = false): number {
  const [size, pace] = strip ? [BESIDE_STRIP, 0.59] : [LARGE_TITLE, 0.45]
  const grown = 1 + (fontScale - 1) * pace
  return Math.round(size * Math.min(1.5, Math.max(1, grown)))
}

/** The most a title in the bar's row grows, as the title of the app's own sheets. */
const MOST = 1.5

/**
 * The size of the small title of a sheet's page: 19 on Mo's phone, as in the sheets the app draws
 * itself (apple-look/SheetTop.tsx). iOS does not make a bar's title larger with the text.
 */
export function sheetTitleSize(fontScale: number): number {
  return Math.round(16.99 * Math.min(MOST, fontScale))
}
