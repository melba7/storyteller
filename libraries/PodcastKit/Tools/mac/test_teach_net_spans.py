"""Tests for teach_net_spans.py: how the ad net's scores become ads (checked against every possible way
to cut a short episode), and the check on held-out episodes. No network.
Run: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import itertools
import unittest

import numpy as np

import teach_net_spans as spans

PLAIN = {"bias": 0.0, "edge": 1.0, "enter": 1.0, "leave": 1.0, "sure": 0.85}


def worth(cut, ad, first, last, settings):
    """What one way to cut the lines (True where an ad) brings."""
    total = 0.0
    for t, inside in enumerate(cut):
        if not inside:
            continue
        total += ad[t] - settings["bias"]
        if t == 0 or not cut[t - 1]:
            total += settings["edge"] * first[t] - settings["enter"]
        if t + 1 < len(cut) and not cut[t + 1]:
            total += settings["edge"] * last[t] - settings["leave"]
        elif t + 1 == len(cut):
            total += max(0, settings["edge"] * last[t] - settings["leave"])
    return total


def cut_of(found, count):
    return [any(first <= t <= last for first, last in found) for t in range(count)]


class Episode:
    def __init__(self, feed, starts, ends, is_ad):
        self.feed, self.is_ad = feed, np.array(is_ad)
        self.starts, self.ends = np.array(starts, float), np.array(ends, float)


class RunTests(unittest.TestCase):
    def test_it_takes_the_best_of_all_ways(self):
        rng = np.random.default_rng(3)
        for settings in (PLAIN, spans.SETTINGS, dict(PLAIN, bias=-1.5, enter=-2.0, leave=6.0)):
            for _ in range(60):
                count = int(rng.integers(1, 9))
                ad, first, last = rng.normal(0, 3, (3, count))
                found = spans.runs(ad, first, last, settings)
                best = max(worth(cut, ad, first, last, settings)
                           for cut in itertools.product((False, True), repeat=count))
                self.assertAlmostEqual(worth(cut_of(found, count), ad, first, last, settings), best, 6)
                self.assertEqual(found, sorted(found))

    def test_one_odd_line_in_the_show_is_no_ad(self):
        none = np.zeros(5)
        self.assertEqual(spans.runs([-4, -4, 1.5, -4, -4], none, none, PLAIN), [])
        self.assertEqual(spans.runs([-4, -4, 9, -4, -4], none, none, PLAIN), [(2, 2)])

    def test_a_first_line_with_weak_words_belongs_to_the_break_it_opens(self):
        first = np.array([0, 4, 0, 0, 0.0])
        self.assertEqual(spans.runs([-4, -1, 5, 5, -4], first, np.zeros(5), PLAIN), [(1, 3)])
        self.assertEqual(spans.runs([-4, -1, 5, 5, -4], np.zeros(5), np.zeros(5), PLAIN), [(2, 3)])

    def test_no_lines(self):
        self.assertEqual(spans.runs([], [], [], PLAIN), [])
        self.assertEqual(spans.breaks_of(np.zeros((0, 7))), [])


class ScoreTests(unittest.TestCase):
    def test_the_three_sorts_the_phone_skips_count_together(self):
        rows = np.zeros((2, 7))
        rows[0, 1:4] = 1  # three sorts at e, two others at 1
        rows[1, 4] = 100  # the opening is no ad
        self.assertAlmostEqual(spans.ad_odds(rows)[0], np.log(3 * np.e / 2))
        self.assertLess(spans.ad_odds(rows)[1], -13)

    def test_the_check_counts_seconds(self):
        sure = [[0, 9, 0, 0, 0, 5, -5], [0, 9, 0, 0, 0, -5, 5]]
        show = [[9, 0, 0, 0, 0, -5, -5]]
        episodes = [Episode("a", range(0, 40, 10), range(10, 50, 10), [False, False, True, False]),
                    Episode("b", [0, 30], [30, 34], [False, True])]
        rows = [np.array(show + sure + show, float), np.array(show * 2, float)]
        self.assertEqual(spans.held_out(episodes, rows, PLAIN), {
            "episodes": 2, "shows": 2, "predictedAdSeconds": 20.0, "adSeconds": 14.0,
            "anyAd": {"precision": 0.5, "recall": 0.7143}})

    def test_without_ads_there_is_no_precision(self):
        check = spans.held_out([Episode("a", [0], [5], [False])], [np.array([[9, 0, 0, 0, 0, 0, 0.0]])])
        self.assertEqual(check["anyAd"], {"precision": None, "recall": None})


if __name__ == "__main__":
    unittest.main()
