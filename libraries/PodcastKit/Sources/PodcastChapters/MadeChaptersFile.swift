// LOFI-FORK: the file the phone keeps its made chapters in (see FORK.md). Foundation only.
//
// `chapters.made.json` sits in the episode's download folder next to the audio, so removing the
// download, or filing a new file for the episode, removes it too. It is not in the download
// index and not in the storage sum (the sum is the audio's bytes).
import Foundation

public struct MadeChaptersFile: Codable, Sendable, Equatable {
  public static let currentVersion = 2
  /// The most times the model is asked to retitle a file whose titles are fallbacks.
  public static let maxTitleAttempts = 3
  public static let fileName = "chapters.made.json"

  public struct Entry: Codable, Sendable, Equatable {
    public var start: Double
    public var end: Double?
    public var title: String

    public init(start: Double, end: Double?, title: String) {
      self.start = start
      self.end = end
      self.title = title
    }
  }

  public var version: Int
  /// Always true: says these are the phone's guesses, not the feed's or the file's chapters.
  public var madeByPhone: Bool
  /// The audio file's SHA-256, so chapters made for another file are not used.
  public var sha256: String
  public var chapters: [Entry]
  /// Every title came from the model. False when any is the chapter's first words (the model
  /// could not be asked, or gave no answer), so it can be asked again later. A file of version 1
  /// has no such mark and counts as false.
  public var titledByModel: Bool
  /// How many times the model has been asked to title this file's chapters.
  public var attempts: Int
  /// Which ads the cuts were made around (`fingerprint`), so chapters made before the model's ad
  /// pass are made again when the ads changed. Nil in a version 1 file.
  public var adsFingerprint: String?

  public init(
    sha256: String, chapters: [Entry], titledByModel: Bool = false, attempts: Int = 0,
    adsFingerprint: String? = nil
  ) {
    version = Self.currentVersion
    madeByPhone = true
    self.sha256 = sha256
    self.chapters = chapters
    self.titledByModel = titledByModel
    self.attempts = attempts
    self.adsFingerprint = adsFingerprint
  }

  public init(from decoder: Decoder) throws {
    let values = try decoder.container(keyedBy: CodingKeys.self)
    version = try values.decode(Int.self, forKey: .version)
    madeByPhone = try values.decode(Bool.self, forKey: .madeByPhone)
    sha256 = try values.decode(String.self, forKey: .sha256)
    chapters = try values.decode([Entry].self, forKey: .chapters)
    titledByModel = try values.decodeIfPresent(Bool.self, forKey: .titledByModel) ?? false
    attempts = try values.decodeIfPresent(Int.self, forKey: .attempts) ?? 0
    adsFingerprint = try values.decodeIfPresent(String.self, forKey: .adsFingerprint)
  }

  /// A short text for a set of ad spans: their count and each start and end rounded to the
  /// second, in order. Equal text means the same ads for chapter making.
  public static func fingerprint(of ads: [(start: Double, end: Double)]) -> String {
    let sorted = ads.sorted { ($0.start, $0.end) < ($1.start, $1.end) }
    let spans = sorted.map { "\(Int($0.start.rounded()))-\(Int($0.end.rounded()))" }
    return "\(sorted.count):" + spans.joined(separator: ",")
  }

  /// Whether the model may be asked to retitle the file now: it has fallback titles and fewer
  /// than `maxTitleAttempts` asks, and the model can be asked.
  public func needsRetitling(modelAvailable: Bool) -> Bool {
    modelAvailable && !titledByModel && attempts < Self.maxTitleAttempts
  }

  public func encoded() -> Data? {
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys]
    return try? encoder.encode(self)
  }

  /// The file's chapters, or nil when the bytes are not a made-chapters file of version 1 or 2,
  /// are not marked as made by the phone, or are of another audio file.
  public static func read(_ data: Data, sha256: String) -> MadeChaptersFile? {
    guard let file = try? JSONDecoder().decode(MadeChaptersFile.self, from: data),
      (1...currentVersion).contains(file.version), file.madeByPhone, file.sha256 == sha256
    else { return nil }
    return file
  }

  /// The entries as the player's chapters, marked as made by the phone.
  public var asChapters: [Chapter] {
    ChapterList.tidy(
      chapters.map { Chapter(start: $0.start, end: $0.end, title: $0.title, made: true) })
  }
}
