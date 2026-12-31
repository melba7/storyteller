// LOFI-FORK: a book's sentences, without the same work ten thousand times over (see FORK.md).
import Foundation
import os
import ReadiumShared

/// What the name of a file in a book is as an address. A long book has ten thousand sentences in a few
/// dozen files, and each look for a sentence made an address for every one of them.
struct LofiAddress: Sendable {
    let url: URL
    let string: String

    private static let known = OSAllocatedUnfairLock(initialState: [String: LofiAddress]())

    static func of(_ file: String) -> LofiAddress? {
        if let address = known.withLock({ $0[file] }) { return address }
        guard let made = RelativeURL(epubHREF: file) else { return nil }
        let address = LofiAddress(url: made.url, string: made.string)
        known.withLock { $0[file] = address }
        return address
    }
}

/// Where the sentences of a chapter begin, as a share of its text. A chapter is read once for all of
/// them, and not again at every sentence that is spoken.
actor LofiSentencePlaces {
    static let shared = LofiSentencePlaces()

    private var chapter: (book: ObjectIdentifier, file: String)?
    private var places: [String: Double] = [:]

    func place(of sentence: String, in file: String, of book: Publication, resource: Resource) async throws -> Double? {
        let asked = (book: ObjectIdentifier(book), file: file)
        if chapter.map({ $0 != asked }) ?? true {
            let text = try await resource.readAsString().get()
            places = Self.places(in: text)
            chapter = asked
        }
        return places[sentence]
    }

    /// Each `id="…"` in the text with its place, counted in letters. The first one of a name counts.
    static func places(in text: String) -> [String: Double] {
        let mark: [Character] = ["i", "d", "=", "\""]
        var found: [String: Int] = [:]
        var matched = 0
        var name: String?
        var letters = 0
        var start = 0
        for letter in text {
            if let read = name {
                if letter == "\"" {
                    if found[read] == nil { found[read] = start }
                    name = nil
                } else {
                    name = read + String(letter)
                }
            } else if letter == mark[matched] {
                if matched == 0 { start = letters }
                matched += 1
                if matched == mark.count {
                    matched = 0
                    name = ""
                }
            } else {
                matched = letter == mark[0] ? 1 : 0
                if matched == 1 { start = letters }
            }
            letters += 1
        }
        return found.mapValues { Double($0) / Double(letters) }
    }
}

extension BookService {
    /// Opens a book with its sentences as the text they are stored as. As ten thousand objects they
    /// took a third of a second on their way from JavaScript, also for a book that was open already.
    func lofiOpenPublication(for bookId: String, at url: FileURL, sentences: String) async throws {
        if lofiHasOpen(bookId, at: url) { return }
        guard let stored = try JSONSerialization.jsonObject(with: Data(sentences.utf8)) as? [[String: Any]] else {
            throw LofiBrokenBook()
        }
        _ = try await openPublication(for: bookId, at: url, clips: stored.map(OverlayPar.fromJson(_:)))
    }
}
