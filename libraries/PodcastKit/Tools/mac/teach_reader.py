#!/usr/bin/env python3
"""Teaches the ad reader further and writes it back as ad-reader.bin. The reader is the small language
model that reads the transcript of an episode on the phone, beside the ad net (teach_net.py).

  teach_reader.py [--folder F] [--labels labels] [--seed 1] [--min-episodes 100] [--every 0]

A language model cannot be made from the marked episodes alone: this one had read much other text before
(it began as the free model ELECTRA small). So a lesson starts from the ad-reader.bin in the folder, and
without that file nothing happens. The lesson goes over every episode Claude has marked once, about half
an hour on the Mac's graphics chip. The new reader is the middle between the reader before the lesson and
the one after it, which reads better than either of them.

Nothing starts this by itself since 2026-12-26. In such a lesson the text model and the net over the lines
learn from the same episodes, so that net trusts the text model more than it may on an episode neither has
seen. The reader the phone has is better: its net over the lines had one more lesson, from episodes its
text model never learned from, whole ones and ones that break off as a stream does
(docs/PODCASTS-ADS-TEACHING.md, "The phone alone"). After a lesson with this tool that one has to be given
again.

- It learns from the same episodes as the ad net: never from the shelf, the sealed exam or an episode
  that repeats one of them.
- Afterwards both readers read the shelf. The new one is kept only when it is no more often wrong about
  the lines there than the old one.
- --every N does nothing when the last lesson was less than N days ago.
- What the reader sees is in teach_reader_lines.py, the reader itself in teach_reader_model.py, a lesson
  in teach_reader_learn.py, and its file in teach_reader_file.py.

It needs numpy, torch and tokenizers, which the Mac's python-mood environment has
(libraries/LofiScoreKit/Tools/mac/finetune.sh makes it), and a graphics chip: without one a lesson
would take days, so it says so and leaves.

Exit code: 0 it worked (also when there was nothing to do), 2 a set-up problem.

Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import argparse
import os
import sys
import time

import teach_net_file as net_file
import teach_store
from teach_net import MIN_EPISODES, gather, percent

READER_FILE = "ad-reader.bin"
DAY = 86400000  # milliseconds
# A Mac's graphics chip shares the computer's memory, and by itself PyTorch would let a lesson fill all of
# it. With these a lesson keeps to 8 of 18 GB, and what the chip cannot do goes to the processor.
LIMITS = {"PYTORCH_MPS_HIGH_WATERMARK_RATIO": "0.6", "PYTORCH_MPS_LOW_WATERMARK_RATIO": "0.5",
          "PYTORCH_ENABLE_MPS_FALLBACK": "1"}


def chip():
    """The graphics chip a lesson can use, or None."""
    for name, value in LIMITS.items():  # before torch is loaded: it reads them only then
        os.environ.setdefault(name, value)
    import torch
    return "mps" if torch.backends.mps.is_available() else "cuda" if torch.cuda.is_available() else None


def reader_of(head, found):
    """The reader in a file's head and tables (teach_net_file.tables_of)."""
    import torch
    import teach_reader_file as reader_file
    from teach_reader_model import Reader
    numbers = {name: torch.from_numpy(value.copy())
               for name, value in reader_file.numbers_of(head, found).items()}
    reader = Reader(dict(head, pieces=len(numbers["enc.word.weight"]), places=len(numbers["enc.place.weight"])))
    # A file from before may lack the two layers that are only there for learning.
    reader.load_state_dict(dict(reader.state_dict(), **numbers))
    return reader


def contents(reader, head, found, trained):
    """The bytes of the reader's file, with what the old file's head said beside the numbers."""
    import teach_reader_file as reader_file
    numbers = {name: value.float().cpu().numpy() for name, value in reader.state_dict().items()}
    shape = reader_file.shape_of(numbers, head["heads"], head["window"], head["steps"])
    return reader_file.contents(numbers, shape, found["list"], head["share"], head["spans"], trained)


