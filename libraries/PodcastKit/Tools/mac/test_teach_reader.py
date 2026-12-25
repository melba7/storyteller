"""Tests for the ad reader's teaching: what it sees (teach_reader_lines.py), that it is the phone's reader
(teach_reader_model.py against the numbers in the app's own test, AdReaderFixture.swift), a lesson
(teach_reader_learn.py) and the command (teach_reader.py), with tiny readers on a made-up teaching
folder. What needs torch and tokenizers is left out where they are not installed. No network.
Run: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import base64
import json
import os
import re
import subprocess
import sys
import unittest
from unittest import mock

import numpy as np

import teach_net_file as net_file
import teach_reader
import teach_reader_lines as lines_
import teach_said
import test_teach_net
from test_teach_train import Folder

try:
    import tokenizers  # noqa: F401
    import torch
except ImportError:
    torch = None

FIXTURE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "Tests", "PodcastAdsTests",
                       "AdReaderFixture.swift")
LISTED = ["[PAD]", "[UNK]", "[CLS]", "[SEP]", "[MASK]"] \
    + "go to acme dot com use code we walked by the river".split()
SPANS = {"bias": 0.0, "edge": 0.5, "enter": 0.0, "leave": 0.0, "sure": 0.85}


class Marks:
    """Stands in for Pieces where only the marks are needed."""
    nothing, opening, closing, hidden = 0, 2, 3, 4


class Lines:
    """An episode whose line i has the pieces `lines[i]`."""

    def __init__(self, lines):
        self.numbers = np.array([number for one in lines for number in one], np.int64)
        self.at = np.cumsum([0] + [len(one) for one in lines])

    def __len__(self):
        return len(self.at) - 1


class WindowTests(unittest.TestCase):
    """The same windows as in AdReaderTests.swift."""

    def test_windows_hold_whole_lines_and_each_line_is_read_where_it_stands_most_inside(self):
        one = Lines([[n + 10] * 3 for n in range(9)])
        found = lines_.all_windows(one, [7], 15, Marks)
        self.assertEqual([window.first for window in found], [0, 3, 6, 1, 4, 7])
        self.assertEqual([len(window.lines) for window in found], [3, 3, 3, 3, 3, 2])
        self.assertEqual(found[1].numbers, [2, 7, 3] + [13] * 3 + [3] + [14] * 3 + [3] + [15] * 3 + [3])
        self.assertEqual(found[1].lines, [(3, 6), (7, 10), (11, 14)])
        self.assertEqual(lines_.places(found, 9, 15),
                         [(0, 0), (3, 0), (3, 1), (1, 0), (4, 0), (4, 1), (2, 0), (2, 1), (2, 2)])

    def test_a_line_longer_than_a_window_is_cut(self):
        found = lines_.all_windows(Lines([[9] * 50, [8]]), [], 16, Marks)
        self.assertEqual([len(window.numbers) for window in found], [16, 3])

    def test_the_rows_of_a_lines_own_words(self):
        rows, of = lines_.own_rows(np.array([5, 6, 7]), np.array([0, 2, 2, 3]), 100)
        self.assertEqual(rows.tolist(), [5, 6, 7, (5 * 1000003 + 6 * 31 + 7) % 100])
        self.assertEqual(of.tolist(), [0, 0, 2, 0])


def made_reader(listed=LISTED, writtenAt=1, **more):
    """The file of a tiny reader that has learned nothing yet."""
    from teach_reader_model import Reader
    torch.manual_seed(1)
    shape = dict({"word": 8, "hidden": 8, "inner": 16, "heads": 2, "layers": 1, "window": 32, "own": 4,
                  "rows": 64, "line": 8, "steps": [1, 2]}, **more)
    head = dict(shape, share=0.6, spans=SPANS)
    reader = Reader(dict(shape, pieces=len(listed), places=32))
    return teach_reader.contents(reader, head, {"list": listed}, {"writtenAt": writtenAt})


@unittest.skipUnless(torch, "torch or tokenizers is not installed")
class ReaderTests(unittest.TestCase):
    def fixture(self, name):
        """What a fixture of the app's tests lists, by name, and the reader in it."""
        with open(FIXTURE.replace("AdReaderFixture", name), encoding="utf-8") as f:
            swift = f.read()
        parts = dict(re.findall(r"static let (\w+): \[.*?\] = \[\n(.*?)\n  \]", swift, re.S))
        text = re.search(r'file = """\n(.*?)"""', swift, re.S).group(1)
        return parts, *net_file.tables_of(base64.b64decode("".join(text.split())))

    def test_it_gives_the_scores_the_phone_gives(self):
        from teach_reader_lines import Episode, Pieces
        from teach_reader_model import scores_of
        parts, head, found = self.fixture("AdReaderFixture")
        lines = [(float(start), said) for start, said in re.findall(r'\(([\d.]+), "(.*)"\)', parts["lines"])]
        expected = json.loads("[" + parts["scores"].strip().rstrip(",") + "]")
        pieces = Pieces(found["list"])
        one = Episode("feed", "The River Show", lines, 150.0, [], pieces)
        self.assertEqual(pieces.of(said for _, said in lines),
                         json.loads("[" + parts["pieces"].strip().rstrip(",") + "]"))
        scores = scores_of(teach_reader.reader_of(head, found), one, pieces)
        np.testing.assert_allclose(scores, expected, atol=0.002)
        # A reader that is also told how the words stand in the episodes heard before.
        parts, head, found = self.fixture("AdReaderSaidFixture")
        self.assertEqual(head["said"], teach_said.FACTS)
        heard = [(show, json.loads(said)) for show, said in re.findall(r'\("(\w+)", (\[.*\])\)', parts["before"])]
        self.assertEqual([show for show, _ in heard], ["river", "river", "tea"])
        known = {}
        memory = teach_said.Memory([teach_said.Said(said, show, 1, known) for show, said in heard])
        one.said = [memory.facts(teach_said.Said([said for _, said in lines], "river", 2, known))]
        scores = scores_of(teach_reader.reader_of(head, found), one, pieces)
        np.testing.assert_allclose(scores, json.loads("[" + parts["scores"].strip().rstrip(",") + "]"), atol=0.002)

    def test_its_file_gives_the_same_reader_back(self):
        for more in ({}, {"said": teach_said.FACTS}):
            head, found = net_file.tables_of(made_reader(**more))
            self.assertEqual(head.get("said"), more.get("said"))
            again = teach_reader.contents(teach_reader.reader_of(head, found), head, found, {"writtenAt": 1})
            there, back = net_file.tables_of(again)
            self.assertEqual({name: head[name] for name in head if name != "tables"},
                             {name: there[name] for name in there if name != "tables"})
            self.assertEqual(set(found), set(back))
            for name, table in found.items():
                if name == "list":
                    self.assertEqual(back[name], LISTED)
                else:
                    np.testing.assert_allclose(back[name], table, atol=1e-3, err_msg=name)

    def test_a_lesson_tells_it_what_fuller_and_emptier_memories_know(self):
        from teach_reader_learn import batch_of, lessons
        from teach_reader_lines import FACTS, Episode, Pieces
        pieces = Pieces(LISTED)
        one = Episode("f", "the river", [(5.0 * k, "we walked by the river") for k in range(30)], 150.0, [], pieces)
        self.assertEqual(one.said[0].max(), 0)
        one.said = [np.full((30, teach_said.FACTS), value, np.float32) for value in (1, 2)]
        seen = set()
        for seed in range(12):
            rng = np.random.default_rng(seed)
            plan = lessons([one], 32, pieces, rng)
            facts = batch_of(plan[0], {"window": 32, "rows": 64, "said": teach_said.FACTS}, pieces, rng)["facts"]
            self.assertEqual(facts.shape[2], FACTS + teach_said.FACTS)
            seen |= set(facts[..., FACTS:].unique().tolist())
        self.assertEqual(seen, {0, 1, 2})
        self.assertEqual(batch_of(plan[0], {"window": 32, "rows": 64}, pieces, rng)["facts"].shape[2], FACTS)

    def test_a_lesson_goes_over_every_line_once(self):
        from teach_reader_learn import TOGETHER, batch_of, lessons
        from teach_reader_lines import Episode, Pieces
        pieces = Pieces(LISTED)
        texts = ["we walked by the river", "go to acme dot com", "use code acme"]
        marks = [{"start": 100.0, "end": 130.0, "sort": "sponsor", "confidence": "high"}]
        made = [Episode("f", "the river", [(5.0 * k, texts[k % 3]) for k in range(count)], 5.0 * count, marks,
                        pieces) for count in (400, 70, 3)]
        plan = lessons(made, 32, pieces, np.random.default_rng(3))
        seen = [np.zeros(len(one), int) for one in made]
        for batch in plan:
            self.assertLessEqual(sum(len(group) for _, group in batch), TOGETHER)
            for one, group in batch:
                for window in group:
                    seen[made.index(one)][window.first:window.first + len(window.lines)] += 1
        for one in seen:
            self.assertTrue((one == 1).all())
        shape = {"window": 32, "rows": 64}
        with mock.patch("teach_reader_learn.HIDE", 0):
            batch = batch_of(plan[0], shape, pieces, np.random.default_rng(3))
        real = batch["real"].flatten().bool()
        self.assertTrue((batch["numbers"].flatten()[batch["ends"].flatten()[real]] == pieces.closing).all())
        self.assertEqual(batch["numbers"].shape, (TOGETHER, 32))
        words = [end - start for _, group in plan[0] for window in group for start, end in window.lines]
        self.assertEqual(int((batch["line_of"] < len(real)).sum()), sum(words))

    def test_it_learns_to_tell_ads_from_talk(self):
        from teach_reader_learn import loss_on, teach
        from teach_reader_lines import Episode, Pieces
        from teach_reader_model import scores_of
        pieces = Pieces(LISTED)
        texts = (["we walked by the river", "the river"] * 8 + ["go to acme dot com", "use code acme"] * 2) * 3
        marks = [{"start": 5.0 * n, "end": 5.0 * n + 20, "sort": "sponsor", "confidence": "high"}
                 for n in range(16, len(texts), 20)]
        lines = [(5.0 * n, text) for n, text in enumerate(texts)]
        one = Episode("f", "the river", lines, 5.0 * len(texts), marks, pieces)
        reader = teach_reader.reader_of(*net_file.tables_of(made_reader()))
        before = loss_on([one], [scores_of(reader, one, pieces)])
        with mock.patch("teach_reader_learn.RATE", 0.003), \
                mock.patch("teach_reader_learn.RATE_OVER_LINES", 0.01):
            teach(reader, [one] * 200, pieces, say=lambda _: None)
        scores = scores_of(reader, one, pieces)
        self.assertLess(loss_on([one], [scores]), before / 4)
        found = np.isin(scores[:, :5].argmax(axis=1), (1, 2, 3))
        self.assertGreater((found == one.is_ad).mean(), 0.95)


