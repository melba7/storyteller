// LOFI-FORK: what the reader's page needs on a phone that folds, and the fonts Mo adds (see FORK.md).
import Foundation
import ReadiumShared

enum LofiReaderPage {
    /// Runs in every chapter's page, after Readium's own script.
    ///
    /// When a page gets another size (a fold, a turn, Split View) or its text another size, Readium
    /// keeps the distance from the chapter's start in points. Other words stand there then. This
    /// keeps the place itself: the last sentence the app went to, or after a turn of the page the
    /// first letter on it. It goes back there in the same frame, so nobody sees the wrong page and
    /// no wrong place is told to the app.
    static let keepPlace = #"""
        (function keepPlace() {
            const page = globalThis.readium;
            if (!page || page.isFixedLayout || typeof page.scrollToId !== "function") return;

            const SETTLED_MS = 500;
            const TURNED_MS = 150;
            const root = document.documentElement;
            const range = document.createRange();
            // Goes back to the place. Null as long as there is none.
            let goBack = null;
            // Runs while the page is being laid out anew: what scrolls then is not the reader.
            let settling = null;
            let turning = null;
            let texts = null;

            const scrolls = () => root.style.getPropertyValue("--USER__view").trim() === "readium-scroll-on";
            const isLeftToRight = () => {
                const style = getComputedStyle(root);
                return style.direction !== "rtl" && !style.writingMode.startsWith("vertical");
            };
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

            // The first letter on the page that is on the screen, and the way back to it.
            const placeOfFirstLetter = () => {
                if (!isLeftToRight()) return null;
                const nodes = textNodes();
                const node = nodes[firstHere(nodes.length, (i) => lastRect(nodes[i], 0, nodes[i].length))];
                if (!node) return null;
                const letter = Math.min(
                    firstHere(node.length, (i) => lastRect(node, i, i + 1)),
                    node.length - 1,
                );
                const top = lastRect(node, letter, letter + 1)?.top ?? 0;
                return () => {
                    const rect = node.isConnected && lastRect(node, letter, letter + 1);
                    if (!rect) return;
                    const scroller = document.scrollingElement || root;
                    if (scrolls()) scroller.scrollTop += rect.top - top;
                    else {
                        const width = window.innerWidth;
                        scroller.scrollLeft = Math.floor((rect.left + window.scrollX + 1) / width) * width;
                    }
                };
            };

            // The app goes to a sentence, to words, or to a part of the chapter.
            const remember = (name, wayBack) => {
                const go = page[name];
                page[name] = function (...args) {
                    const found = go.apply(this, args);
                    if (found !== false) goBack = wayBack(() => go.apply(this, args), args);
                    return found;
                };
            };
            remember("scrollToId", (again) => again);
            remember("scrollToLocator", (again) => again);
            // A part of the chapter is another place in a page of another size. Its start and its end
            // stay what they are.
            remember("scrollToPosition", (again, [part]) =>
                Number(part) === 0 || Number(part) === 1 ? again : placeOfFirstLetter());

            window.addEventListener("scroll", () => {
                if (settling) return;
                clearTimeout(turning);
                turning = setTimeout(() => {
                    goBack = placeOfFirstLetter();
                }, TURNED_MS);
            });
            // A finger on the page: from here on the reader moves it, not the fold.
            document.addEventListener("touchstart", () => {
                clearTimeout(settling);
                settling = null;
            }, { capture: true, passive: true });

            window.addEventListener("load", () => {
                // Readium looks for the same change and answers in the next frame. This one was made
                // after Readium's, so it has the last word in that frame.
                new ResizeObserver(() => {
                    clearTimeout(turning);
                    clearTimeout(settling);
                    settling = setTimeout(() => {
                        if (goBack) goBack();
                        else goBack = placeOfFirstLetter();
                        // The page tells of this move a moment later, and it is not the reader's.
                        settling = setTimeout(() => {
                            settling = null;
                        }, TURNED_MS);
                    }, SETTLED_MS);
                    requestAnimationFrame(() => goBack?.());
                }).observe(document.body);
            });
        })();
        """#

    /// Two pages only where one lies on each side of an open phone's fold, or where a phone on its
    /// side is wide enough for them. A closed iPhone Duo on its side and an open one held upright
    /// show one page. Readium's own rule asks for the glass and not for the page's window.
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
