// LOFI-FORK: what the app says about a book that it cannot open (see FORK.md).
import Foundation

/// Files of a book are missing, or they are no EPUB. Upstream takes neither for possible.
struct LofiBrokenBook: LocalizedError {
    var errorDescription: String? {
        "Some of its files are missing or damaged, or it is not an EPUB."
    }
}

extension BookServiceError: LocalizedError {
    /// A failed unpacking is the only one that a message shows.
    var errorDescription: String? {
        guard case .extractFailed = self else {
            return nil
        }
        return "It could not be unpacked. It may be damaged, or the phone may be full."
    }
}
