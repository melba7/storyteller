// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Keeps what the Home Screen widget shows: the book and the episode that played last. The app calls
// it when one starts to play (modules/podcasts/continueEpisode.ts, lofi/continueBook.ts), and when
// one can't be played on any more (lofi/tidyWidget.ts). The widget itself is
// ios-widget/ContinueWidget.swift.

import ExpoModulesCore
import Foundation
import WidgetKit

/// What starts to play, as the app names it (`WidgetItem` in index.ts).
struct WidgetItemRecord: Record {
  @Field var kind: String = ""
  @Field var title: String = ""
  @Field var by: String = ""
  @Field var link: String = ""
  @Field var cover: String?
  @Field var episodeId: String?
  @Field var playing: Bool = false
}

actor ContinueCard {
  static let shared = ContinueCard()

  /// The longest side of a cover in the widget, in pixels.
  private static let coverSide = 330

  /// What played last, as far as this run of the app knows.
  private var last: ContinueSnapshot.Kind?
  /// The item of each kind whose cover is on its way. A newer one takes its place, so a cover that
  /// arrives late is not put on the next item.
  private var waiting: [ContinueSnapshot.Kind: URL] = [:]

  func keep(_ record: WidgetItemRecord) async {
    guard let kind = ContinueSnapshot.Kind(rawValue: record.kind),
      let link = URL(string: record.link)
    else { return }
    if record.playing { last = kind }
    // It is kept once its cover is here, with what played last by then.
    guard waiting[kind] != link else { return }
    waiting[kind] = nil
    var item = ContinueItem(title: record.title, by: record.by, link: link)
    if let known = ContinueStore.load()?[kind], known.link == link { item.cover = known.cover }
    if item.cover == nil {
      waiting[kind] = link
      item.cover = await Self.cover(record)
      guard waiting[kind] == link else { return }
      waiting[kind] = nil
    }
    // Read again after the wait: the other kind may have been written meanwhile.
    let before = ContinueStore.load()
    var after = before ?? ContinueSnapshot()
    after[kind] = item
    after.last = last ?? after.last ?? kind
    guard after != before, ContinueStore.save(after) else { return }
    WidgetCenter.shared.reloadTimelines(ofKind: ContinueSnapshot.widgetKind)
  }

  /// The links of what the widget shows.
  func links() -> [String] {
    let shown = ContinueStore.load() ?? ContinueSnapshot()
    return shown.kinds.compactMap { shown[$0]?.link.absoluteString }
  }

  /// Takes what has this link out of the widget: it cannot be played on any more.
  func forget(_ link: String) {
    guard let link = URL(string: link), var shown = ContinueStore.load(),
      let kind = shown.kinds.first(where: { shown[$0]?.link == link })
    else { return }
    // One whose cover is still on its way does not come back.
    if waiting[kind] == link { waiting[kind] = nil }
    shown[kind] = nil
    guard ContinueStore.save(shown) else { return }
    WidgetCenter.shared.reloadTimelines(ofKind: ContinueSnapshot.widgetKind)
  }

  /// The cover, made small: the one saved with the episode's download first, then its address (a
  /// file, or the web).
  private static func cover(_ record: WidgetItemRecord) async -> Data? {
    var data: Data?
    if let id = record.episodeId { data = await PodcastCovers.saved(id) }
    if data == nil, let address = record.cover.flatMap({ URL(string: $0) }) {
      if address.isFileURL {
        data = try? Data(contentsOf: address)
      } else if PodcastNetwork.shared.hasConnection {
        data = await ArtworkLoader.data(address)
      }
    }
    return data.flatMap { PodcastCovers.shrunk($0, longestSide: coverSide) }
  }
}
