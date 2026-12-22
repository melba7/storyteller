// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The Home Screen widget "Continue": the book and the podcast episode that played last. A tap opens
// the app, which plays it from its place (lofi/continueListening.ts). The small size shows what
// played last, the medium one both.
//
// This is a target of its own, made at prebuild by plugin/withContinueWidget.ts, which also copies
// ContinueSnapshot.swift beside this file. It shows no times and not whether something plays: iOS
// draws a widget only now and then, so both would be wrong most of the day.

import SwiftUI
import UIKit
import WidgetKit

struct ContinueEntry: TimelineEntry {
  let date: Date
  let snapshot: ContinueSnapshot
}

struct ContinueProvider: TimelineProvider {
  /// What iOS shows while it has nothing, and in the widget gallery before anything was played.
  private static let sample = ContinueSnapshot(
    book: ContinueItem(
      title: "The book you are in", by: "Its author", link: ContinueView.appLink, cover: nil),
    episode: ContinueItem(
      title: "The episode you were hearing", by: "Its show", link: ContinueView.appLink, cover: nil),
    last: .book)

  func placeholder(in context: Context) -> ContinueEntry {
    ContinueEntry(date: Date(), snapshot: Self.sample)
  }

  func getSnapshot(in context: Context, completion: @escaping (ContinueEntry) -> Void) {
    let kept = ContinueStore.load() ?? ContinueSnapshot()
    let empty = kept.kinds.isEmpty && context.isPreview
    completion(ContinueEntry(date: Date(), snapshot: empty ? Self.sample : kept))
  }

  /// One entry that stays: the app asks for a new one when something else plays.
  func getTimeline(in context: Context, completion: @escaping (Timeline<ContinueEntry>) -> Void) {
    let entry = ContinueEntry(date: Date(), snapshot: ContinueStore.load() ?? ContinueSnapshot())
    completion(Timeline(entries: [entry], policy: .never))
  }
}

@main
struct ContinueWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(
      kind: ContinueSnapshot.widgetKind, provider: ContinueProvider()
    ) { entry in
      ContinueView(snapshot: entry.snapshot)
    }
    .configurationDisplayName("Continue")
    .description("The book and the episode you heard last. A tap plays them on.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}

struct ContinueView: View {
  /// Opens the app as its icon does.
  static let appLink = URL(string: "storyteller://")!

  let snapshot: ContinueSnapshot
  @Environment(\.widgetFamily) private var family

  var body: some View {
    let kinds = snapshot.kinds
    Group {
      if family != .systemSmall, kinds.count == 2 {
        HStack(spacing: 16) {
          ForEach(kinds, id: \.self) { kind in
            if let item = snapshot[kind] {
              Link(destination: item.link) { ItemCard(kind: kind, item: item) }
            }
          }
        }
      } else if let kind = kinds.first, let item = snapshot[kind] {
        if family == .systemSmall {
          ItemCard(kind: kind, item: item).widgetURL(item.link)
        } else {
          WideCard(kind: kind, item: item).widgetURL(item.link)
        }
      } else {
        EmptyCard().widgetURL(Self.appLink)
      }
    }
    // The words grow with the phone's text size as far as a widget has room.
    .dynamicTypeSize(...DynamicTypeSize.xxLarge)
    .widgetGround()
  }
}

/// One item: the cover with a play button beside it, then the title and who it is by.
private struct ItemCard: View {
  let kind: ContinueSnapshot.Kind
  let item: ContinueItem

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .top, spacing: 8) {
        Cover(kind: kind, item: item)
          .frame(width: 60, height: 60, alignment: .topLeading)
        Spacer(minLength: 0)
        PlayMark(size: 30)
      }
      Spacer(minLength: 6)
      Words(item: item, title: .subheadline, by: .caption)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .spoken(item)
  }
}

/// The only item there is, across the medium widget.
private struct WideCard: View {
  let kind: ContinueSnapshot.Kind
  let item: ContinueItem

  var body: some View {
    HStack(spacing: 14) {
      Cover(kind: kind, item: item)
        .frame(maxHeight: .infinity)
      VStack(alignment: .leading, spacing: 0) {
        Words(item: item, title: .headline, by: .subheadline)
        Spacer(minLength: 6)
        PlayMark(size: 34)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
    .spoken(item)
  }
}

private struct Words: View {
  let item: ContinueItem
  let title: Font
  let by: Font

  var body: some View {
    Text(item.title)
      .font(title.weight(.semibold))
      .lineLimit(2)
    Text(item.by)
      .font(by)
      .foregroundColor(.secondary)
      .lineLimit(1)
  }
}

/// The cover whole, in its own shape. Without one a tile with a book or a podcast sign.
private struct Cover: View {
  let kind: ContinueSnapshot.Kind
  let item: ContinueItem

  var body: some View {
    if let picture = item.cover.flatMap(UIImage.init(data:)) {
      Image(uiImage: picture)
        .resizable()
        .inFullColour()
        .aspectRatio(contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
    } else {
      RoundedRectangle(cornerRadius: 8, style: .continuous)
        .fill(Color.accent.opacity(0.18))
        .aspectRatio(1, contentMode: .fit)
        .overlay {
          Image(systemName: kind == .book ? "book.fill" : "mic.fill")
            .font(.system(size: 22))
            .foregroundColor(.accent)
        }
    }
  }
}

private struct PlayMark: View {
  let size: CGFloat

  var body: some View {
    Image(systemName: "play.circle.fill")
      .font(.system(size: size))
      .foregroundColor(.accent)
      .widgetAccentable()
  }
}

private struct EmptyCard: View {
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Image(systemName: "headphones")
        .font(.system(size: 26, weight: .medium))
        .foregroundColor(.accent)
        .widgetAccentable()
      Spacer(minLength: 0)
      Text("Nothing to continue yet")
        .font(.subheadline.weight(.semibold))
      Text("Play a book or a podcast, and it shows here.")
        .font(.caption)
        .foregroundColor(.secondary)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .accessibilityElement(children: .combine)
  }
}

extension Color {
  /// The purple of the app's own light and dark look (`--color-primary` in global.css).
  fileprivate static let accent = Color(
    UIColor { traits in
      traits.userInterfaceStyle == .dark
        ? UIColor(red: 0.71, green: 0.482, blue: 1, alpha: 1)
        : UIColor(red: 0.608, green: 0.259, blue: 0.961, alpha: 1)
    })
}

extension View {
  fileprivate func spoken(_ item: ContinueItem) -> some View {
    accessibilityElement(children: .ignore)
      .accessibilityLabel("Continue \(item.title), \(item.by)")
      .accessibilityAddTraits(.isButton)
  }

  /// The widget's ground. iOS 17 wants to be told what it is, so it can take it away, and adds
  /// the margins itself.
  @ViewBuilder fileprivate func widgetGround() -> some View {
    if #available(iOS 17.0, *) {
      containerBackground(Color(UIColor.systemBackground), for: .widget)
    } else {
      padding(16).background(Color(UIColor.systemBackground))
    }
  }
}

extension Image {
  /// Covers keep their colours on a tinted Home Screen (iOS 18 and later).
  @ViewBuilder fileprivate func inFullColour() -> some View {
    if #available(iOS 18.0, *) {
      widgetAccentedRenderingMode(.fullColor)
    } else {
      self
    }
  }
}
