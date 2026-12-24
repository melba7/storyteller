// LOFI-FORK: the real times of a teaching transcript's words, for the scorecard (see FORK.md).
import Foundation
import PodcastTranscripts

extension TeachingFolder {
  /// The side file `teach_transcribe.py` writes next to a transcript: where each line and each
  /// word starts and ends.
  private struct WordTimes: Decodable {
    var lines: [[Double]]
    var words: [[Double]]
  }

  /// The transcript with the times of the side file. The text file says only where a line starts,
  /// so its words fill the time up to the next line and nobody ever pauses; the phone hears the
  /// pauses, and its skips land by them. Without a side file that fits the text nothing changes.
  static func timed(_ transcript: Transcript, by file: URL) -> Transcript {
    func fits(_ times: [[Double]], _ count: Int) -> Bool {
      times.count == count && times.allSatisfy { $0.count == 2 && $0[0] >= 0 && $0[0] <= $0[1] }
    }
    guard let data = try? Data(contentsOf: file),
      let times = try? JSONDecoder().decode(WordTimes.self, from: data),
      fits(times.lines, transcript.lines.count), fits(times.words, transcript.words.count)
    else { return transcript }
    return Transcript(
      identity: transcript.identity, duration: transcript.duration,
      lines: zip(transcript.lines, times.lines).map {
        TranscriptLine(start: $1[0], end: $1[1], text: $0.text)
      },
      words: zip(transcript.words, times.words).map {
        TranscriptWord(text: $0.text, start: $1[0], end: $1[1])
      })
  }
}
