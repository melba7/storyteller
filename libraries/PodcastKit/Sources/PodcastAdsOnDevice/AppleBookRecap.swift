// LOFI-FORK: Apple's on-device model as the teller of "Previously" in a book (see FORK.md).
//
// The same pattern as AppleChapterTitler: compiled only in Fork CI and on a Mac, so Linux and
// older toolchains see no model. The words of the book stay on the phone. Which words are asked
// about, and in what order, is decided in applications/mobile/lofi/recap.ts.
import Foundation
import PodcastAds

public enum AppleBookRecap {
  /// Tells what happened up to the end of `piece`, going on from what was `told` of the pages
  /// before it. Nil when the model will not read this piece. Throws an `AdDetectorError` when it
  /// cannot be asked now.
  public static func retell(_ piece: String, after told: String) async throws -> String? {
    if let reason = AppleAds.unavailable() { throw AdDetectorError.unavailable(reason) }
    #if canImport(FoundationModels) && compiler(>=6.2)
      if #available(iOS 26.0, macOS 26.0, *) {
        return try await AppleBookTeller().retell(piece, after: told)
      }
    #endif
    throw AdDetectorError.unavailable(.systemTooOld)
  }
}

#if canImport(FoundationModels) && compiler(>=6.2)
  import FoundationModels

  @available(iOS 26.0, macOS 26.0, *)
  struct AppleBookTeller {
    func retell(_ piece: String, after told: String) async throws -> String? {
      // A novel has fights and deaths in it. These guardrails are the ones Apple gives for
      // retelling a text that the person already has.
      let model = SystemLanguageModel(
        useCase: .general, guardrails: .permissiveContentTransformations)
      let session = LanguageModelSession(model: model, instructions: Self.instructions)
      let before = told.isEmpty ? "" : "What happened before:\n\(told)\n\n"
      do {
        let response = try await session.respond(
          to: "\(before)The next pages of the book:\n\(piece)",
          options: GenerationOptions(sampling: .greedy, maximumResponseTokens: 400))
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
      A listener comes back to a book after some days. Remind them of the story so far in at most \
      5 short sentences, in the past tense and in the language of the book. Use the names of the \
      people. Give the newest events the most room, and end with where the pages stop. Say only \
      what the pages say. No title, no greeting, no opinion.
      """
  }
#endif
