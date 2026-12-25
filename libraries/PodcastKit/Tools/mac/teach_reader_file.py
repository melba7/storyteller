"""The file of the ad reader for the phone, which `AdReader.swift` reads. It has the form of the ad
net's file (`teach_net_file.py`): the tables of the text model, those of a line's own words, and
those of the net over the lines. Layers are turned (a row for each input), as the phone multiplies
them.

`numbers` are the reader's own (`teach_reader_model.py`), by name, as numpy arrays. Needs numpy."""
import numpy as np

import teach_net_file as net_file
from teach_reader_lines import FACTS

VERSION = 1
SORT = "pieces"
PARTS = ("q", "k", "v", "o", "f1", "f2")
HINTS = (("hint.line", "hint_line"), ("hint.piece", "hint_piece"))


def shape_of(numbers, heads, window, steps):
    """The sizes the head of the file names."""
    layers = 0
    while "enc.layers.%d.q.weight" % layers in numbers:
        layers += 1
    shape = {"word": numbers["enc.word.weight"].shape[1], "hidden": numbers["enc.layers.0.q.weight"].shape[0],
             "inner": numbers["enc.layers.0.f1.weight"].shape[0], "heads": heads, "layers": layers,
             "window": window, "own": numbers["own.weight"].shape[1], "rows": numbers["own.weight"].shape[0],
             "line": numbers["lift.weight"].shape[0], "steps": list(steps)}
    said = numbers["lift.weight"].shape[1] - 2 * shape["hidden"] - FACTS - shape["own"]
    return dict(shape, said=said) if said else shape


def tables(numbers, shape, pieces):
    """Every table of the file by name. `pieces` are the word pieces in the order of their numbers."""
    found = {"list": net_file.text(pieces)}

    def layer(name, key):
        found[name] = net_file.small(numbers[key + ".weight"].T)
        found[name + ".add"] = net_file.fine(numbers[key + ".bias"])

    def norm(name, key):
        found[name + ".gain"] = net_file.fine(numbers[key + ".weight"])
        found[name + ".shift"] = net_file.fine(numbers[key + ".bias"])

    found["pieces"] = net_file.small(numbers["enc.word.weight"])
    # Every piece is of the same kind here, so what the text model adds for that goes into the places.
    found["place"] = net_file.fine(numbers["enc.place.weight"][:shape["window"]] + numbers["enc.kind"])
    norm("first", "enc.norm")
    if "enc.up.weight" in numbers:
        layer("up", "enc.up")
    for i in range(shape["layers"]):
        for part in PARTS:
            layer("%d.%s" % (i, part), "enc.layers.%d.%s" % (i, part))
        for part in ("n1", "n2"):
            norm("%d.%s" % (i, part), "enc.layers.%d.%s" % (i, part))
    found["own"] = net_file.small(numbers["own.weight"])
    found["says"] = net_file.fine(numbers["says.weight"])
    layer("lift", "lift")
    for i in range(len(shape["steps"])):
        norm("step%d" % i, "blocks.%d.norm" % i)
        near = numbers["blocks.%d.near.weight" % i]  # out, in, the three lines
        found["step%d.near" % i] = net_file.small(np.concatenate([near[:, :, k].T for k in range(3)]))
        found["step%d.near.add" % i] = net_file.fine(numbers["blocks.%d.near.bias" % i])
        layer("step%d.mix" % i, "blocks.%d.mix" % i)
    norm("last", "last")
    layer("out", "out")
    # The phone does not look at these two: only a further lesson needs them.
    for name, key in HINTS:
        if key + ".weight" in numbers:
            layer(name, key)
    return found


def numbers_of(head, found):
    """The reader's numbers again, from the head and the tables of its file (`net_file.tables_of`), so that
    a reader can be taught further."""
    numbers = {"enc.word.weight": found["pieces"], "enc.place.weight": found["place"],
               "enc.kind": np.zeros(head["word"], np.float32),
               "own.weight": found["own"], "says.weight": found["says"]}

    def layer(name, key):
        numbers[key + ".weight"] = found[name].T
        numbers[key + ".bias"] = found[name + ".add"][0]

    def norm(name, key):
        numbers[key + ".weight"] = found[name + ".gain"][0]
        numbers[key + ".bias"] = found[name + ".shift"][0]

    norm("first", "enc.norm")
    if "up" in found:
        layer("up", "enc.up")
    for i in range(head["layers"]):
        for part in PARTS:
            layer("%d.%s" % (i, part), "enc.layers.%d.%s" % (i, part))
        for part in ("n1", "n2"):
            norm("%d.%s" % (i, part), "enc.layers.%d.%s" % (i, part))
    layer("lift", "lift")
    for i in range(len(head["steps"])):
        norm("step%d" % i, "blocks.%d.norm" % i)
        near = found["step%d.near" % i].reshape(3, head["line"], head["line"])  # the three lines, in, out
        numbers["blocks.%d.near.weight" % i] = near.transpose(2, 1, 0)
        numbers["blocks.%d.near.bias" % i] = found["step%d.near.add" % i][0]
        layer("step%d.mix" % i, "blocks.%d.mix" % i)
    norm("last", "last")
    layer("out", "out")
    for name, key in HINTS:
        if name in found:
            layer(name, key)
    return numbers


def contents(numbers, shape, pieces, share, spans, trained):
    """The bytes of the file. `share` and `spans` say how the reader counts beside the ad net."""
    head = dict(shape, version=VERSION, sort=SORT, share=share, spans=spans, trained=trained)
    return net_file.contents(head, tables(numbers, shape, pieces))
