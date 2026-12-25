"""What the ad reader sees of an episode, and what it has to learn from it (see teach_reader.py).

The reader gets the words themselves, cut into the pieces its text model knows, in windows of whole
lines. Every line ends with a closing mark, and every window starts with the name of the show. Beside
that it is told a few facts about each line. The phone cuts and counts by the same rules
(AdReaderLines.swift, AdReaderWords.swift), so change one side only together with the other.

Needs numpy, and tokenizers for the pieces.
Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import os
import tempfile

import numpy as np

import teach_said as said
from teach_net_lines import AD_CLASSES, line_facts, line_marks, line_times

FACTS = 13  # beside a line's words; the last one is always nothing
TIMES = 12  # how many of the ad net's facts are about the time
MOST_PIECES, MOST_OF_NAME = 200, 12  # that are read of a line, and of the show's name
NOTHING, OPENING, CLOSING, HIDDEN = "[PAD]", "[CLS]", "[SEP]", "[MASK]"


def facts_of(shape):
    """How many numbers a reader of this shape is told about each line. One that was taught with them also
    gets how the line's words stand in the episodes heard before (teach_said.py)."""
    return FACTS + shape.get("said", 0)


class Pieces:
    """Cuts text into word pieces. `listed` are all the pieces in the order of their numbers."""

    def __init__(self, listed):
        from tokenizers import BertWordPieceTokenizer
        self.listed = list(listed)
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "pieces.txt")
            with open(path, "w", encoding="utf-8") as f:
                f.write("\n".join(self.listed) + "\n")
            self._cutter = BertWordPieceTokenizer(path, lowercase=True)
        self.nothing, self.opening, self.closing, self.hidden = (
            self.listed.index(name) for name in (NOTHING, OPENING, CLOSING, HIDDEN))

    def of(self, texts):
        """The numbers of the pieces of each text."""
        return [one.ids for one in self._cutter.encode_batch(list(texts), add_special_tokens=False)]


class Episode:
    """The lines of one episode. `numbers` holds the pieces of all lines one after the other, and those
    of line i lie from `at[i]` to `at[i + 1]`."""

    def __init__(self, feed, show, lines, length, segments, pieces):
        self.feed = feed
        self.starts, self.ends = line_times(lines, length)
        found = [one[:MOST_PIECES] for one in pieces.of(text for _, text in lines)]
        self.numbers = np.asarray([number for one in found for number in one], np.int64)
        self.at = np.cumsum([0] + [len(one) for one in found])
        self.name = pieces.of([show])[0][:MOST_OF_NAME]
        self.facts = np.zeros((len(lines), FACTS), np.float32)
        self.facts[:, :TIMES] = line_facts(
            self.starts, self.ends, None, np.diff(self.at), length)[:, :TIMES]
        self.classes, self.first, self.last = line_marks(self.starts, self.ends, segments)
        # How the words of every line stand in the episodes before this one: a table for each memory, the
        # fullest first (teach_said.py).
        self.said = [np.zeros((len(lines), said.FACTS), np.float32)]

    def __len__(self):
        return len(self.starts)

    @property
    def is_ad(self):
        return (self.classes >= 1) & (self.classes <= len(AD_CLASSES))

    def told(self, shape, memory=0):
        """All that a reader of this shape is told about every line."""
        return np.concatenate([self.facts, self.said[memory]], axis=1) if shape.get("said") else self.facts


class Window:
    """Neighbouring lines that are read in one go. `lines` are the places in `numbers` where the pieces of
    each line start and end: its closing mark comes right after them."""

    def __init__(self, numbers, first, lines):
        self.numbers, self.first, self.lines = numbers, first, lines


def windows(one, start, end, name, size, pieces, most=None):
    """The lines from `start` up to `end` of an episode in windows of at most `size` pieces, each filled
    with whole lines. `most` is how many windows are wanted."""
    head = [pieces.opening] + (list(name) + [pieces.closing] if len(name) else [])
    found, numbers, lines, first = [], list(head), [], start
    for i in range(start, end):
        line = one.numbers[one.at[i]:one.at[i + 1]][:max(size - len(head) - 1, 0)].tolist()
        if len(numbers) + len(line) + 1 > size:
            found.append(Window(numbers, first, lines))
            if len(found) == most:
                return found
            numbers, lines, first = list(head), [], i
        lines.append((len(numbers), len(numbers) + len(line)))
        numbers += line + [pieces.closing]
    if lines:
        found.append(Window(numbers, first, lines))
    return found


def all_windows(one, name, size, pieces):
    """All the windows of an episode: one after the other, and a second row that starts in the middle of
    each of them, so every line stands well inside at least one window."""
    count = len(one)
    found = windows(one, 0, count, name, size, pieces)
    if len(found) < 2:
        return found
    firsts = [window.first for window in found] + [count]
    for a, b in zip(firsts, firsts[1:]):
        if b - a > 1:
            middle = (a + b) // 2
            found += windows(one, middle, min(count, middle + b - a), name, size, pieces, most=1)
    return found


def places(found, count, size):
    """For each line the window it is read from, the one with the most words on its shorter side, and
    which line of that window it is. The start and the end of the episode count as far away."""
    best, chosen = [-1] * count, [(0, 0)] * count
    for w, window in enumerate(found):
        is_last = window.first + len(window.lines) >= count
        for k, (_, end) in enumerate(window.lines):
            side = min(end if window.first > 0 else size, size if is_last else len(window.numbers) - end)
            if side > best[window.first + k]:
                best[window.first + k], chosen[window.first + k] = side, (w, k)
    return chosen


def own_rows(numbers, at, rows):
    """The rows of the lines' own words in a table of `rows` rows, one for each piece and one for each
    pair of neighbouring pieces in a line, and the line each belongs to. `at` tells where the pieces of
    each line start and end in `numbers`."""
    lines = np.repeat(np.arange(len(at) - 1), np.diff(at))
    inside = lines[1:] == lines[:-1]
    pairs = (numbers[:-1] * 1000003 + numbers[1:] * 31 + 7) % rows
    return np.concatenate([numbers % rows, pairs[inside]]), np.concatenate([lines, lines[:-1][inside]])
