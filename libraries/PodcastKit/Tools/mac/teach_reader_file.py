"""The file of the ad reader for the phone, which `AdReader.swift` reads. It has the form of the ad
net's file (`teach_net_file.py`): the tables of the text model, those of a line's own words, and
those of the net over the lines. Layers are turned (a row for each input), as the phone multiplies
them.

`numbers` are the reader's own (`teach_reader_model.py`), by name, as numpy arrays. Needs numpy."""
import numpy as np

import teach_net_file as net_file

VERSION = 1
SORT = "pieces"
PARTS = ("q", "k", "v", "o", "f1", "f2")


def shape_of(numbers, heads, window, steps):
    """The sizes the head of the file names."""
    layers = 0
    while "enc.layers.%d.q.weight" % layers in numbers:
        layers += 1
    return {"word": numbers["enc.word.weight"].shape[1], "hidden": numbers["enc.layers.0.q.weight"].shape[0],
            "inner": numbers["enc.layers.0.f1.weight"].shape[0], "heads": heads, "layers": layers,
            "window": window, "own": numbers["own.weight"].shape[1], "rows": numbers["own.weight"].shape[0],
            "line": numbers["lift.weight"].shape[0], "steps": list(steps)}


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
    return found


def contents(numbers, shape, pieces, share, spans, trained):
    """The bytes of the file. `share` and `spans` say how the reader counts beside the ad net."""
    head = dict(shape, version=VERSION, sort=SORT, share=share, spans=spans, trained=trained)
    return net_file.contents(head, tables(numbers, shape, pieces))
