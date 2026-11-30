"""Tests for teach_whisper.py: its lines read back as the Mac's transcripts do. Run: python3 -m
unittest discover -s libraries/PodcastKit/Tools/mac"""
import unittest
from types import SimpleNamespace

import teach_segments
import teach_whisper


class Whisper(unittest.TestCase):
    def test_lines_read_back_as_a_transcript(self):
        segments = [SimpleNamespace(start=0.0, text=" Hello there."),
                    SimpleNamespace(start=83.46, text="  "),
                    SimpleNamespace(start=3725.5, text=" This episode is brought to you by")]
        text = "\n".join(teach_whisper.lines(segments))
        self.assertEqual(text.splitlines()[1], "[01:02:05.5] This episode is brought to you by")
        self.assertEqual(teach_segments.read_transcript(text),
                         [(0.0, "Hello there."), (3725.5, "This episode is brought to you by")])

    def test_a_missing_file_is_said(self):
        self.assertEqual(teach_whisper.main(["--locale", "en-US", "/no/such.mp3"]), 1)


if __name__ == "__main__":
    unittest.main()
