// LOFI-FORK: what the reader's page needs on a phone that folds, and the fonts Mo adds (see FORK.md).
import Foundation
import ReadiumShared

enum LofiReaderPage {
    /// Runs in every chapter's page, after Readium's own script.
    ///
    /// When a page gets another size (a fold, a turn, Split View) or its text another size, Readium
    /// keeps the distance from the chapter's start in points. Other words stand there then. This
    /// keeps the place itself: the last sentence the app went to, or after a turn of the page the
    /// first letter on it. It goes back there in the same frame, so nobody sees the wrong page.
    ///
    /// The app is told the page as a part of the chapter and sends the page there again. That part is
    /// another page once the size has changed, so such an echo does not move the place while the page
    /// settles, and later only when the place is not on that page.
    ///
    /// Readium measures a page a frame after the chapter is loaded. On a busy phone the app goes to
    /// its place before that, and Readium took every place for the chapter's first page. The book
    /// opened there, and that was kept as the place. So the page goes there once more when it knows.
    static let keepPlace = #"""
        (function keepPlace() {
            const page = globalThis.readium;
            if (!page || page.isFixedLayout || typeof page.scrollToId !== "function") return;

            const SETTLED_MS = 1000;
            const TURNED_MS = 150;
            const root = document.documentElement;
            const range = document.createRange();
            // `back` goes to the place, `isHere` says whether it is on the screen. Null: no place yet.
            let place = null;
            // Runs while the page is being laid out anew: what scrolls then is not the reader.
            let settling = null;
            let turning = null;
            let texts = null;
            // Whether Readium knows how wide a page is.
            let isMeasured = false;
            // The parts of the chapter that this page has told the app or was sent to.
            const known = new Set();

            const scrolls = () => root.style.getPropertyValue("--USER__view").trim() === "readium-scroll-on";
            const isLeftToRight = () => {
                const style = getComputedStyle(root);
                return style.direction !== "rtl" && !style.writingMode.startsWith("vertical");
            };
            const isSeen = (rect) => Boolean(rect) && (scrolls()
                ? rect.bottom > 0 && rect.top < window.innerHeight
                : rect.right > 0 && rect.left < window.innerWidth);
            const textNodes = () => {
                if (texts) return texts;
                texts = [];
                const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
                while (walker.nextNode()) {
                    if (walker.currentNode.data.trim()) texts.push(walker.currentNode);
                }
                return texts;
            };
            const lastRect = (node, start, end) => {
                range.setStart(node, start);
                range.setEnd(node, end);
                const rects = range.getClientRects();
                return rects[rects.length - 1];
            };

            // The first of `count` things in reading order that is not on an earlier page. Things
            // that are not drawn, such as a space at a line's end, are passed over.
            const firstHere = (count, rectOf) => {
                let low = 0;
                let high = count;
                while (low < high) {
                    let middle = (low + high) >> 1;
                    const from = middle;
                    let rect = rectOf(middle);
                    while (!rect && middle + 1 < high) rect = rectOf(++middle);
                    const before = rect && (scrolls() ? rect.bottom : rect.right) <= 1;
                    if (before) low = middle + 1;
                    else high = from;
                }
                return low;
            };

            // The first letter on the page that is on the screen.
            const placeOfFirstLetter = () => {
                if (!isLeftToRight() || !window.innerWidth) return null;
                const nodes = textNodes();
                const node = nodes[firstHere(nodes.length, (i) => lastRect(nodes[i], 0, nodes[i].length))];
                if (!node) return null;
                const letter = Math.min(
                    firstHere(node.length, (i) => lastRect(node, i, i + 1)),
                    node.length - 1,
                );
                const rectNow = () => (node.isConnected ? lastRect(node, letter, letter + 1) : undefined);
                const top = rectNow()?.top ?? 0;
                return {
                    isHere: () => isSeen(rectNow()),
                    back: () => {
                        const rect = rectNow();
                        const width = window.innerWidth;
                        if (!rect || !width) return;
                        const scroller = document.scrollingElement || root;
                        if (scrolls()) scroller.scrollTop += rect.top - top;
                        else scroller.scrollLeft = Math.floor((rect.left + window.scrollX + 1) / width) * width;
                    },
                };
            };

            // The app goes to a sentence or to words.
            const remember = (name, isHere) => {
                const go = page[name];
                page[name] = function (...args) {
                    const found = go.apply(this, args);
                    if (found !== false) {
                        place = { back: () => go.apply(this, args), isHere: () => isHere(...args) };
                    }
                    return found;
                };
            };
            remember("scrollToId", (id) => isSeen(document.getElementById(id)?.getClientRects()[0]));
            remember("scrollToLocator", () => false);

            // The app goes to a part of the chapter.
            const inShort = (part) => Number(part).toFixed(5);
            const goToPart = page.scrollToPosition;
            page.scrollToPosition = function (...args) {
                if (settling && place && known.has(inShort(args[0]))) return place.back();
                known.add(inShort(args[0]));
                goToPart.apply(this, args);
                if (!isMeasured) {
                    place = { back: () => page.scrollToPosition(...args), isHere: () => false };
                    return;
                }
                if (place?.isHere()) return;
                // The start and the end of a chapter stay what they are in a page of any size.
                const isAnEnd = Number(args[0]) === 0 || Number(args[0]) === 1;
                place = isAnEnd
                    ? { back: () => goToPart.apply(this, args), isHere: () => false }
                    : placeOfFirstLetter();
            };

            window.addEventListener("scroll", () => {
                const scroller = document.scrollingElement || root;
                known.add(inShort(scrolls()
                    ? window.scrollY / scroller.scrollHeight
                    : Math.abs(window.scrollX / scroller.scrollWidth)));
                // Before the page is measured it stands at the chapter's start, which is no place yet.
                if (settling || !isMeasured) return;
                clearTimeout(turning);
                turning = setTimeout(() => {
                    if (!place?.isHere()) place = placeOfFirstLetter();
                }, TURNED_MS);
            });
            // A finger on the page: from here on the reader moves it, not the fold. A turn from beside
            // the page or by a key touches nothing here, so the app says it (EPUBView's `turn`).
            page.readerTurns = () => {
                clearTimeout(settling);
                settling = null;
            };
            document.addEventListener("touchstart", page.readerTurns, { capture: true, passive: true });

            // Readium lays its marks out anew only when the body gets another size. The body of a page
            // that scrolls can keep its size while the window around it gets another width: on an open
            // phone the lines are shorter than the page. A highlight then stood beside its words.
            // The page itself is watched, not the window: iOS can lay the page out in its new width
            // before `innerWidth` has it, or without a "resize", and the marks kept the old place.
            let wide = root.clientWidth;
            new ResizeObserver(() => {
                if (root.clientWidth === wide) return;
                wide = root.clientWidth;
                for (const marks of ["highlights", "overlay"]) page.getDecorations(marks).requestLayout();
            }).observe(root);

            window.addEventListener("load", () => {
                // Readium looks for the same change and answers in the next frame. This one was made
                // after Readium's, so it has the last word in that frame. The first call is no change:
                // Readium measures the page for the first time then. When the body gets another size
                // before that frame, Readium drops it and asks for a new one, so only the frame after
                // the last change counts. Nothing settles until then: the place is still to be found.
                let changes = 0;
                new ResizeObserver(() => {
                    if (!isMeasured) {
                        const change = ++changes;
                        requestAnimationFrame(() => {
                            if (change !== changes) return;
                            isMeasured = true;
                            if (place && !place.isHere()) place.back();
                        });
                        return;
                    }
                    clearTimeout(turning);
                    clearTimeout(settling);
                    settling = setTimeout(() => {
                        if (place) place.back();
                        else place = placeOfFirstLetter();
                        // The page tells of this move a moment later, and it is not the reader's.
                        settling = setTimeout(() => {
                            settling = null;
                        }, TURNED_MS);
                    }, SETTLED_MS);
                    requestAnimationFrame(() => place?.back());
                }).observe(document.body);
            });
        })();
        """#

    /// Two pages only where one lies on each side of an open phone's fold, or where a phone on its
    /// side is wide enough for them. A closed iPhone Duo on its side and an open one held upright
    /// show one page. Readium's own rule asks for the glass and not for the page's window.
    ///
    /// Only an open phone's page that scrolls is as wide as the window. A finger beside its words
    /// scrolls it too, and the words keep clear of the strip and as far from the other side.
    static let pages = #"""
        (function pages() {
            const style = document.createElement("style");
            style.textContent = `
                @media screen {
                    html:root { --RS__colWidth: auto; --RS__colCount: 1; }
                }
                @media screen and (min-width: 600px) and (orientation: portrait) {
                    html:root { --RS__pageGutter: 44px; }
                }
                @media screen and (min-width: 600px) and (orientation: landscape) {
                    html:root { --RS__colCount: 2; --RS__pageGutter: 28px; }
                }
                @media screen and (min-width: 900px) {
                    html:root[style*="readium-scroll-on"] body {
                        --RS__maxLineLength: min(40rem, calc(100vw - 168px)) !important;
                    }
                }`;
            document.head.appendChild(style);
        })();
        """#

    /// The file of a font of the reader's own, under a name that an address can hold. Readium makes an
    /// address of the name, and a font called "My Font.ttf" ended the app. Null when there is no file.
    static func fontFile(_ address: String) -> FileURL? {
        let path = address.hasPrefix("file://") ? String(address.dropFirst("file://".count)) : address
        let files = FileManager.default
        guard let source = [path.removingPercentEncoding, path].compactMap({ $0 }).first(where: files.fileExists(atPath:)) else {
            return nil
        }

        let name = (source as NSString).lastPathComponent
        let plain = CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-")
        guard name.rangeOfCharacter(from: plain.inverted) != nil else {
            return FileURL(path: source, isDirectory: false)
        }

        let folder = files.temporaryDirectory.appendingPathComponent("reader-fonts", isDirectory: true)
        let copy = folder.appendingPathComponent(
            (name.addingPercentEncoding(withAllowedCharacters: plain) ?? "font").replacingOccurrences(of: "%", with: "-")
        )
        try? files.createDirectory(at: folder, withIntermediateDirectories: true)
        try? files.removeItem(at: copy)
        guard (try? files.copyItem(atPath: source, toPath: copy.path)) != nil else {
            return nil
        }
        return FileURL(url: copy)
    }
}
