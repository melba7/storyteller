// LOFI-FORK: the reader's page while the app is away (see FORK.md).
//
// The page was taken down whenever the app went to the background, and made anew once it was back:
// after every locked phone the paper stood empty until the book's words were there again. While
// nothing plays iOS puts the app to sleep as it is, so the page stays, and iOS shows it from the
// first moment of coming back. A book that is heard goes on in the background, and its page would
// follow every sentence for nobody, so it is taken down as before. Should iOS have ended the web
// process meanwhile, Readium loads the page again by itself.

/** In front the page is always there. Away it stays only if it was, and while nothing plays. */
export function pageStays(
  stayed: boolean,
  inFront: boolean,
  isPlaying: boolean,
): boolean {
  return inFront || (stayed && !isPlaying)
}
