import Foundation
import XCTest
@testable import LofiScoreHost

/// Whose the linked folder is: a folder shared by someone else keeps their podcasts theirs.
final class LinkedFolderOwnerTests: XCTestCase {
    private let linked = URL(fileURLWithPath: "/iCloud/Storyteller Lofi/LofiMusic", isDirectory: true)

    func testAFolderNobodySharedIsMine() {
        XCTAssertEqual(LinkedFolderOwner.of(linked) { _ in .none }, .mine)
    }

    func testAFolderSharedWithMeIsSomeoneElses() {
        XCTAssertEqual(LinkedFolderOwner.of(linked) { $0.lastPathComponent == "LofiMusic" ? .participant : .none }, .someoneElse)
    }

    func testAFolderIShareStaysMine() {
        XCTAssertEqual(LinkedFolderOwner.of(linked) { $0.lastPathComponent == "LofiMusic" ? .owner : .none }, .mine)
    }

    func testTheShareCanBeAFolderFurtherUp() {
        XCTAssertEqual(
            LinkedFolderOwner.of(linked) { $0.lastPathComponent == "Storyteller Lofi" ? .participant : .none },
            .someoneElse)
    }

    func testTheNearestSharedFolderDecides() {
        let role: (URL) -> LinkedFolderOwner.Role = { url in
            switch url.lastPathComponent {
            case "LofiMusic": return .owner
            case "Storyteller Lofi": return .participant
            default: return .none
            }
        }
        XCTAssertEqual(LinkedFolderOwner.of(linked, role: role), .mine)
    }

    func testOnlyAFewFoldersUpAreAsked() {
        var asked = 0
        let deep = URL(fileURLWithPath: "/a/b/c/d/e/f/g/h/i", isDirectory: true)
        _ = LinkedFolderOwner.of(deep) { _ in asked += 1; return .none }
        XCTAssertEqual(asked, LinkedFolderOwner.levels)
    }

    func testTheRootEndsTheWalk() {
        var asked = 0
        _ = LinkedFolderOwner.of(URL(fileURLWithPath: "/a", isDirectory: true)) { _ in asked += 1; return .none }
        XCTAssertEqual(asked, 2)
    }

    func testAPlainFolderOnDiskIsMine() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("lofi-owner-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        XCTAssertEqual(LinkedFolderOwner.of(folder), .mine)
    }
}