def run(folder, *arguments, now=100 * teach_reader.DAY):
    said = []
    code = teach_reader.main(["--folder", folder.path, "--min-episodes", "3"] + list(arguments),
                             say=said.append, now=lambda: now)
    return code, said


class SetUpTests(unittest.TestCase):
    def test_without_a_reader_there_is_nothing_to_teach(self):
        code, said = run(Folder(self))
        self.assertEqual((code, len(said)), (0, 1))
        self.assertIn("no reader to teach further", said[0])

    def test_a_damaged_reader_is_a_problem(self):
        folder = Folder(self)
        with open(folder.file("ad-reader.bin"), "wb") as f:
            f.write(b"ADNET 1\n")
        code, said = run(folder)
        self.assertEqual(code, 2)
        self.assertIn("cannot be read", said[0])

    def test_without_torch_it_says_which_python_has_it(self):
        folder = Folder(self)
        net_file.write(folder.file("ad-reader.bin"),
                       net_file.contents({"version": 1}, {"list": net_file.text(["a"])}))
        with mock.patch.dict(sys.modules, {"torch": None}):
            code, said = run(folder)
        self.assertEqual(code, 2)
        self.assertIn("python-mood", said[0])

    def test_the_limits_of_the_chips_memory_stand_before_torch_is_loaded(self):
        """A stand-in for torch, which reads them only then, says what it finds."""
        folder = Folder(self)
        net_file.write(folder.file("ad-reader.bin"),
                       net_file.contents({"version": 1}, {"list": net_file.text(["a"])}))
        with open(folder.file("torch.py"), "w") as f:
            f.write("import os, sys\n"
                    "print(sorted(name for name in os.environ if name.startswith('PYTORCH_')))\n"
                    "backends = mps = cuda = sys.modules[__name__]\n"
                    "def is_available(): return False\n")
        known = {name: value for name, value in os.environ.items() if not name.startswith("PYTORCH_")}
        ended = subprocess.run([sys.executable, teach_reader.__file__, "--folder", folder.path],
                               env=dict(known, PYTHONPATH=folder.path), capture_output=True, text=True)
        self.assertEqual(ended.returncode, 0, ended.stderr)
        found, said = ended.stdout.splitlines()
        self.assertEqual(found, str(["PYTORCH_ENABLE_MPS_FALLBACK", "PYTORCH_MPS_HIGH_WATERMARK_RATIO",
                                     "PYTORCH_MPS_LOW_WATERMARK_RATIO"]))
        self.assertIn("no graphics chip", said)


