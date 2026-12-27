// LOFI-FORK: a book's page that gets higher or lower still begins with the same line (see FORK.md).

enum LofiFirstLine {
    /// Runs in every chapter's page, before `LofiReaderPage.keepPlace`, which says when.
    ///
    /// A chapter is one long column, and the page's height cuts it into pages. With another height
    /// every cut moves, and the page one reads would begin with other words. Space before the
    /// chapter's first line moves the cuts too. So the space is tried until the line is the first one
    /// of a page again. That can fail after a picture and between short paragraphs. Then the page
    /// before it ends early: the line's paragraph begins on a new page, or has room above it.
    ///
    /// The space shows at the chapter's start and on that page before. Nobody sees it in reading on.
    /// Who turns back finds it, and then it goes, and the page still begins with the same line.
    static let script = #"""
        (function firstLine() {
            const page = globalThis.readium;
            if (!page || page.isFixedLayout) return;

            const root = document.documentElement;
            // The space before the chapter's first line. The paragraph that was moved, and the style
            // it had, and whether it begins a new page or has room above its first line.
            let start = 0;
            let moved = null;
            let own = null;
            let isOnNewPage = false;

            const make = (space, paragraph = null, room = null) => {
                if (moved && own === null) moved.removeAttribute("style");
                else if (moved) moved.setAttribute("style", own);
                start = space;
                moved = paragraph;
                own = moved && moved.getAttribute("style");
                isOnNewPage = Boolean(moved) && room === null;
                const set = (element, name, value) => element.style.setProperty(name, value, "important");
                if (space) set(document.body, "padding-top", `${space}px`);
                else document.body.style.removeProperty("padding-top");
                if (isOnNewPage) set(moved, "break-before", "column");
                else if (moved) set(moved, "padding-top", `${parseFloat(getComputedStyle(moved).paddingTop) + room}px`);
            };

            const pageOf = (rect) => Math.floor((rect.left + window.scrollX + 1) / window.innerWidth);
            // On which page the letter stands with such a space, how far down, and whether no other
            // one stands before it there.
            const look = (letter, ...space) => {
                make(...space);
                const rect = letter.rect();
                const before = letter.before();
                return { page: pageOf(rect), top: rect.top, isFirst: !before || pageOf(before.rect) < pageOf(rect) };
            };

            const paragraphOf = (node) => {
                let element = node.parentElement;
                while (element && !/^(block|list-item)$/.test(getComputedStyle(element).display)) {
                    element = element.parentElement;
                }
                return element && element !== document.body && element !== root ? element : null;
            };

            page.firstLine = {
                // Makes the letter the first one of its page and shows that page. False where a screen
                // has two pages or the letter is not drawn.
                keep(letter) {
                    if (!letter?.rect() || getComputedStyle(root).columnCount !== "1") return false;
                    const { height } = root.getBoundingClientRect();
                    const line = parseFloat(getComputedStyle(letter.node.parentElement).lineHeight) || letter.rect().height;

                    // More space moves the line down in steps. With `low` it is still on a page before
                    // `next`, with `high` past the top of `next`. The best space lies between them.
                    let low = letter.before() ? start : 0;
                    let high = low + height;
                    let at = look(letter, low);
                    let lowest = at;
                    const next = at.page + 1;
                    const missing = () => (next - Math.floor(low / height) - lowest.page) * height - lowest.top;
                    const trySpace = (enough) => {
                        for (let tries = 0; tries < 6 && !at.isFirst && missing() > enough; tries++) {
                            // So far that half of the line no longer fits.
                            const guess = low + missing() - line / 2;
                            const space = guess < high ? guess : (low + high) / 2;
                            at = look(letter, space % height);
                            if (at.page + Math.floor(space / height) >= next) {
                                high = space;
                            } else {
                                low = space;
                                lowest = at;
                            }
                            if (high - low < 2) break;
                        }
                    };
                    trySpace(4 * line);

                    if (!at.isFirst) {
                        const paragraph = paragraphOf(letter.node);
                        const isInside = paragraph?.contains(letter.before().node);
                        at = isInside ? lowest : look(letter, low % height, paragraph);
                        // Lines of the same paragraph stand before it. They all move down, until this
                        // one has no room left on their page.
                        let room = 0;
                        for (let tries = 0; tries < 3 && isInside && !at.isFirst; tries++) {
                            room += (at.page > lowest.page ? 0 : height) - at.top - line / 2;
                            at = look(letter, low % height, paragraph, Math.max(room, 0));
                        }
                    }
                    // Words in a table, in a frame of the book's own or with no paragraph around them take
                    // no break. Only the space before the chapter moves them, to the first line or close to it.
                    if (!at.isFirst) {
                        at = lowest = look(letter, low % height);
                        trySpace(0);
                        if (!at.isFirst) at = look(letter, high % height);
                    }

                    const scroller = document.scrollingElement || root;
                    scroller.scrollLeft = Math.max(at.page - letter.ahead, 0) * window.innerWidth;
                    return true;
                },

                // The page on the screen begins with this letter. Where the space shows on it, the space
                // goes.
                close(letter) {
                    const rect = moved?.getClientRects()[0];
                    const isSeen = rect && Math.floor((rect.left + 1) / window.innerWidth) === (isOnNewPage ? 1 : 0);
                    return Boolean(isSeen || (start && window.scrollX < 1)) && this.keep(letter);
                },

                forget() {
                    make(0);
                },
            };
        })();
        """#
}
