"""Tests for the ad net's file (teach_net_file.py), for the net and how it learns (teach_net_model.py)
and for the command (teach_net.py), on a tiny made-up teaching folder. What needs torch is left out
where it is not installed. No network.
Run: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import json
import os
import struct
import sys
import tempfile
import unittest
from unittest import mock

import numpy as np

import teach_net
import teach_net_file as file
from test_teach_train import Folder

try:
    import torch
except ImportError:
    torch = None


def read_table(data, name):
    """A table of a net's file as the phone reads it."""
    head = file.head_of(data)
    one = next(t for t in head["tables"] if t["name"] == name)
    start = len(file.MAGIC) + 4 + struct.unpack("<I", data[len(file.MAGIC):len(file.MAGIC) + 4])[0] + one["at"]
    rows, columns, kind = one["rows"], one["columns"], one["kind"]
    if kind == "i8":
        scale = np.frombuffer(data, "<f4", rows, start)
        return np.frombuffer(data, np.int8, rows * columns, start + 4 * rows).reshape(rows, columns) * scale[:, None]
    kind = {"f16": "<f2", "u32": "<u4"}[kind]
    return np.frombuffer(data, kind, rows * columns, start).reshape(rows, columns)


class FileTests(unittest.TestCase):
    def test_what_is_written_can_be_read_again(self):
        matrix = np.array([[1, -2, 0.5], [0, 0, 0], [100, 3, -127]], float)
        data = file.contents({"version": 1}, {
            "big": file.small(matrix), "fine": file.fine(matrix), "row": file.fine([1, 2]),
            "list": file.whole([7, 4294967295]), "words": file.text(["a", "é"])})
        head = file.head_of(data)
        self.assertEqual(head["version"], 1)
        self.assertEqual([(t["name"], t["rows"], t["columns"], t["kind"]) for t in head["tables"]],
                         [("big", 3, 3, "i8"), ("fine", 3, 3, "f16"), ("row", 1, 2, "f16"),
                          ("list", 2, 1, "u32"), ("words", 1, 4, "text")])
        np.testing.assert_allclose(read_table(data, "big"), matrix, atol=0.5 * 127 / 127)
        np.testing.assert_allclose(read_table(data, "big")[0], matrix[0], atol=0.01)
        np.testing.assert_array_equal(read_table(data, "fine"), matrix)
        np.testing.assert_array_equal(read_table(data, "list")[:, 0], [7, 4294967295])
        self.assertTrue(data.endswith("a\né".encode("utf-8")))

    def test_what_is_no_such_file_is_refused(self):
        good = file.contents({"version": 1}, {"list": file.whole([1, 2])})
        for bad, words in ((b"", "not a net's file"), (b"x" + good[1:], "not a net's file"),
                           (good[:40], "cut short"), (good[:-1], "cut short"),
                           (file.contents({"version": 1}, {}), "no tables"),
                           (good.replace(b'"u32"', b'"u64"'), "not one"),
                           (file.MAGIC + struct.pack("<I", 2) + b"[]", "not an object")):
            with self.assertRaisesRegex(ValueError, words):
                file.head_of(bad)

    def test_a_failed_write_leaves_the_old_file_and_nothing_else(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "ad-net.bin")
            file.write(path, b"old")
            with mock.patch("os.replace", side_effect=OSError("full")), self.assertRaises(OSError):
                file.write(path, b"new")
            self.assertEqual(os.listdir(folder), ["ad-net.bin"])
            with open(path, "rb") as f:
                self.assertEqual(f.read(), b"old")


def run(folder, *arguments):
    said = []
    code = teach_net.main(["--folder", folder.path] + list(arguments), say=said.append, now=lambda: 5)
    return code, said


class SetUpTests(unittest.TestCase):
    def test_without_torch_it_says_which_python_has_it(self):
        with mock.patch.dict(sys.modules, {"torch": None}):
            code, said = run(Folder(self))
        self.assertEqual(code, 2)
        self.assertIn("python-mood", said[0])