@unittest.skipUnless(torch, "torch or tokenizers is not installed")
class CommandTests(unittest.TestCase):
    def setUp(self):
        self.folder = test_teach_net.TeachTests.folder(self)
        with open(self.folder.file("shelf.json"), "w") as f:
            json.dump({"version": 1, "episodes": [self.folder.entries[-1]["id"]]}, f)
        self.old = made_reader(writtenAt=90 * teach_reader.DAY)
        net_file.write(self.folder.file("ad-reader.bin"), self.old)

    def written(self):
        with open(self.folder.file("ad-reader.bin"), "rb") as f:
            return f.read()

    def test_a_lesson_that_helps_is_written_with_its_check(self):
        with mock.patch.object(teach_reader, "chip", lambda: "cpu"), \
                mock.patch("teach_reader_learn.RATE_OVER_LINES", 0.05):
            code, said = run(self.folder)
        self.assertEqual(code, 0, said)
        head = net_file.head_of(self.written())
        self.assertEqual((head["share"], head["spans"], head["sort"]), (0.6, SPANS, "pieces"))
        trained = head["trained"]
        self.assertEqual((trained["writtenAt"], trained["episodes"]), (100 * teach_reader.DAY, 7))
        self.assertEqual((trained["heldOut"]["episodes"], trained["heldOut"]["adSeconds"]), (1, 50))
        self.assertTrue(any("before the lesson" in line for line in said), said)

    def test_a_reader_that_is_told_what_was_said_before_learns_with_it(self):
        def lesson(reader, learning, shelved, *_):
            seen.extend(learning + shelved)
        for more, tables in ({}, 1), ({"said": teach_said.FACTS}, len(teach_said.SHARES)):
            seen = []
            net_file.write(self.folder.file("ad-reader.bin"), made_reader(**more))
            with mock.patch.object(teach_reader, "chip", lambda: "cpu"), \
                    mock.patch.object(teach_reader, "lesson", lesson):
                self.assertEqual(run(self.folder)[0], 0)
            self.assertEqual(len(seen), 8)
            for one in seen:
                self.assertEqual([table.shape for table in one.said], [(len(one), teach_said.FACTS)] * tables)
        # The last episode knows of all the others, and phones that heard fewer of them know of fewer.
        heard = [round(float(np.expm1(7 * table[0, 8]))) for table in max(seen, key=lambda one: one.words.at).said]
        self.assertEqual(heard[0], 7)
        self.assertEqual(sorted(heard, reverse=True), heard)

    def test_a_lesson_that_does_not_help_changes_nothing(self):
        with mock.patch.object(teach_reader, "chip", lambda: "cpu"), \
                mock.patch("teach_reader_learn.loss_on", side_effect=[1.0, 1.1]):
            code, said = run(self.folder)
        self.assertEqual(code, 0, said)
        self.assertIn("did not help", said[-1])
        self.assertEqual(self.written(), self.old)

    def test_it_waits_until_the_last_lesson_is_old_enough(self):
        code, said = run(self.folder, "--every", "14")
        self.assertEqual((code, len(said)), (0, 1))
        self.assertIn("10 days ago", said[0])

    def test_without_a_graphics_chip_it_leaves(self):
        with mock.patch.object(teach_reader, "chip", lambda: None):
            code, said = run(self.folder, "--every", "7")
        self.assertEqual((code, len(said)), (0, 1))
        self.assertIn("no graphics chip", said[0])
        self.assertEqual(self.written(), self.old)

    def test_with_too_few_episodes_nothing_is_taught(self):
        with mock.patch.object(teach_reader, "chip", lambda: "cpu"):
            code, said = run(self.folder, "--min-episodes", "100")
        self.assertEqual(code, 0)
        self.assertIn("too few", said[-1])
        self.assertEqual(self.written(), self.old)


if __name__ == "__main__":
    unittest.main()
