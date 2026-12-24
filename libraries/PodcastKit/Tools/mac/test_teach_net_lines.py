"""Tests for teach_net_lines.py: what the ad net sees of a line, what Claude's marks tell it to learn,
and which episodes of a teaching folder can be used. The numbers are checked by hand. No network.
Run: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import json
import math
import os
import shutil
import tempfile
import unittest

import numpy as np

import teach_net_lines as net
from teach_features import fnv1a32


def mark(start, end, sort="sponsor", confidence="high"):
    return {"start": start, "end": end, "sort": sort, "confidence": confidence}


def hashes(*names):
    return sorted(fnv1a32(name.encode("utf-8")) for name in names)


class LineTests(unittest.TestCase):
    def test_a_line_is_its_words_and_pairs_of_words_each_once(self):
        found, words = net.line_hashes("Go, go to Acme!", {})
        self.assertEqual(found, hashes("u:go", "u:to", "u:acme", "b:go go", "b:go to", "b:to acme"))
        self.assertEqual(words, 4)
        self.assertEqual(net.line_hashes("...", {}), ([], 0))

    def test_hashes_worked_out_before_are_used_again(self):
        known = {}
        first = net.line_hashes("one two", known)
        self.assertEqual(sorted(known), ["b:one two", "u:one", "u:two"])
        self.assertEqual(net.line_hashes("one two", known), first)

    def test_the_signs_of_a_text(self):
        self.assertEqual(net.signs(" Is it 5? "), (True, True, True, True, False))
        self.assertEqual(net.signs("go to acme.com"), (False, False, False, False, True))
        self.assertEqual(net.signs(""), (False, False, False, False, False))

    def test_the_facts_about_a_line(self):
        facts = net.line_facts([0, 60], [60, 64], ["Hello there.", "and more"], [2, 2], 124)
        self.assertEqual(facts.shape, (2, net.FACTS))
        for column, value in ((0, math.log1p(60) / 3), (1, math.log1p(2) / 4), (2, math.log(3 / 60.5) / 2),
                              (3, 1), (6, math.exp(-64 / 30)), (9, 0), (10, math.log(124) / 10), (11, 1),
                              (12, 3), (13, 1), (15, 1), (18, 1), (19, 0)):
            self.assertAlmostEqual(facts[0, column], value, 5, column)
        self.assertAlmostEqual(facts[1, 3], math.exp(-2), 5)
        self.assertAlmostEqual(facts[1, 9], 60 / 124, 5)
        self.assertEqual(facts[1, 13], 0)
        self.assertEqual(facts[1, 19], 1, "the line before ended a sentence")

    def test_without_the_length_nothing_is_said_about_the_end(self):
        facts = net.line_facts([0, 60], [60, 64], ["a", "b"], [1, 1], None)
        self.assertEqual(facts[:, 6:12].tolist(), [[0] * 6] * 2)


class MarkTests(unittest.TestCase):
    starts, ends = np.arange(0.0, 60, 10), np.arange(10.0, 70, 10)

    def marks(self, *segments):
        classes, first, last = net.line_marks(self.starts, self.ends, segments)
        return classes.tolist(), first.tolist(), last.tolist()

    def test_a_line_belongs_to_a_mark_that_covers_half_of_it(self):
        classes, first, last = self.marks(mark(10, 35))
        self.assertEqual(classes, [0, 1, 1, 1, 0, 0])
        self.assertEqual((first, last), ([0, 1, 0, 0, 0, 0], [0, 0, 0, 1, 0, 0]))
        self.assertEqual(self.marks(mark(10, 34))[0], [0, 1, 1, 0, 0, 0])

    def test_marks_that_touch_are_one_break(self):
        classes, first, last = self.marks(mark(10, 20), mark(20.5, 40, "network_promo", "medium"))
        self.assertEqual(classes, [0, 1, 2, 2, 0, 0])
        self.assertEqual((first, last), ([0, 1, 0, 0, 0, 0], [0, 0, 0, 1, 0, 0]))
        _, first, last = self.marks(mark(0, 10), mark(20, 30, "host_ask"))
        self.assertEqual((first, last), ([1, 0, 1, 0, 0, 0], [1, 0, 1, 0, 0, 0]))

    def test_nothing_is_learned_where_the_marker_was_not_sure(self):
        self.assertEqual(self.marks(mark(10, 20, confidence="low")),
                         ([0, net.IGNORED, 0, 0, 0, 0], [0] * 6, [0] * 6))

    def test_the_opening_is_a_class_but_no_ad(self):
        self.assertEqual(self.marks(mark(0, 10, "intro_credits"), mark(20, 30, "music")),
                         ([4, 0, 0, 0, 0, 0], [0] * 6, [0] * 6))


class EpisodeTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.folder, True)
        self.said = []

    def write(self, name, text):
        path = os.path.join(self.folder, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)

    def load(self, seconds=100):
        return net.load_episode(self.folder, "labels", {"id": "a", "feed": "f", "seconds": seconds}, {},
                                self.said.append)

    def test_the_last_line_reaches_the_end_of_the_episode_when_that_is_near(self):
        for length, end in ((40, 40), (61, 35), (None, 35)):
            one = net.Episode("f", [(0.0, "One."), (30.0, "Two.")], length, [], {})
            self.assertEqual(one.ends.tolist(), [30, end], length)

    def test_the_words_of_the_ads(self):
        one = net.Episode("f", [(0.0, "a b"), (10.0, "c")], 20.0, [mark(10, 20)], {})
        self.assertEqual(len(one), 2)
        self.assertEqual(one.at.tolist(), [0, 3, 4])
        self.assertEqual(one.ad_hashes().tolist(), hashes("u:c"))

    def test_an_episode_is_read_from_its_transcript_and_its_marks(self):
        self.assertIsNone(self.load())
        self.write("transcripts/a.txt", "[00:00:00.0] Hello.\n[00:00:50.0] Buy Acme.")
        self.assertIsNone(self.load())
        self.write("labels/a.json", json.dumps({"segments": [mark(50, 100)]}))
        one = self.load()
        self.assertEqual((one.feed, one.classes.tolist(), one.ends.tolist()), ("f", [0, 1], [50, 55]))
        self.assertEqual(one.facts[0, 11], 1)
        self.assertEqual(self.load(seconds=None).facts[0, 11], 0)
        self.assertEqual(self.said, [])

    def test_a_file_that_cannot_be_used_is_said_and_left_out(self):
        good = "[00:00:00.0] Hello."
        for transcript, label in ((good, "{"), (good, "[]"), (good, '{"segments": [{"sort": "sponsor"}]}'),
                                  ("", '{"segments": []}')):
            self.said.clear()
            self.write("transcripts/a.txt", transcript)
            self.write("labels/a.json", label)
            self.assertIsNone(self.load())
            self.assertEqual(len(self.said), 1)
            self.assertIn("Skipping a: ", self.said[0])


if __name__ == "__main__":
    unittest.main()
