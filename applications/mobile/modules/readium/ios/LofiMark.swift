// LOFI-FORK: how a highlight and the sentence that is read aloud are drawn on the page (see FORK.md).
import Foundation
import ReadiumNavigator
import UIKit

/// The ground behind marked words and the line under them, as colours that CSS knows. The app makes
/// them for each reading theme (apple-look/reader/markColors.ts), so that the words can be read.
///
/// Readium lays its own highlight over the words, which take on its colour: blue words stood on dark
/// blue. This one lies behind them. Its corners are square, because one row can be several boxes, and
/// round ones left notches between them.
struct LofiMark: Hashable {
    var ground: String
    var line: String

    /// The app's name for the sentence that is read aloud.
    static let spoken = "spoken"

    /// The names that highlights are saved with, by the colours the reader has them as.
    private static let names: [UIColor: String] = [
        .yellow: "yellow", .red: "red", .blue: "blue", .green: "green", .magenta: "magenta",
    ]

    static func marks(_ colors: [String: [String: String]]) -> [String: LofiMark] {
        colors.compactMapValues { color in
            guard let ground = color["ground"], let line = color["line"] else {
                return nil
            }
            return LofiMark(ground: ground, line: line)
        }
    }

    static func style(_ color: UIColor, in marks: [String: LofiMark]) -> Decoration.Style? {
        names[color].flatMap { marks[$0]?.style }
    }

    var style: Decoration.Style {
        .init(id: Self.id, config: self)
    }

    private static let id: Decoration.Style.Id = "lofi-mark"

    /// Readium's own ways to mark words, and this one beside them.
    static let templates: [Decoration.Style.Id: HTMLDecorationTemplate] =
        HTMLDecorationTemplate.defaultTemplates().merging([id: template]) { _, own in own }

    private static let template = HTMLDecorationTemplate(
        layout: .boxes,
        element: { decoration in
            guard let mark = decoration.style.config as? LofiMark else {
                return "<div/>"
            }
            return "<div class=\"lofi-mark\" style=\"background-color: \(mark.ground) !important; --lofi-mark-line: \(mark.line);\"/>"
        },
        stylesheet: """
        .lofi-mark {
            margin: 0 -1px 0 0;
            padding: 0 2px 0 0;
            box-sizing: border-box;
            border: 0 solid var(--lofi-mark-line);
            z-index: -1;
        }
        [data-writing-mode="horizontal-tb"].lofi-mark {
            border-bottom-width: 2px;
        }
        [data-writing-mode="vertical-rl"].lofi-mark,
        [data-writing-mode="sideways-rl"].lofi-mark {
            border-left-width: 2px;
        }
        [data-writing-mode="vertical-lr"].lofi-mark,
        [data-writing-mode="sideways-lr"].lofi-mark {
            border-right-width: 2px;
        }
        """
    )
}
