import XCTest

@testable import PodcastFeed

final class WebAddressTests: XCTestCase {
  func testAPlainAddressIsTriedOverHTTPSFirst() throws {
    let plain = try XCTUnwrap(URL(string: "http://example.com:8080/a/chapters.json?b=1"))
    XCTAssertEqual(
      plain.addressesToTry.map(\.absoluteString),
      [
        "https://example.com:8080/a/chapters.json?b=1",
        "http://example.com:8080/a/chapters.json?b=1",
      ])
  }

  func testASecureAddressIsTriedOnce() throws {
    let secure = try XCTUnwrap(URL(string: "HTTPS://example.com/cover.jpg"))
    XCTAssertEqual(secure.addressesToTry, [secure])
  }

  func testAFileStaysAsItIs() {
    let file = URL(fileURLWithPath: "/tmp/cover.jpg")
    XCTAssertEqual(file.addressesToTry, [file])
  }
}
