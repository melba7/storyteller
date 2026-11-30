#!/usr/bin/env python3
"""Writes down one audio file with faster-whisper, in the shape of the Mac's podcast-transcribe,
for the GitHub backup (Apple's speech recognition does not run on GitHub's Macs).

  teach_whisper.py [--locale en-US] [--words FILE] <audio file>

Prints each line with its time ("[00:01:23.4] text") to the standard output, so teach_transcribe.py
runs it as its --tool unchanged. --words is accepted and left unwritten (the transcript alone is
enough for the marking). Needs ffmpeg and faster-whisper (pip install faster-whisper==1.2.1), which
only the backup job installs; the model is TEACH_WHISPER_MODEL (default base.en, about 11 to 15
times real time on a GitHub Linux runner).

Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import os
import subprocess
import sys

MODEL = "base.en"


def clock(seconds):
    total = int(seconds)
    tenths = int((seconds - total) * 10)
    return "%02d:%02d:%02d.%d" % (total // 3600, total // 60 % 60, total % 60, tenths)


def lines(segments):
    """The lines to print, from segments that have .start and .text; empty ones are left out."""
    return ["[%s] %s" % (clock(one.start), one.text.strip()) for one in segments if one.text.strip()]


def samples(path):
    """The audio as 16 kHz mono floats, decoded by ffmpeg (faster-whisper's own decoder failed on
    the runner's PyAV)."""
    import numpy
    raw = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", path, "-f", "s16le", "-ac",
                          "1", "-ar", "16000", "-"], check=True, capture_output=True).stdout
    return numpy.frombuffer(raw, numpy.int16).astype(numpy.float32) / 32768.0


def main(argv):
    arguments = list(argv)
    locale = "en-US"
    for flag in ("--locale", "--words"):
        if flag in arguments:
            at = arguments.index(flag)
            if flag == "--locale" and at + 1 < len(arguments):
                locale = arguments[at + 1]
            del arguments[at:at + 2]
    if len(arguments) != 1 or not os.path.isfile(arguments[0]):
        sys.stderr.write("Usage: teach_whisper.py [--locale en-US] [--words FILE] <audio file>\n")
        return 1
    from faster_whisper import WhisperModel
    model = WhisperModel(os.environ.get("TEACH_WHISPER_MODEL", MODEL), device="cpu", compute_type="int8")
    segments, _ = model.transcribe(samples(arguments[0]), language=locale.split("-")[0], vad_filter=True)
    for line in lines(segments):
        print(line, flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
