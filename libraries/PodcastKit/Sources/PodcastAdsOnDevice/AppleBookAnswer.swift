// LOFI-FORK: Apple's on-device model answers "Ask anything" about a book (see FORK.md).
//
// The same pattern as AppleBookRecap: compiled only in Fork CI and on a Mac, so Linux and older
// toolchains see no model. The words of the book stay on the phone. Which passages are asked
// about, and what becomes of the answer, is decided in applications/mobile/lofi/askBook.ts.
import Foundation
import PodcastAds

public enum AppleBookAnswer {
  /// Answers the `question` from the numbered `passages`, in the book's order. Without `whole` they
  /// end where the reader is; with it they may come from anywhere in the book. `earlier` is the
  /// question and answer before, or empty. Nil when the model will not read them. Throws an
  /// `AdDetectorError` when it cannot be asked now.
  public static func answer(
    _ question: String, from passages: [String], whole: Bool = false, earlier: String = ""
  ) async throws -> String? {
    if let reason = AppleAds.unavailable() { throw AdDetectorError.unavailable(reason) }
    #if canImport(FoundationModels) && compiler(>=6.2)
      if #available(iOS 26.0, macOS 26.0, *) {
        return try await AppleBookAnswerer().answer(
          question, from: passages, whole: whole, earlier: earlier)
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
    func answer(_ question: String, from passages: [String], whole: Bool, earlier: String)
      async throws -> String?
    {
      // A novel has fights and deaths in it, and the reader already has its words.
      let model = SystemLanguageModel(
        useCase: .general, guardrails: .permissiveContentTransformations)
      let session = LanguageModelSession(
        model: model, instructions: whole ? Self.wholeBook : Self.soFar)
      do {
        let response = try await session.respond(
          to: Self.prompt(question, passages, whole: whole, earlier: earlier),
          options: GenerationOptions(sampling: .greedy, maximumResponseTokens: 600))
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

    static let soFar = """
      You answer a reader's questions about the novel they are reading. Use only the numbered \
      passages you are given. They are taken from what the reader has read so far, in the book's \
      order, and the last one is where the reader is now. Never say or guess what happens after \
      them, and do not use anything you know about this book from elsewhere. A question about \
      what will happen later is not answered yet. Read carefully who does what, and name the \
      person the passages name. People in a novel can lie or be wrong: tell what the passages show.
      """

    static let wholeBook = """
      You answer a reader's questions about a novel. Use only the numbered passages you are given. \
      They are taken from anywhere in the book, in the book's order. Do not use anything you know \
      about this book from elsewhere. Read carefully who does what, and name the person the \
      passages name. People in a novel can lie or be wrong: tell what the passages show.
      """

    /// The question stands after the passages, as for the recap: before them, the model copied
    /// them. It answers in English unless it is told the language by name. On Mo's book (Mac
    /// trial 2026-12-31) copying the sentences first made the small model name the right person
    /// and event far more often than answering at once; a guided (`@Generable`) answer was refused
    /// by the guardrails on most questions, so the two parts are plain text that askBook.ts reads.
    static func prompt(_ question: String, _ passages: [String], whole: Bool, earlier: String)
      -> String
    {
      var numbered = passages.enumerated().map { "[\($0.offset + 1)] \($0.element)" }
      if !whole, let last = numbered.indices.last {
        numbered[last] = "\(numbered[last])\n(The reader is here.)"
      }
      let language = NLLanguageRecognizer.dominantLanguage(for: question + " " + passages.joined())
        .flatMap { $0 == .undetermined ? nil : $0.rawValue }
        .flatMap { Locale(identifier: "en").localizedString(forIdentifier: $0) }
      let before = earlier.isEmpty ? "" : "Asked and answered just before:\n\(earlier)\n\n"
      let none = whole
        ? "The passages found do not tell." : "That has not come up yet in what you have read."
      return """
        \(numbered.joined(separator: "\n\n"))

        \(before)The reader asks: \(question)

        Write two parts. First a line "Quotes:" followed by one to three short sentences copied \
        word for word from the passages that answer the question, each with its passage number \
        in brackets, like [2]. Copy only sentences that really answer it. Then a line "Answer:" \
        followed by the answer in two to four short sentences in your own words, taken only from \
        the quotes, in \(language ?? "the language of the question"). If no passage answers it, \
        write "Quotes: none" and then "Answer:" with "\(none)" in that language.
        """
    }
  }
#endif