@unittest.skipUnless(torch, "torch is not installed")
class TeachTests(unittest.TestCase):
    def folder(self, episodes=8):
        folder = Folder(self)
        for n in range(episodes):
            folder.add("feed%d" % (n % 2), 100 + n)
            # The tests of teach_train.py number the lines of a mark; the net goes by its times.
            path = folder.file(os.path.join("labels", folder.entries[-1]["id"] + ".json"))
            with open(path) as f:
                label = json.load(f)
            for one in label["segments"]:
                one.update(start=10 * (one["first"] - 1), end=10 * one["last"])
            with open(path, "w") as f:
                json.dump(label, f)
        return folder

    def test_it_writes_a_net_and_checks_it_on_the_shelf(self):
        folder = self.folder()
        shelf = [folder.entries[-1]["id"]]
        with open(folder.file("shelf.json"), "w") as f:
            json.dump({"version": 1, "episodes": shelf}, f)
        code, said = run(folder, "--min-episodes", "3")
        self.assertEqual(code, 0, said)
        with open(folder.file("ad-net.bin"), "rb") as f:
            data = f.read()
        head = file.head_of(data)
        self.assertEqual((head["version"], head["sort"], head["shows"]), (1, "words", ["feed0", "feed1"]))
        self.assertEqual((head["trained"]["writtenAt"], head["trained"]["episodes"]), (5, 7))
        self.assertEqual((head["trained"]["heldOut"]["episodes"], head["trained"]["heldOut"]["adSeconds"]), (1, 50))
        shapes = {t["name"]: (t["rows"], t["columns"]) for t in head["tables"]}
        words = shapes["list"][0]
        self.assertEqual((shapes["words"], shapes["says"]), ((words, head["word"]), (words, 7)))
        self.assertEqual(shapes["shows"], (3, head["show"]))
        self.assertEqual(shapes["step0.near"], (3 * head["line"], head["line"]))
        self.assertEqual(shapes["out"], (head["line"], 7))
        listed = read_table(data, "list")[:, 0]
        self.assertTrue((np.diff(listed.astype(np.int64)) > 0).all())
        self.assertTrue(any("Check on 1 held-out episodes" in line for line in said), said)

    def test_with_too_few_episodes_nothing_is_written(self):
        folder = self.folder(2)
        code, said = run(folder)
        self.assertEqual(code, 0)
        self.assertIn("Only 2 episodes are marked", said[-1])
        self.assertFalse(os.path.exists(folder.file("ad-net.bin")))

    def test_a_folder_without_episodes_is_a_problem(self):
        code, said = run(Folder(self))
        self.assertEqual(code, 2)
        self.assertIn("no episodes.json", said[0])

    def test_the_net_learns_to_tell_ads_from_talk(self):
        import teach_net_model as model
        from teach_net_lines import Episode
        talk, ad = ["we walked by the river", "the weather was calm"], ["go to acme dot com", "use code acme"]
        texts = (talk * 6 + ad * 2 + talk * 6) * 3
        lines = [(5.0 * n, text) for n, text in enumerate(texts)]
        marks = [{"start": 5.0 * n, "end": 5.0 * n + 20, "sort": "sponsor", "confidence": "high"}
                 for n in range(12, len(texts), 28)]
        one = Episode("f", lines, 5.0 * len(lines), marks, {})
        with mock.patch.object(model, "WARM_UP", 5), mock.patch.object(model, "BATCH", 4):
            words = np.unique(one.hashes)
            known = model.Known(one, words, {"f": 1})
            net = model.train([known] * 4, len(words), 1, passes=20, say=lambda _: None)
        scores = model.scores_of(net, known)
        self.assertEqual(scores.shape, (len(lines), 7))
        found = np.isin(scores[:, :5].argmax(axis=1), (1, 2, 3))
        self.assertGreater((found == one.is_ad).mean(), 0.95)

    def test_words_worth_knowing(self):
        import teach_net_model as model
        from teach_net_lines import Episode
        from teach_features import fnv1a32
        marks = [{"start": 5.0, "end": 10.0, "sort": "sponsor", "confidence": "high"}]
        episodes = [Episode("f", [(0.0, "hello"), (5.0, "acme")], 10.0, marks if n < 2 else [], {}) for n in range(9)]
        self.assertEqual(model.chosen_words(episodes).tolist(), [fnv1a32(b"u:acme")])
        self.assertEqual(len(model.chosen_words(episodes * 2)), 2)


if __name__ == "__main__":
    unittest.main()
