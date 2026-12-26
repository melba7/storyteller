"""Tests for teach_reader_file.py: the file of the ad reader has every table the phone looks for
(AdReader.swift), in the shape it expects. No network, no torch.
Run: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import unittest

import numpy as np

import teach_net_file as net_file
import teach_reader_file as reader_file

PIECES = ["[PAD]", "[UNK]", "[CLS]", "[SEP]", "hello", "##s"]
WORD, HIDDEN, INNER, OWN, ROWS, LINE, STEPS = 4, 6, 10, 5, 32, 7, (1, 2)
SPANS = {"bias": -1.5, "edge": 1.0, "enter": -2.0, "leave": 6.0, "sure": 0.85}


def numbers(layers=2, up=True):
    """A reader's numbers, all different, in the shapes the training leaves them in."""
    rng = np.random.default_rng(1)
    found = {}

    def layer(name, out, into, *more):
        found[name + ".weight"] = rng.normal(size=(out, into) + more)
        found[name + ".bias"] = rng.normal(size=out)

    found["enc.word.weight"] = rng.normal(size=(len(PIECES), WORD))
    found["enc.place.weight"] = rng.normal(size=(20, WORD))
    found["enc.kind"] = rng.normal(size=WORD)
    layer("enc.norm", WORD, 1)
    if up:
        layer("enc.up", HIDDEN, WORD)
    for i in range(layers):
        for part in ("q", "k", "v", "o"):
            layer("enc.layers.%d.%s" % (i, part), HIDDEN, HIDDEN)
        layer("enc.layers.%d.f1" % i, INNER, HIDDEN)
        layer("enc.layers.%d.f2" % i, HIDDEN, INNER)
        for part in ("n1", "n2"):
            layer("enc.layers.%d.%s" % (i, part), HIDDEN, 1)
    found["own.weight"] = rng.normal(size=(ROWS, OWN))
    found["says.weight"] = rng.normal(size=(ROWS, 7))
    layer("lift", LINE, 2 * HIDDEN + 13 + OWN)
    for i in range(len(STEPS)):
        layer("blocks.%d.norm" % i, LINE, 1)
        layer("blocks.%d.near" % i, LINE, LINE, 3)
        layer("blocks.%d.mix" % i, LINE, LINE)
    layer("last", LINE, 1)
    layer("out", 7, LINE)
    return {name: value[:, 0] if value.shape[1:] == (1,) else value for name, value in found.items()}


class ReaderFileTests(unittest.TestCase):
    def file(self, **more):
        mine = numbers(**more)
        shape = reader_file.shape_of(mine, 2, 16, STEPS)
        return mine, reader_file.contents(mine, shape, PIECES, 0.6, SPANS, {"writtenAt": 1})

    def test_the_head_says_what_the_reader_is(self):
        _, data = self.file()
        head = net_file.head_of(data)
        tables = head.pop("tables")
        self.assertEqual(head, {
            "version": 2, "sort": "pieces", "word": WORD, "hidden": HIDDEN, "inner": INNER, "heads": 2,
            "layers": 2, "window": 16, "own": OWN, "rows": ROWS, "line": LINE, "steps": [1, 2], "share": 0.6,
            "spans": SPANS, "trained": {"writtenAt": 1}})
        shapes = {t["name"]: (t["rows"], t["columns"]) for t in tables}
        self.assertEqual(shapes["list"], (1, len("\n".join(PIECES))))
        for name, shape in (("pieces", (len(PIECES), WORD)), ("place", (16, WORD)), ("first.gain", (1, WORD)),
                            ("up", (WORD, HIDDEN)), ("up.add", (1, HIDDEN)), ("1.q", (HIDDEN, HIDDEN)),
                            ("1.f1", (HIDDEN, INNER)), ("1.f1.add", (1, INNER)), ("1.f2", (INNER, HIDDEN)),
                            ("1.n2.shift", (1, HIDDEN)), ("own", (ROWS, OWN)), ("says", (ROWS, 7)),
                            ("lift", (2 * HIDDEN + 13 + OWN, LINE)), ("step1.near", (3 * LINE, LINE)),
                            ("step1.near.add", (1, LINE)), ("step1.mix", (LINE, LINE)), ("last.gain", (1, LINE)),
                            ("out", (LINE, 7)), ("out.add", (1, 7))):
            self.assertEqual(shapes[name], shape, name)

    def test_what_every_piece_has_in_common_is_part_of_its_place(self):
        mine, _ = self.file()
        shape = reader_file.shape_of(mine, 2, 16, STEPS)
        kind, size, data = reader_file.tables(mine, shape, PIECES)["place"]
        self.assertEqual((kind, tuple(size)), ("f16", (16, WORD)))
        np.testing.assert_allclose(np.frombuffer(data, "<f2").reshape(16, WORD),
                                   mine["enc.place.weight"][:16] + mine["enc.kind"], atol=0.002)

    def test_a_text_model_whose_words_are_as_wide_as_it_is_has_no_lift(self):
        _, data = self.file(up=False)
        self.assertNotIn("up", [t["name"] for t in net_file.head_of(data)["tables"]])


if __name__ == "__main__":
    unittest.main()
