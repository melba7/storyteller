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
    /// The app is told the page as a part of the chapter and sends the page there again, at once and
    /// with every change it makes, such as a new highlight. That part is another page once the size
    /// has changed, so such an echo moves nothing as long as the reader has not turned the page.
    ///
    /// A page that only gets higher or lower, when its bars go or come, begins with the same line
    /// after it (LofiFirstLine.swift).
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
            // `back` goes to the place, `isHere` says whether it is on the screen, and `parts` are the
            // parts of the chapter that name it to the app. Null: no place yet.
            let place = null;
            // The first letter of the page the reader turned to, and whether the page has just kept it.
            // It stays the same letter in every height. Where it could not become the first one, it
            // stands lower, and with the first one there each change would go on back.
            let first = null;
            let keepsFirst = false;
            let ownHeight = null;
            // Where the page stood when the reader's finger came down, and whether the reader has turned
            // it since the app was told. The words the app went to can still be on it then: a page
            // that has just got lower or higher shares lines with the one before it.
            let from = null;
            let isTurned = false;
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
                // Words that end with their line also have an empty box where the next line begins.
                const rects = [...range.getClientRects()];
                return rects.findLast((rect) => rect.width > 0) ?? rects[rects.length - 1];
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
                const index = firstHere(nodes.length, (i) => lastRect(nodes[i], 0, nodes[i].length));
                const node = nodes[index];
                if (!node) return null;
                const letter = Math.min(
                    firstHere(node.length, (i) => lastRect(node, i, i + 1)),
                    node.length - 1,
                );
                const rectNow = () => (node.isConnected ? lastRect(node, letter, letter + 1) : undefined);
                const top = rectNow()?.top ?? 0;
                return {
                    parts: new Set(),
                    node,
                    rect: rectNow,
                    // So many pages on, when this one is only a picture.
                    ahead: Math.max(0, Math.floor(((rectNow()?.left ?? 0) + 1) / window.innerWidth)),
                    // The last words drawn before it, and where they end.
                    before: () => {
                        for (let i = index; i >= 0; i--) {
                            const end = i === index ? letter : nodes[i].length;
                            const rect = end > 0 ? lastRect(nodes[i], 0, end) : undefined;
                            if (rect) return { node: nodes[i], rect };
                        }
                        return null;
                    },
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
            const appHasTheSay = () => {
                from = null;
                isTurned = false;
            };
            const remember = (name, isHere) => {
                const go = page[name];
                page[name] = function (...args) {
                    appHasTheSay();
                    const found = go.apply(this, args);
                    if (found !== false) {
                        place = { parts: new Set(), back: () => go.apply(this, args), isHere: () => isHere(...args) };
                    }
                    return found;
                };
            };
            remember("scrollToId", (id) => isSeen(document.getElementById(id)?.getClientRects()[0]));
            remember("scrollToLocator", () => false);

            // The app goes to a part of the chapter.
            const inShort = (part) => Number(part).toFixed(5);
            const partHere = () => {
                const scroller = document.scrollingElement || root;
                return inShort(scrolls()
                    ? window.scrollY / scroller.scrollHeight
                    : Math.abs(window.scrollX / scroller.scrollWidth));
            };
            const goToPart = page.scrollToPosition;
            page.scrollToPosition = function (...args) {
                const part = inShort(args[0]);
                if (settling && place && known.has(part)) return goBack();
                if (!scrolls() && place?.parts.has(part)) return;
                appHasTheSay();
                known.add(part);
                goToPart.apply(this, args);
                if (!isMeasured) {
                    place = { parts: new Set(), back: () => page.scrollToPosition(...args), isHere: () => false };
                    return;
                }
                if (!place?.isHere()) {
                    // The start and the end of a chapter stay what they are in a page of any size.
                    const isAnEnd = Number(args[0]) === 0 || Number(args[0]) === 1;
                    place = isAnEnd
                        ? { parts: new Set(), back: () => goToPart.apply(this, args), isHere: () => false }
                        : placeOfFirstLetter();
                }
                place?.parts.add(part);
            };

            // To the place, in a page of another size. One that kept its first line shows it already,
            // and one with only a picture would be left for the page after it, where the words are.
            const goBack = () => {
                if (!keepsFirst) place?.back();
            };
            // After the page has made or closed a space of its own. Its body has another height then.
            const heightOfBody = () => getComputedStyle(document.body).height;
            const wasChanged = () => {
                ownHeight = heightOfBody();
                // The page can have another number then, and nobody has turned it.
                if (from !== null) from = window.scrollX;
                layMarks();
            };
            const standStill = () => {
                first = placeOfFirstLetter();
                if (!place?.isHere()) place = first;
                place?.parts.add(partHere());
                if (!scrolls() && page.firstLine?.close(first)) wasChanged();
            };

            window.addEventListener("scroll", () => {
                known.add(partHere());
                // Before the page is measured it stands at the chapter's start, which is no place yet.
                if (settling || !isMeasured) return;
                // The page is getting another size, and that moved it. The watchers below answer.
                if (root.clientWidth !== wide || root.clientHeight !== high) return;
                clearTimeout(turning);
                // A page can get higher as soon as it is turned.
                const isWhole = !scrolls() && Math.abs(window.scrollX) % window.innerWidth < 1;
                first = isWhole ? placeOfFirstLetter() : null;
                if (isWhole && from !== null && Math.abs(window.scrollX - from) >= 1) {
                    from = window.scrollX;
                    isTurned = true;
                    place = first;
                }
                turning = setTimeout(standStill, TURNED_MS);
            });
            // A finger on the page: from here on the reader moves it, not the fold. A turn from beside
            // the page or by a key touches nothing here, so the app says it (EPUBView's `turn`).
            page.readerTurns = () => {
                clearTimeout(settling);
                settling = null;
                keepsFirst = false;
                from = window.scrollX;
            };
            // Asked before the app is told a place (EPUBView's `emitCurrentLocator`).
            page.wasTurned = () => {
                const was = isTurned;
                isTurned = false;
                return was;
            };
            document.addEventListener("touchstart", page.readerTurns, { capture: true, passive: true });

            // Readium lays its marks out anew only when the body gets another size. The body of a page
            // that scrolls can keep its size while the window around it gets another width: on an open
            // phone the lines are shorter than the page. A highlight then stood beside its words.
            // The page itself is watched, not the window: iOS can lay the page out in its new width
            // before `innerWidth` has it, or without a "resize", and the marks kept the old place.
            let wide = root.clientWidth;
            let high = root.clientHeight;
            const layMarks = () => {
                for (const marks of ["highlights", "overlay"]) page.getDecorations(marks).requestLayout();
            };
            const settle = () => {
                from = null;
                clearTimeout(turning);
                clearTimeout(settling);
                settling = setTimeout(() => {
                    goBack();
                    // The page tells of this move a moment later, and it is not the reader's.
                    settling = setTimeout(() => {
                        settling = null;
                        keepsFirst = false;
                        // The voice can have turned the page meanwhile.
                        if (!first?.isHere()) first = placeOfFirstLetter();
                        place ??= first;
                        place?.parts.add(partHere());
                    }, TURNED_MS);
                }, SETTLED_MS);
            };
            new ResizeObserver(() => {
                const isAsWide = root.clientWidth === wide;
                if (isAsWide && root.clientHeight === high) return;
                wide = root.clientWidth;
                high = root.clientHeight;
                if (!isAsWide) {
                    first = null;
                    ownHeight = null;
                    page.firstLine?.forget();
                }
                keepsFirst = !scrolls() && Boolean(page.firstLine?.keep(first));
                if (keepsFirst) {
                    wasChanged();
                    settle();
                    // The sentence that is read aloud can be on the next page now. It is followed there.
                    const isRead = page.getDecorations("overlay").items.length > 0;
                    if (!place?.isHere()) {
                        if (place && isRead) {
                            place.back();
                            first = null;
                        } else {
                            place = first;
                        }
                    }
                } else if (!isAsWide) {
                    layMarks();
                }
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
                            first = placeOfFirstLetter();
                        });
                        return;
                    }
                    if (heightOfBody() === ownHeight) return;
                    first = null;
                    settle();
                    requestAnimationFrame(goBack);
                }).observe(document.body);
            });
        })();
        """#

    /// Two pages only where one lies on each side of an open phone's fold, or where a phone on its
    /// side is wide enough for them. A closed iPhone Duo on its side and an open one held upright
    /// show one page. Readium's own rule asks for the glass and not for the page's window. The upright
    /// page is nearly square, as it ends above the hand (readerPlace.ts), so "wider than high" would
    /// not do.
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
                @media screen and (min-width: 600px) {
                    html:root { --RS__pageGutter: 44px; }
                }
                @media screen and (min-width: 600px) and (min-aspect-ratio: 6/5) {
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
