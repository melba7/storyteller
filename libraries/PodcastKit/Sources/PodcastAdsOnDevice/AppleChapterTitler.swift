// LOFI-FORK: Apple's on-device model as a namer of made chapters (see FORK.md).
//
// The same pattern as AppleAdDetector: written from Apple's documented iOS 26 / macOS 26 API,
// compiled only in Fork CI and on a Mac, behind `canImport(FoundationModels)` and Swift 6.2, so
// Linux and older toolchains see no model and `AppleChapterTitles.make()` answers nil. One
// request for each chapter, from its first words; any failure, refusal or empty answer is "no
// title" and the caller uses the chapter's first words instead.
import Foundation
import PodcastAds
import PodcastChapters

public enum AppleChapterTitles {
  /// A namer, or nil when this system has no model or it cannot be asked now (Apple
  /// Intelligence is off, the model is downloading, or the device is not eligible).
  public static func make() -> ChapterTitling? {
    #if canImport(FoundationModels) && compiler(>=6.2)
      if #available(iOS 26.0, macOS 26.0, *), AppleAds.unavailable() == nil {
        return AppleChapterTitler()
      }
    #endif
    return nil
  }
}

#if canImport(FoundationModels) && compiler(>=6.2)
  import FoundationModels

  @available(iOS 26.0, macOS 26.0, *)
  struct AppleChapterTitler: ChapterTitling {
    func title(for text: String) async -> String? {
      // Asked again for each chapter: the model may have gone away since `make()`.
      guard AppleAds.unavailable() == nil else { return nil }
      let session = LanguageModelSession(instructions: Self.instructions)
      do {
        let response = try await session.respond(
          to: "The first words of a part of a podcast episode:\n\n" + text,
          options: GenerationOptions(sampling: .greedy))
        return ChapterTitle.clean(response.content)
      } catch {
        // A refusal, a busy model, a language it does not know, a cancellation: no title.
        return nil
      }
    }

    static let instructions = """
      You name a part of a podcast episode from its first words. Answer with the title only: at \
      most 6 words, no quotes, no full stop, no explanation. Name the subject being talked \
      about, in plain words. Do not write "Chapter" or a number.
      """
  }
#endif
