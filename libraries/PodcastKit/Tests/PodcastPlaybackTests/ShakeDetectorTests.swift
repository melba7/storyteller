import XCTest

@testable import PodcastPlayback

final class ShakeDetectorTests: XCTestCase {
  private typealias Movement = (x: Double, y: Double, z: Double)

  /// Moves the phone for some seconds and returns when each shake was heard.
  @discardableResult
  private func move(
    _ detector: inout ShakeDetector, from start: Double = 0, for seconds: Double,
    _ movement: (Double) -> Movement
  ) -> [Double] {
    var heard: [Double] = []
    for sample in 0..<Int(seconds * ShakeDetector.rate) {
      let time = Double(sample) / ShakeDetector.rate
      let now = movement(time)
      if detector.add(x: now.x, y: now.y, z: now.z, at: start + time) { heard.append(start + time) }
    }
    return heard
  }

  private func wave(_ strength: Double, _ perSecond: Double, _ time: Double) -> Double {
    strength * sin(2 * .pi * perSecond * time)
  }

  func testAPhoneThatLiesStillIsNotShaken() {
    var detector = ShakeDetector()
    XCTAssertEqual(move(&detector, for: 60) { (0.01, 0.02 * $0.truncatingRemainder(dividingBy: 1), -1) }, [])
  }

  func testAShakeFromSideToSideIsHeardWithinASecond() throws {
    var detector = ShakeDetector()
    move(&detector, for: 2) { _ in (0, 0, -1) }
    let heard = move(&detector, from: 2, for: 1.5) { (self.wave(2, 4, $0), 0, -1) }
    XCTAssertEqual(heard.count, 1)
    XCTAssertLessThan(try XCTUnwrap(heard.first), 3)
  }

  func testAShakeUpAndDownIsHeardToo() {
    var detector = ShakeDetector()
    XCTAssertEqual(move(&detector, for: 1.5) { (0, 0, -1 + self.wave(2.2, 4.5, $0)) }.count, 1)
  }

  func testASleepyShakeIsHeard() {
    var detector = ShakeDetector()
    XCTAssertEqual(move(&detector, for: 2) { (self.wave(1.5, 3, $0), 0.7, -0.7) }.count, 1)
  }

  func testOneLongShakeCountsOnce() {
    var detector = ShakeDetector()
    XCTAssertEqual(move(&detector, for: 6) { (self.wave(2.5, 4, $0), 0, -1) }.count, 1)
  }

  func testASecondShakeAfterAMomentOfCalmCountsAgain() {
    var detector = ShakeDetector()
    XCTAssertEqual(move(&detector, for: 1.5) { (self.wave(2, 4, $0), 0, -1) }.count, 1)
    XCTAssertEqual(move(&detector, from: 1.5, for: 1.5) { _ in (0, 0, -1) }, [])
    XCTAssertEqual(move(&detector, from: 3, for: 1.5) { (self.wave(2, 4, $0), 0, -1) }.count, 1)
  }

  func testWalkingIsNoShake() {
    var detector = ShakeDetector()
    let heard = move(&detector, for: 120) {
      (self.wave(0.25, 1, $0), 0, -1 + self.wave(0.5, 2, $0))
    }
    XCTAssertEqual(heard, [])
  }

  /// Between two steps of a run the phone falls freely, which is 1 g beyond gravity, and it lands
  /// with more than that.
  func testRunningIsNoShake() {
    var detector = ShakeDetector()
    let heard = move(&detector, for: 120) { time in
      let step = (time * 2.8).truncatingRemainder(dividingBy: 1)
      return (0, 0, step < 0.35 ? -2.8 : 0)
    }
    XCTAssertEqual(heard, [])
  }

  func testPuttingThePhoneDownHardIsNoShake() {
    var detector = ShakeDetector()
    let knock = [0, 3.2, -2.1, 1.3, -0.4]
    let heard = move(&detector, for: 3) { time in
      let sample = Int((time - 1) * ShakeDetector.rate + 0.5)
      return (0, 0, -1 + (knock.indices.contains(sample) ? knock[sample] : 0))
    }
    XCTAssertEqual(heard, [])
  }

  func testTurningOverAndPickingThePhoneUpIsNoShake() {
    var detector = ShakeDetector()
    let heard = move(&detector, for: 20) { time in
      let turn = 2 * .pi * time / 5
      return (sin(turn), self.wave(0.5, 1.5, time), -cos(turn))
    }
    XCTAssertEqual(heard, [])
  }

  func testATrainThatRocksIsNoShake() {
    var detector = ShakeDetector()
    let heard = move(&detector, for: 300) { time in
      let jolt = time.truncatingRemainder(dividingBy: 2) < 0.05 ? 1.4 : 0
      return (self.wave(0.3, 0.8, time) + jolt, 0, -1 + self.wave(0.2, 7, time))
    }
    XCTAssertEqual(heard, [])
  }

  func testSomethingThatIsNotANumberIsPassedOver() {
    var detector = ShakeDetector()
    XCTAssertFalse(detector.add(x: .nan, y: 0, z: -1, at: 0))
    XCTAssertEqual(move(&detector, from: 1, for: 1.5) { (self.wave(2, 4, $0), 0, -1) }.count, 1)
  }
}
