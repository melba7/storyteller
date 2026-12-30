// LOFI-FORK: Apple's on-device model answers "Ask anything" about a book (see FORK.md).
//
// The same pattern as AppleBookRecap: compiled only in Fork CI and on a Mac, so Linux and older
// toolchains see no model. The words of the book stay on the phone. Which passages are asked
// about, and what becomes of the answer, is decided in applications/mobile/lofi/askBook.ts.
import Foundation
import PodcastAds

public enum AppleBookAnswer {
  /// Answers the `question` from the numbered `passages`, which end where the reader is. Nil when
  /// the model will not read them. Throws an `AdDetectorError` when it cannot be asked now.
  public static func answer(_ question: String, from passages: [String]) async throws -> String? {
    if let reason = AppleAds.unavailable() { throw AdDetectorError.unavailable(reason) }
    #if canImport(FoundationModels) && compiler(>=6.2)
      if #available(iOS 26.0, macOS 26.0, *) {
        return try await AppleBookAnswerer().answer(question, from: passages)
      }
    #endif
    throw AdDetectorError.unavailable(.systemTooOld)
  }
}

#if canImport(FoundationModels) && compiler(>=6.2)
  import FoundationModels
  import NaturalLanguage

  @available(iOS 26.0, macOS 26.0, *)
  struct AppleBookAnswerer {
    func answer(_ question: String, from passages: [String]) async throws -> String? {
      // A novel has fights and deaths in it, and the reader already has its words.
      let model = SystemLanguageModel(
        useCase: .general, guardrails: .permissiveContentTransformations)
      let session = LanguageModelSession(model: model, instructions: Self.instructions)
      do {
        let response = try await session.respond(
          to: Self.prompt(question, passages),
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

    static let instructions = """
      You answer a reader's questions about the book they are reading. Use only the numbered \
      passages you are given: they are what the reader has read so far, and the last ones are \
      where the reader is now. Never say what happens after them, and do not use anything you \
      know about this book from elsewhere. When the passages do not answer the question, say that \
      it has not come up yet in what the reader has read.
      """

    /// The question stands after the passages, as for the recap: before them, the model copied
    /// them. It answers in English unless it is told the language by name.
    static func prompt(_ question: String, _ passages: [String]) -> String {
      let numbered = passages.enumerated().map { "[\($0.offset + 1)] \($0.element)" }
      let language = NLLanguageRecognizer.dominantLanguage(for: question + " " + passages.joined())
        .flatMap { $0 == .undetermined ? nil : $0.rawValue }
        .flatMap { Locale(identifier: "en").localizedString(forIdentifier: $0) }
      return """
        \(numbered.joined(separator: "\n\n"))

        The reader asks: \(question)

        Answer in two to four short sentences, in your own words. After each sentence put the \
        number of the passage it comes from in brackets, like [2]. Write in \
        \(language ?? "the language of the question").
        """
    }
  }
#endif
