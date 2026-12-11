// LOFI-FORK: the small cover kept beside a download (see FORK.md).
//
// `<root>/<episodeId>/cover.jpg` sits next to the audio, so it goes with the folder: removing a
// download, filing a new file for the episode and the clean-up of unfinished downloads all
// remove the whole folder. It is not in the index and not in the storage sum (the sum is the
// audio's bytes).
import Foundation

extension DownloadStore {
  /// The saved cover, or nil when the episode has none (or no folder).
  public func coverFile(for episodeId: String) -> URL? {
    guard let url = try? folder(for: episodeId).appendingPathComponent(DownloadFile.coverName),
      FileManager.default.fileExists(atPath: url.path)
    else { return nil }
    return url
  }

  /// Whether the episode's folder is there to keep a cover in.
  public func hasFolder(for episodeId: String) -> Bool {
    guard let folder = try? folder(for: episodeId) else { return false }
    var isFolder: ObjCBool = false
    return FileManager.default.fileExists(atPath: folder.path, isDirectory: &isFolder)
      && isFolder.boolValue
  }

  /// Keeps `jpeg` as the episode's cover. Only an episode that has a folder and an entry gets
  /// one (a folder is never made for it), and a cover for an episode removed meanwhile is taken
  /// back out. Returns whether it is kept.
  @discardableResult
  public func saveCover(_ jpeg: Data, for episodeId: String) -> Bool {
    guard !jpeg.isEmpty, hasFolder(for: episodeId), entry(for: episodeId) != nil,
      let url = try? folder(for: episodeId).appendingPathComponent(DownloadFile.coverName)
    else { return false }
    do {
      try jpeg.write(to: url, options: .atomic)
    } catch {
      return false
    }
    if entry(for: episodeId) == nil || !hasFolder(for: episodeId) {
      try? FileManager.default.removeItem(at: url)
      return false
    }
    return true
  }
}
