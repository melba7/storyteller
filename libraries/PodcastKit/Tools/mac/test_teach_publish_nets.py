"""Tests for ad-net.bin and ad-reader.bin in teach_publish.py: files of numbers with a JSON head,
bigger than the others. They are published into every folder and listed in teaching.json when their
check on held-out episodes is good, their absence is quiet, and what is no such file, too large or
too weak is not published and leaves the old copy as it is. No network, no numpy.
Run: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import hashlib
import json
import os
import unittest

import teach_net_file
import teach_publish as publish
from teach_publish_gates import NETS, NET_LIMIT
from test_teach_publish import Setup, read

GOOD = {"episodes": 60, "shows": 40, "predictedAdSeconds": 9000, "anyAd": {"precision": 0.95, "recall": 0.94}}


def net(held=GOOD, version=1, rest=b"numbers"):
    """A net's file as teach_net_file.py writes it, with one table of letters."""
    return teach_net_file.contents(
        {"version": version, "trained": {"heldOut": held}}, {"words": ("text", (1, len(rest)), rest)})


class NetTests(Setup):
    def listed(self, folder):
        return json.loads(read(self.published(folder, "teaching.json")))["files"]

    def test_both_are_published_to_every_folder_and_listed_with_their_checksums(self):
        self.assertEqual(NETS, ("ad-net.bin", "ad-reader.bin"))
        for name in NETS:
            path = self.source(name, raw=net(rest=name.encode()))
            self.assertEqual(self.main(self.one, self.two), 0, self.messages)
            for folder in (self.one, self.two):
                self.assertEqual(read(self.published(folder, name)), read(path))
                self.assertEqual(self.listed(folder)[name], {
                    "sha256": hashlib.sha256(read(path)).hexdigest(), "bytes": len(read(path))})

    def test_a_reader_may_be_of_version_two_and_a_net_may_not(self):
        path = self.source("ad-reader.bin", raw=net(version=2))
        self.assertEqual(self.main(self.one), 0, self.messages)
        self.assertEqual(read(self.published(self.one, "ad-reader.bin")), read(path))
        for name, version in (("ad-reader.bin", 3), ("ad-net.bin", 2)):
            self.messages.clear()
            self.source(name, raw=net(version=version))
            self.assertEqual(self.main(self.one), 2, name)
            self.assertTrue(any(name in m and "version" in m for m in self.messages), self.messages)

    def test_they_may_be_bigger_than_the_other_files(self):
        self.source("ad-net.bin", raw=net(rest=bytes(publish.LIMIT)))
        self.assertEqual(self.main(self.one), 0, self.messages)
        self.assertIn("ad-net.bin", self.listed(self.one))
        self.assertLess(NET_LIMIT, 40000000)  # what the phone still fetches (MAX_BIG_BYTES in teaching.ts)

    def test_a_missing_one_is_skipped_quietly(self):
        self.source("show-settings.json", {"version": 1, "shows": []})
        self.assertEqual(self.main(self.one), 0)
        self.assertEqual([m for m in self.messages if ".bin" in m], [])

    def test_a_weak_one_is_not_published_and_the_old_one_stays_listed(self):
        self.source("ad-net.bin", raw=net())
        self.main(self.one)
        before = read(self.published(self.one, "ad-net.bin"))
        for change, words in (({"anyAd": {"precision": 0.8, "recall": 0.9}}, "precision of 80%"),
                              ({"anyAd": {"precision": 0.9, "recall": 0.7}}, "70% of the ads"),
                              ({"anyAd": {"precision": 0.9}}, "no number for how many"),
                              ({"episodes": 2}, "held-out episodes"), ({"predictedAdSeconds": 5}, "seconds")):
            self.messages.clear()
            self.source("ad-net.bin", raw=net(dict(GOOD, **change)))
            self.assertEqual(self.main(self.one), 0, change)
            self.assertTrue(any("ad-net.bin" in m and words in m for m in self.messages), self.messages)
            self.assertEqual(read(self.published(self.one, "ad-net.bin")), before)
            self.assertIn("ad-net.bin", self.listed(self.one))

    def test_what_is_no_net_is_refused_and_says_why(self):
        for raw, words in ((b"{}", "not a net's file"), (net()[:30], "cut short"), (net()[:-1], "cut short"),
                           (net(version=2), "version"), (net() + bytes(NET_LIMIT), "too large")):
            self.messages.clear()
            self.source("ad-net.bin", raw=raw)
            self.assertEqual(self.main(self.one), 2, words)
            self.assertTrue(any("ad-net.bin" in m and words in m for m in self.messages), self.messages)
            self.assertFalse(os.path.exists(self.published(self.one, "ad-net.bin")))


if __name__ == "__main__":
    unittest.main()
