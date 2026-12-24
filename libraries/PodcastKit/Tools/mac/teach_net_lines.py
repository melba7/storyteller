"""What the ad net sees of an episode, and what it has to learn from it (see teach_net.py).

The net sees every line of the transcript as the words and the pairs of neighbouring words in it, and
some facts about the line. The phone makes the same numbers (AdNetLines.swift), so change one side
only together with the other.

A line lasts until the next one starts, as in teach_train.py. The last one lasts until the end of the
episode, or 5 seconds when that is not known or far away: the phone also asks about the start of an
episode while the rest is still being written down.

Needs numpy.
Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import json
import os

import numpy as np

import teach_segments as seg
from teach_bar import join
from teach_features import CLASSES, fnv1a32, tokens

FACTS = 21  # beside a line's words; the last one is the share of its words the net does not know
AD_CLASSES = ("sponsor", "network_promo", "host_ask")
IGNORED = -1  # a line Claude was not sure of: nothing is learned from it
SURE_SHARE, UNSURE_SHARE = 0.5, 0.3  # of a line's time that a mark has to cover
LAST_LINE_MOST = 30  # seconds from the last line's start to the end of the episode it still reaches


def line_hashes(text, known):
    """The hashes of a line's words and pairs of neighbouring words, each once and in order, and how
    many words it has. `known` is a dictionary that keeps the hashes worked out before."""
    words = tokens(text)
    found = set()
    for name in ["u:" + w for w in words] + ["b:" + a + " " + b for a, b in zip(words, words[1:])]:
        one = known.get(name)
        if one is None:
            one = known[name] = fnv1a32(name.encode("utf-8"))
        found.add(one)
    return sorted(found), len(words)


def signs(text):
    """What a line's text shows: whether it ends a sentence or asks something, starts with a capital
    letter, has a digit in it, or names a web address."""
    text = text.strip()
    low = text.lower()
    return (text[-1:] in (".", "?", "!"), text[-1:] == "?", "A" <= text[:1] <= "Z",
            any("0" <= c <= "9" for c in text), "http" in low or ".com" in low or " dot com" in low)


def line_facts(starts, ends, texts, counts, length):
    """The facts about every line but the last one of them, as an array of shape (lines, FACTS).
    `length` is the episode's length in seconds, or None when it is not known."""
    start, count = np.asarray(starts, float), np.asarray(counts, float)
    long = np.maximum(np.asarray(ends, float) - start, 0.05)
    facts = np.zeros((len(start), FACTS), np.float32)
    facts[:, 0] = np.log1p(long) / 3
    facts[:, 1] = np.log1p(count) / 4
    facts[:, 2] = np.log((count + 1) / (long + 0.5)) / 2
    for column, spread in ((3, 30), (4, 120), (5, 600)):
        facts[:, column] = np.exp(-start / spread)
    if length:
        left = np.maximum(length - np.asarray(ends, float), 0)
        for column, spread in ((6, 30), (7, 120), (8, 600)):
            facts[:, column] = np.exp(-left / spread)
        facts[:, 9] = np.minimum(start / max(length, 1), 1.5)
        facts[:, 10] = np.log(max(length, 1)) / 10
        facts[:, 11] = 1
    # About how long the line is silent: a word takes 0.37 seconds.
    facts[:, 12] = np.minimum(np.log1p(np.maximum(0, long - 0.37 * count - 0.2)), 3)
    if texts:
        facts[:, 13:18] = [signs(text) for text in texts]
    facts[:, 18] = count <= 2
    facts[1:, 19] = facts[:-1, 13]  # whether the line before ended a sentence
    return facts


