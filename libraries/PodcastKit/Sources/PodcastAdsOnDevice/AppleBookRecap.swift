// LOFI-FORK: Apple's on-device model as the teller of "Previously" in a book (see FORK.md).
//
// The same pattern as AppleChapterTitler: compiled only in Fork CI and on a Mac, so Linux and
// older toolchains see no model. The words of the book stay on the phone. Which words are asked
// about, and what becomes of the answer, is decided in applications/mobile/lofi/recap.ts.
import Foundation
import PodcastAds

public enum AppleBookRecap {
  /// Tells what happens in each of the `parts`, a numbered sentence to a line. The `words` just
  /// before them say who is meant. Nil when the model will not read them. Throws an
  /// `AdDetectorError` when it cannot be asked now.
  public static func retell(_ parts: [String], after words: String) async throws -> String? {
    if let reason = AppleAds.unavailable() { throw AdDetectorError.unavailable(reason) }
    #if canImport(FoundationModels) && compiler(>=6.2)
      if #available(iOS 26.0, macOS 26.0, *) {
        return try await AppleBookTeller().retell(parts, after: words)
      }
    #endif
    throw AdDetectorError.unavailable(.systemTooOld)
  }
}

#if canImport(FoundationModels) && compiler(>=6.2)
  import FoundationModels
  import NaturalLanguage

  @available(iOS 26.0, macOS 26.0, *)
  struct AppleBookTeller {
    func retell(_ parts: [String], after words: String) async throws -> String? {
      // A novel has fights and deaths in it. These guardrails are the ones Apple gives for
      // retelling a text that the person already has.
      let model = SystemLanguageModel(
        useCase: .general, guardrails: .permissiveContentTransformations)
      let session = LanguageModelSession(model: model, instructions: Self.instructions)
      do {
        let response = try await session.respond(
          to: Self.question(about: parts, after: words),
          options: GenerationOptions(sampling: .greedy, maximumResponseTokens: 300))
        let answer = response.content.trimmingCharacters(in: .whitespacesAndNewlines)
        return answer.isEmpty ? nil : answer
      } catch let error as CancellationError {
        throw error
      } catch {
        switch AdModelFailure.classify(error) {
        case .refused, .tooLong: return nil
        case let failure: throw failure
        }
      }
    }

    static let instructions =
      "You help a listener of an audiobook to remember the story after some days away."

    /// The task stands after the pages: before them, the model copied the pages or went round in
    /// circles. It answers in English unless it is told the language.
    static func question(about parts: [String], after words: String) -> String {
      let before = words.isEmpty ? "" : "Just before: \(words)\n\n"
      let numbered = parts.enumerated().map { "[\($0.offset + 1)] \($0.element)" }
      let pages = numbered.joined(separator: "\n\n")
      let language = NLLanguageRecognizer.dominantLanguage(for: pages)
        .flatMap { $0 == .undetermined ? nil : $0.rawValue }
        .flatMap { Locale(identifier: "en").localizedString(forIdentifier: $0) }
      return """
        \(before)\(pages)

        What happens in the numbered parts? Answer with exactly one short sentence for each part, \
        in your own words and in the past tense. Use only what the part says, and do not guess who \
        people are to each other. Write in \(language ?? "the language of the parts").
        """
    }
  }
#endif
