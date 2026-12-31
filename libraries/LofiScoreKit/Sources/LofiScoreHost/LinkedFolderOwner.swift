import Foundation

/// Whose the linked folder is. A folder that someone else shared with this person through
/// iCloud Drive (Mo's LofiMusic on Shanzeh's phone) brings the sounds, scores and ad finders,
/// but its follow list and notes belong to the person who shared it.
public enum LinkedFolderOwner: String, Equatable, Sendable {
    /// Not shared, or shared by this person.
    case mine
    /// Shared with this person by someone else.
    case someoneElse

    /// What iCloud says about one folder.
    public enum Role: Equatable, Sendable {
        case owner
        case participant
        /// Not shared, or iCloud does not say.
        case none
    }

    /// How many folders above the linked one are asked: the share can be a folder further up
    /// (Mo may share "Storyteller Lofi" and the phone link "LofiMusic" inside it).
    public static let levels = 6

    /// The first folder from `folder` upwards that iCloud calls shared decides. `role` asks iCloud
    /// about one folder.
    public static func of(_ folder: URL, role: (URL) -> Role) -> LinkedFolderOwner {
        var current = folder.standardizedFileURL
        for _ in 0..<levels {
            switch role(current) {
            case .owner: return .mine
            case .participant: return .someoneElse
            case .none: break
            }
            let parent = current.deletingLastPathComponent()
            if parent.path == current.path { break }
            current = parent
        }
        return .mine
    }

    /// The same, asking iCloud itself inside the folder's security scope.
    public static func of(_ folder: URL) -> LinkedFolderOwner {
        #if canImport(Darwin)
        let scoped = folder.startAccessingSecurityScopedResource()
        defer { if scoped { folder.stopAccessingSecurityScopedResource() } }
        return of(folder) { url in
            guard
                let values = try? url.resourceValues(forKeys: [
                    .ubiquitousItemIsSharedKey, .ubiquitousSharedItemCurrentUserRoleKey,
                ]),
                values.ubiquitousItemIsShared == true
            else { return .none }
            switch values.ubiquitousSharedItemCurrentUserRole {
            case .some(.owner): return .owner
            case .some(.participant): return .participant
            default: return .none
            }
        }
        #else
        return .mine
        #endif
    }
}
