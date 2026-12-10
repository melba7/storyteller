import XCTest

@testable import PodcastDownloads

/// Which names in the app's temporary folder are partial files that a killed run left behind.
final class DownloadTempFileTests: XCTestCase {
  func testThePartialFileOfAnOrdinaryDownloadTaskIsOrphanedAfterAKill() {
    XCTAssertTrue(DownloadFile.isOrphanedDownloadTemp(name: "CFNetworkDownload_aB3xYz.tmp"))
    XCTAssertTrue(DownloadFile.isOrphanedDownloadTemp(name: "CFNetworkDownload_0.tmp"))
  }

  func testOtherFilesInTheFolderAreLeftAlone() {
    // The import copy and the head scan's file, and a file of some other library.
    XCTAssertFalse(
      DownloadFile.isOrphanedDownloadTemp(name: "6F9619FF-8B86-D011-B42D-00C04FC964FF.mp3"))
    XCTAssertFalse(DownloadFile.isOrphanedDownloadTemp(name: "other.tmp"))
    XCTAssertFalse(DownloadFile.isOrphanedDownloadTemp(name: ""))
  }

  func testTheNameMustMatchWholeNotJustAPart() {
    XCTAssertFalse(DownloadFile.isOrphanedDownloadTemp(name: "CFNetworkDownload_.tmp"))
    XCTAssertFalse(DownloadFile.isOrphanedDownloadTemp(name: "CFNetworkDownload_abc"))
    XCTAssertFalse(DownloadFile.isOrphanedDownloadTemp(name: "CFNetworkDownload_abc.mp3"))
    XCTAssertFalse(DownloadFile.isOrphanedDownloadTemp(name: "cfnetworkdownload_abc.tmp"))
    XCTAssertFalse(DownloadFile.isOrphanedDownloadTemp(name: "x-CFNetworkDownload_abc.tmp"))
    XCTAssertFalse(DownloadFile.isOrphanedDownloadTemp(name: "CFNetworkDownload_a/b.tmp"))
    XCTAssertFalse(DownloadFile.isOrphanedDownloadTemp(name: "CFNetworkDownload_a.b.tmp"))
  }
}
