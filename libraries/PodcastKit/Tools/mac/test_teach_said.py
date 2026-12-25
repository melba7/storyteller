"""Tests for what is known of an episode's words from the ones before it (teach_said.py): the numbers the phone
gives too (SaidBeforeFixture.swift) and what is no sign of an ad. No network.
Run: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import json
import os
import unittest

import numpy as np

import teach_said as said

FIXTURE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "Tests", "PodcastAdsTests",
                       "SaidBeforeFixture.swift")
DAY = 86400


def talk(name, lines):
    """Lines of ten words that are nowhere else."""
    return [" ".join(f"{name}{line}x{word}" for word in range(10)) for line in range(lines)]


class SaidTests(unittest.TestCase):
    def setUp(self):
        self.known = {}

    def one(self, lines, show="boat", day=100):
        return said.Said(lines, show, day * DAY, self.known)

    def facts(self, lines, *before, **more):
        return said.Memory(before).facts(self.one(lines), **more)

    def test_the_numbers_are_the_phones(self):
        with open(FIXTURE, encoding="utf-8") as file:
            fixture = json.loads(file.read().split('#"""')[1].split('"""#')[0])
        before = [self.one(one["lines"], one["show"], 90) for one in fixture["episodes"]]
        found = said.Memory(before).facts(self.one(fixture["lines"], fixture["show"]))
        self.assertEqual(found.shape, (len(fixture["lines"]), said.FACTS))
        np.testing.assert_allclose(found, fixture["facts"], atol=0.0001)

    def test_only_the_weeks_before_an_episode_count(self):
        ad = talk("ad", 3)
        for day, share in ((69, 0), (71, 1), (99, 1), (100, 0), (101, 0)):
            self.assertEqual(self.facts(ad + talk("boat", 3), self.one(ad, "tea", day))[0, 0], share, day)

    def test_a_phone_that_heard_less_knows_less(self):
        ad = talk("ad", 3)
        before = [self.one(ad, "tea", 90), self.one(talk("tea", 3), "tea", 90)]
        lines = ad + talk("boat", 3)
        self.assertEqual(self.facts(lines, *before, known=np.array([True, False]))[0, 0], 1)
        found = self.facts(lines, *before, known=np.array([False, True]))
        self.assertEqual(found[0, 0], 0)
        self.assertAlmostEqual(float(found[0, 8]), np.log1p(1) / 7, places=5)

    def test_nothing_remembered_and_nothing_said(self):
        self.assertEqual(said.Memory([]).facts(self.one(talk("ad", 2))).max(), 0)
        self.assertEqual(self.facts(["", "Too short."], self.one([""], "tea", 90))[:, 0].max(), 0)
        self.assertEqual(self.facts([], self.one([], "tea", 90)).shape, (0, said.FACTS))

    def test_a_few_other_words_do_not_end_a_stretch(self):
        ad = talk("ad", 3)
        for others, share in ((3, 1), (4, 0)):
            lines = [ad[0], " ".join(f"other{n}" for n in range(others)), ad[1] + " " + ad[2]]
            found = self.facts(lines + talk("boat", 3), self.one(ad, "tea", 90))[:, 0]
            self.assertEqual(found.tolist(), [1, share, 1, 0, 0, 0])

    def test_a_piece_of_a_show_that_is_played_again_is_no_ad(self):
        ad, piece = talk("ad", 12), talk("piece", 51)
        before = self.one(ad + talk("tea", 9) + piece, "tea", 90)
        found = self.facts(talk("new", 80) + ad + talk("more", 5) + piece, before)[:, 0]
        self.assertEqual(found.tolist(), [0] * 80 + [1] * 12 + [0] * 56)
        self.assertEqual(self.facts(piece[:-1] + talk("new", 49), before)[0, 0], 1)

    def test_the_same_episode_again_is_not_counted(self):
        first = talk("first", 120)
        again = [talk(f"new{at}y", 1)[0] if at % 10 == 9 else line for at, line in enumerate(first)]
        before = [self.one(first, "tea", 90), self.one(talk("boat", 4), "boat", 90)]
        found = self.facts(again, *before)
        self.assertEqual(found[:, 0].max(), 0)
        self.assertAlmostEqual(float(found[0, 8]), np.log1p(1) / 7, places=5)

    def test_the_start_of_the_same_episode_is_not_counted_and_a_start_that_is_all_ads_is(self):
        start = talk("first", 20)
        before = [self.one(start + talk("tea", 100), "tea", 90), self.one(talk("boat", 4), "boat", 90)]
        found = self.facts(start, *before)
        self.assertEqual(found[:, 0].max(), 0)
        self.assertAlmostEqual(float(found[0, 8]), np.log1p(1) / 7, places=5)
        # What two episodes begin with is an ad, and what is half of the start is no whole episode.
        ads = self.facts(start, *before, self.one(start + talk("sea", 9), "sea", 90))
        self.assertEqual(ads[:, 0].min(), 1)
        self.assertEqual(self.facts(start + talk("new", 20), *before)[:, 0].tolist(), [1] * 20 + [0] * 20)


if __name__ == "__main__":
    unittest.main()
