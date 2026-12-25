// LOFI-FORK: when a page that was opened has come (see FORK.md).

/** The slide is well on its way by then. iOS says that it starts before its first picture is there. */
export const SLIDES_MS = 250
/** For a page that comes without a slide. */
export const STANDS_MS = 700

interface Slides {
  addListener: (type: "transitionStart", listener: () => void) => () => void
}

/**
 * Calls `came` once the page slides in. iOS starts the slide only when all views of the page are on
 * the screen, so what is under its first screen comes after that and does not hold it up.
 */
export function whenPageCame(
  page: Slides | undefined,
  came: () => void,
): () => void {
  let wait = setTimeout(came, STANDS_MS)
  const leave = page?.addListener("transitionStart", () => {
    clearTimeout(wait)
    wait = setTimeout(came, SLIDES_MS)
  })
  return () => {
    clearTimeout(wait)
    leave?.()
  }
}
