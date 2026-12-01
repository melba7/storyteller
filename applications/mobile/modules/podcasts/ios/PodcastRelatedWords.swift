// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
//
// Words that mean nearly the same as a typed word, from the system's English word embedding,
// so searching for "car" can also find "automobile". The embedding loads the first time it is
// needed and then stays. A word it does not know has no related words.
import Foundation
import NaturalLanguage

final class PodcastRelatedWords: @unchecked Sendable {
  static let shared = PodcastRelatedWords()

  private let lock = NSLock()
  private var embedding: NLEmbedding?
  private var loaded = false

  /// The most related words one word gets.
  private static let perWord = 4

  /// One list for each word, in the same order. An empty word or an unknown one gets `[]`.
  /// The lock is held for the lookups too, because NLEmbedding is not documented as safe to
  /// use from two threads at once.
  func neighbors(for words: [String]) -> [[String]] {
    lock.lock()
    defer { lock.unlock() }
    if !loaded {
      embedding = NLEmbedding.wordEmbedding(for: .english)
      loaded = true
    }
    return words.map { word in
      let lowered = word.lowercased()
      guard let embedding, !lowered.isEmpty, embedding.contains(lowered) else { return [] }
      return embedding.neighbors(for: lowered, maximumCount: Self.perWord, distanceType: .cosine)
        .map { $0.0 }
    }
  }
}
