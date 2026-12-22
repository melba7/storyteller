// LOFI-FORK: the podcast player's rules (see FORK.md). Plain values, no CoreMotion.
import Foundation

/// Tells a shake of the phone from everything else that moves it (steps, a bump, a turn in bed, a
/// train), from what the accelerometer reads. A shake is a few strong pushes to and fro in quick
/// succession, in any direction.
public struct ShakeDetector: Sendable {
  /// How many times a second the accelerometer is read.
  public static let rate = 30.0
  /// How strong a push must be, in g on top of gravity. More than 1, which is what the free fall
  /// between two steps of a run comes to.
  static let push = 1.2
  /// How many pushes, each against the one before, make a shake, and within how many seconds.
  static let pushes = 4
  static let within = 1.5
  /// A shake goes on until no push came for this many seconds. It counts once.
  static let calm = 0.8
  /// How much of each reading goes into `rest`. It takes about a second to follow the phone when
  /// it is held another way; quicker, and the steps of a run would pull it to and fro.
  static let follow = 0.03

  /// What the phone reads at rest: gravity, which follows the way the phone is held.
  private var rest: SIMD3<Double>?
  private var lastPush = SIMD3<Double>.zero
  private var lastPushAt = -Double.infinity
  /// When each push of this shake began.
  private var began: [Double] = []
  private var counted = false

  public init() {}

  /// Takes one reading (in g, gravity included) at `time` in seconds. True at the moment a shake is
  /// certain, once for each shake.
  public mutating func add(x: Double, y: Double, z: Double, at time: Double) -> Bool {
    guard x.isFinite, y.isFinite, z.isFinite, time.isFinite else { return false }
    let reading = SIMD3(x, y, z)
    let length = (reading * reading).sum().squareRoot()
    // The first reading may be taken in the middle of a movement: only its direction is kept.
    guard let gravity = rest ?? (length > 0 ? reading / length : nil) else { return false }
    rest = gravity + (reading - gravity) * Self.follow
    let movement = reading - gravity
    guard (movement * movement).sum() >= Self.push * Self.push else { return false }
    if time - lastPushAt > Self.calm {
      began = []
      counted = false
    }
    let against = began.isEmpty || (movement * lastPush).sum() < 0
    lastPush = movement
    lastPushAt = time
    guard against else { return false }
    began = began.filter { time - $0 <= Self.within } + [time]
    guard !counted, began.count >= Self.pushes else { return false }
    counted = true
    return true
  }
}