def line_marks(starts, ends, segments):
    """What Claude's marks say of every line: its class (the index in CLASSES, IGNORED where the
    marker was not sure), and whether it is the first and the last line of a break of ads."""
    count = len(starts)
    classes = np.zeros(count, np.int8)
    first, last = np.zeros(count, np.float32), np.zeros(count, np.float32)

    def lines_of(start, end):
        return range(max(0, np.searchsorted(ends, start, side="right")),
                     min(count, np.searchsorted(starts, end, side="left")))

    sure, unsure = np.zeros((count, len(CLASSES))), np.zeros(count)
    for one in segments:
        if one["sort"] not in CLASSES[1:]:
            continue
        for i in lines_of(one["start"], one["end"]):
            share = (min(ends[i], one["end"]) - max(starts[i], one["start"])) \
                / max(ends[i] - starts[i], 0.001)
            if one["confidence"] in ("high", "medium"):
                sure[i, CLASSES.index(one["sort"])] += share
            else:
                unsure[i] += share
    marked = sure.sum(axis=1) >= SURE_SHARE
    classes[marked] = sure[marked].argmax(axis=1)
    classes[~marked & (unsure >= UNSURE_SHARE)] = IGNORED
    spots = [(one["start"], one["end"]) for one in segments
             if one["sort"] in AD_CLASSES and one["confidence"] in ("high", "medium")]
    for start, end in join(spots, 1.0):
        inside = [i for i in lines_of(start, end) if 1 <= classes[i] <= len(AD_CLASSES)]
        if inside:
            first[inside[0]] = last[inside[-1]] = 1
    return classes, first, last


def line_times(lines, length):
    """When every line starts and ends."""
    starts = [start for start, _ in lines]
    reaches = length and 0 < length - starts[-1] <= LAST_LINE_MOST
    end = length if reaches else starts[-1] + seg.LAST_LINE_SECONDS
    return np.asarray(starts, float), np.asarray(starts[1:] + [end], float)


class Episode:
    """The lines of one episode. `hashes` holds the words of all lines one after the other, and those
    of line i lie from `at[i]` to `at[i + 1]`."""

    def __init__(self, feed, lines, length, segments, known):
        self.feed = feed
        self.starts, self.ends = line_times(lines, length)
        words = [line_hashes(text, known) for _, text in lines]
        self.hashes = np.asarray([one for found, _ in words for one in found], np.uint32)
        self.at = np.cumsum([0] + [len(found) for found, _ in words])
        self.facts = line_facts(self.starts, self.ends, [text for _, text in lines],
                                [count for _, count in words], length)
        self.classes, self.first, self.last = line_marks(self.starts, self.ends, segments)

    def __len__(self):
        return len(self.starts)

    @property
    def is_ad(self):
        return (self.classes >= 1) & (self.classes <= len(AD_CLASSES))

    def ad_hashes(self):
        """The words of the lines that are ads."""
        return self.hashes[np.repeat(self.is_ad, np.diff(self.at))]


def usable(label):
    """Whether a label has what `line_marks` reads."""
    def number(value):
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    return isinstance(label, dict) and isinstance(label.get("segments"), list) and all(
        isinstance(one, dict) and isinstance(one.get("sort"), str) and isinstance(one.get("confidence"), str)
        and number(one.get("start")) and number(one.get("end")) for one in label["segments"])


def read_episode(folder, labels, entry, say=print):
    """The lines of an episode of the teaching folder, its length or None, and Claude's marks. None when
    it has no transcript or no marks. A file that cannot be read is said and left out."""
    identifier = entry["id"]
    transcript = os.path.join(folder, "transcripts", identifier + ".txt")
    label = os.path.join(folder, labels, identifier + ".json")
    if not os.path.exists(transcript) or not os.path.exists(label):
        return None
    try:
        with open(label, encoding="utf-8") as f:
            marks = json.load(f)
        if not usable(marks):
            raise ValueError("it is not a valid label")
        with open(transcript, encoding="utf-8") as f:
            lines = seg.read_transcript(f.read())
        if not lines:
            raise ValueError("the transcript has no lines")
    except (OSError, ValueError) as error:
        say("Skipping %s: %s." % (identifier, error))
        return None
    seconds = entry.get("seconds")
    known_length = isinstance(seconds, (int, float)) and not isinstance(seconds, bool) \
        and 0 < seconds < float("inf")
    return lines, float(seconds) if known_length else None, marks["segments"]


def load_episode(folder, labels, entry, known, say=print):
    """An episode of the teaching folder, or None when it cannot be used."""
    found = read_episode(folder, labels, entry, say)
    return found and Episode(entry["feed"], *found, known)