def lesson(reader, learning, shelved, pieces, seed, say):
    """The reader after a lesson, or None when it reads the shelf worse than before. And what the phone would
    cut on the shelf by the better one's scores."""
    from teach_reader_learn import averaged, loss_on, teach
    from teach_reader_model import scores_of
    device = next(reader.parameters()).device

    def shelf():
        rows = [scores_of(reader, one, pieces, device) for one in shelved]
        return rows, loss_on(shelved, rows)
    before = {name: value.detach().cpu().clone() for name, value in reader.state_dict().items()}
    _, old = shelf()
    teach(reader, learning, pieces, seed, say)
    reader.load_state_dict(averaged(before, reader.state_dict()))
    rows, new = shelf()
    say("Loss on the %d episodes of the shelf: %.4f before the lesson, %.4f after it."
        % (len(shelved), old, new))
    return rows if new <= old else None


def main(argv, say=print, now=None):
    parser = argparse.ArgumentParser(prog="teach_reader.py")
    parser.add_argument("--folder", default=teach_store.FOLDER)
    parser.add_argument("--labels", default="labels")
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--min-episodes", type=int, default=MIN_EPISODES)
    parser.add_argument("--every", type=float, default=0)
    try:
        options = parser.parse_args(argv)
    except SystemExit as stop:
        return stop.code if isinstance(stop.code, int) else 2
    folder = os.path.expanduser(options.folder)
    path = os.path.join(folder, READER_FILE)
    at = int(time.time() * 1000) if now is None else now()
    started = time.monotonic()
    try:
        if not os.path.exists(path):
            say("There is no %s in %s, so there is no reader to teach further." % (READER_FILE, folder))
            return 0
        with open(path, "rb") as f:
            data = f.read()
        head = net_file.head_of(data)
        days = (at - (head.get("trained") or {}).get("writtenAt", 0)) / DAY
        if days < options.every:
            say("The ad reader had its last lesson %.0f days ago; the next one is after %g days."
                % (days, options.every))
            return 0
        return teach_further(folder, path, data, options, at, started, say)
    except ImportError as error:
        say("The ad reader needs %s, which this Python does not have. The Mac's python-mood environment has "
            "it (libraries/LofiScoreKit/Tools/mac/finetune.sh makes it)." % (error.name or "torch"))
    except ValueError as error:
        say("%s cannot be read: %s." % (path, error))
    except teach_store.Problem as error:
        say(str(error))
    except OSError as error:
        say("The teaching folder cannot be used: %s" % error)
    return 2


def teach_further(folder, path, data, options, at, started, say):
    from teach_net_lines import read_episode
    from teach_net_spans import held_out
    from teach_reader_lines import Episode, Pieces
    device = chip()
    if device is None:
        say("This computer has no graphics chip the lesson could use, so the ad reader stays as it is.")
        return 0
    head, found = net_file.tables_of(data)
    pieces = Pieces(found["list"])

    def load(entry):
        one = read_episode(folder, options.labels, entry, say)
        return one and Episode(entry["feed"], entry["show"], *one, pieces)
    learning, shelved = gather(folder, say, load)
    if len(learning) < max(options.min_episodes, 1) or not shelved:
        say("%d episodes to learn from and %d on the shelf to check with are too few, so the ad reader stays "
            "as it is." % (len(learning), len(shelved)))
        return 0
    say("Teaching the ad reader further on %d episodes." % len(learning))
    reader = reader_of(head, found).to(device)
    rows = lesson(reader, learning, shelved, pieces, options.seed, say)
    if rows is None:
        say("The lesson did not help, so the ad reader stays as it is.")
        return 0
    check = held_out(shelved, rows, head["spans"])
    data = contents(reader, head, found, {"writtenAt": at, "episodes": len(learning), "heldOut": check})
    net_file.write(path, data)
    say("Alone the reader would cut %d seconds of the shelf, precision %s, recall %s."
        % (round(check["predictedAdSeconds"]), percent(check["anyAd"]["precision"]),
           percent(check["anyAd"]["recall"])))
    say("Wrote %s, %.1f MB, in %.0f minutes." % (path, len(data) / 1e6, (time.monotonic() - started) / 60))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
