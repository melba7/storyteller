// LOFI-FORK: what to do when a download stops with an error (see FORK.md).
import Foundation

/// What a stopped download looked like, as plain numbers and flags the caller reads from the
/// URLSession error, so the rule below needs no URLSession.
public struct DownloadFailure: Sendable, Equatable {
  /// `URLError.Code.rawValue`, when the error was a URLError.
  public var urlErrorCode: Int?
  /// The server's status, when it answered.
  public var httpStatus: Int?
  /// The error carried resume data (`URLError.downloadTaskResumeData`).
  public var hasResumeData: Bool
  /// `URLError.backgroundTaskCancelledReason` was `.userForceQuitApplication`: the listener
  /// swiped the app away and iOS stopped the transfer.
  public var forceQuit: Bool
  /// iOS stopped the transfer itself (`URLError.backgroundTaskCancelledReason` had any value:
  /// a swipe-away, Background App Refresh turned off, or too few resources).
  public var stoppedByIOS: Bool
  /// The phone had no room for the file.
  public var diskFull: Bool
  /// The server answered with a web page or no bytes instead of the episode
  /// (`DownloadFile.isNotAudio`).
  public var notAudio: Bool
  /// How many times in a row this download has been retried after a dropped connection without
  /// getting any further (`RetryBudget.attempts`).
  public var attempts: Int

  public init(
    urlErrorCode: Int? = nil, httpStatus: Int? = nil, hasResumeData: Bool = false,
    forceQuit: Bool = false, stoppedByIOS: Bool = false, diskFull: Bool = false,
    notAudio: Bool = false, attempts: Int = 0
  ) {
    self.urlErrorCode = urlErrorCode
    self.httpStatus = httpStatus
    self.hasResumeData = hasResumeData
    self.forceQuit = forceQuit
    self.stoppedByIOS = stoppedByIOS || forceQuit
    self.diskFull = diskFull
    self.notAudio = notAudio
    self.attempts = attempts
  }
}

public enum RecoveryAction: Sendable, Equatable {
  /// Carry on with `downloadTask(withResumeData:)`.
  case resume
  /// Start again from the address.
  case restart
  /// Give up, with a short reason for the episode's row.
  case fail(String)
}

/// Counts the dropped connections of one download that moved it no further, so a long trip with
/// many tunnels does not use up the retries while each stretch still brings bytes. It is fed the
/// byte count of every progress report (`wrote`) and told of every failure that is retried
/// (`failed`); `attempts` is what `DownloadFailure.attempts` takes. Bytes beyond the furthest
/// point any earlier try reached give all the retries back. A try that starts again from the
/// beginning and only gets as far as before gives nothing back, so a server that always cuts the
/// connection at the same place is still given up on.
public struct RetryBudget: Sendable, Equatable {
  private var used = 0
  private var furthest: Int64 = 0
  private var furthestAtLastFailure: Int64 = 0

  public init() {}

  /// A progress report: `bytes` of the file have arrived so far (all tries counted, as URLSession
  /// reports them, also after a resume).
  public mutating func wrote(_ bytes: Int64) {
    furthest = max(furthest, bytes)
  }

  /// The retries used up since the download last moved on.
  public var attempts: Int { furthest > furthestAtLastFailure ? 0 : used }

  /// A dropped connection that is going to be retried.
  public mutating func failed() {
    used = attempts + 1
    furthestAtLastFailure = furthest
  }
}

public enum DownloadRecovery {
  /// A dropped connection is retried this many times in a row, with nothing arriving between
  /// them (`RetryBudget`), before the row says it failed.
  public static let maxRetries = 3

  /// What the row says when the phone had no room for the file.
  public static let phoneFullReason = "The phone is full"

  /// URLError codes for a connection that may come back: timed out, cannot connect, lost,
  /// no internet, DNS trouble.
  private static let transient: Set<Int> = [-1001, -1003, -1004, -1005, -1006, -1009]

  /// Whether the background session's report of a stopped task is not about the entry's own
  /// download and must change nothing. A play-through entry is fed by the player, never by the
  /// background session, so any report is from an older task (the automatic download the player
  /// cancelled to take over). A cancel the app asked for (-999, and not iOS stopping the
  /// transfer for any reason) is a download the app already removed or replaced.
  public static func ignoresCompletion(_ failure: DownloadFailure, playThrough: Bool) -> Bool {
    if playThrough { return true }
    return failure.urlErrorCode == -999 && !failure.stoppedByIOS
  }

  /// Whether a URLError code is a connection that dropped or is not there for now.
  public static func isDroppedConnection(_ code: Int) -> Bool { transient.contains(code) }

  /// URLError codes for an https address that could not be reached or trusted: secure
  /// connection failed, the server certificate was bad, dated, untrusted or from an unknown
  /// root, cannot find or connect to the host.
  private static let httpsUnreachable: Set<Int> = [-1200, -1201, -1202, -1203, -1204, -1003, -1004]

  /// Whether a download that was upgraded from plain http should try the original http
  /// address, because https could not connect or its certificate was refused. The server
  /// answering anything, or the user or the phone stopping the download, never counts.
  public static func shouldFallBackToPlainHTTP(_ failure: DownloadFailure, plainURL: String?)
    -> Bool
  {
    guard plainURL != nil, failure.httpStatus == nil, !failure.forceQuit, !failure.diskFull,
      let code = failure.urlErrorCode
    else { return false }
    return httpsUnreachable.contains(code)
  }

  /// Whether to resume, start again or give up. A swipe-away always carries on (resuming
  /// when iOS left resume data), and the state stays "downloading" meanwhile. Real errors,
  /// such as the server saying 404 or a full phone, fail with a reason the listener can read.
  public static func decide(_ failure: DownloadFailure) -> RecoveryAction {
    if failure.forceQuit { return failure.hasResumeData ? .resume : .restart }
    if failure.diskFull { return .fail(phoneFullReason) }
    if failure.notAudio { return .fail(DownloadFile.notAudioReason) }
    if let status = failure.httpStatus, !(200..<300).contains(status) {
      if status == 404 || status == 410 { return .fail("The episode is no longer there (\(status))") }
      return .fail("The server answered \(status)")
    }
    // -1022: App Transport Security refused a plain http address.
    if failure.urlErrorCode == -1022 {
      return .fail("The episode's link is plain http, which iOS blocks")
    }
    if let code = failure.urlErrorCode, transient.contains(code) {
      guard failure.attempts < maxRetries else { return .fail("No connection, tap to try again") }
      return failure.hasResumeData ? .resume : .restart
    }
    return .fail("The download failed, tap to try again")
  }

  /// The words for a download that stopped and will not be carried on, for a download that has
  /// no resume or restart (one played while it arrives). A dropped connection reads as one.
  public static func reason(for failure: DownloadFailure) -> String {
    switch decide(failure) {
    case .fail(let reason): return reason
    case .resume, .restart: return "No connection, tap to try again"
    }
  }
}

public enum RemovalSweep {
  /// Which of the tasks a session lists for an episode a removal cancels, when the session
  /// answers. The answer can come late, and a download asked for in the meantime has a task of
  /// the same name, so the one launched since the removal began (`launchedSince`, nil when none)
  /// is kept; every other one is an older task of the removed download.
  public static func tasksToCancel<ID: Hashable>(listed: [ID], launchedSince: ID?) -> [ID] {
    listed.filter { $0 != launchedSince }
  }
}
