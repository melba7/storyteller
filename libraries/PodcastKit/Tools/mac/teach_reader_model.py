"""The ad reader itself (see teach_reader.py).

A small text model reads the transcript in windows. What it makes of a line (of its closing mark, and of
its words on average) goes into a light net over the lines, beside a few facts about the line, how its
words stand in earlier episodes and what the reader knows of the line's own words. That net looks up to some minutes away and gives seven scores:
one for each of the five classes, and how much the line looks like the first and like the last line of a
break of ads. The phone does the same sums (AdReader.swift, AdReaderEncoder.swift, AdNetSteps.swift).

Needs numpy and torch.
Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import numpy as np
import torch
import torch.nn.functional as F
from torch import nn

from teach_features import CLASSES
from teach_reader_lines import all_windows, facts_of, own_rows, places

SCORES = len(CLASSES) + 2
TOGETHER = 32  # windows that go through the text model at once


class Layer(nn.Module):
    """One layer of the text model: every piece looks at all the others of its window."""

    def __init__(self, shape, drop):
        super().__init__()
        wide = shape["hidden"]
        self.heads, self.drop = shape["heads"], drop
        self.q, self.k, self.v, self.o = (nn.Linear(wide, wide) for _ in range(4))
        self.f1, self.f2 = nn.Linear(wide, shape["inner"]), nn.Linear(shape["inner"], wide)
        self.n1, self.n2 = nn.LayerNorm(wide, eps=1e-12), nn.LayerNorm(wide, eps=1e-12)

    def forward(self, x, there):
        def parts(value):
            return value.view(*x.shape[:2], self.heads, -1).transpose(1, 2)
        seen = F.scaled_dot_product_attention(
            parts(self.q(x)), parts(self.k(x)), parts(self.v(x)), attn_mask=there,
            dropout_p=self.drop if self.training else 0.0)
        x = self.n1(x + self.off(self.o(seen.transpose(1, 2).reshape(x.shape))))
        return self.n2(x + self.off(self.f2(F.gelu(self.f1(x), approximate="tanh"))))

    def off(self, x):
        return F.dropout(x, self.drop, self.training)


class TextModel(nn.Module):
    def __init__(self, shape, drop):
        super().__init__()
        self.word = nn.Embedding(shape["pieces"], shape["word"])
        self.place = nn.Embedding(shape["places"], shape["word"])
        self.kind = nn.Parameter(torch.zeros(shape["word"]))
        self.norm = nn.LayerNorm(shape["word"], eps=1e-12)
        alike = shape["word"] == shape["hidden"]
        self.up = nn.Identity() if alike else nn.Linear(shape["word"], shape["hidden"])
        self.layers = nn.ModuleList(Layer(shape, drop) for _ in range(shape["layers"]))
        self.drop = nn.Dropout(drop)

    def forward(self, numbers, there):
        places_ = torch.arange(numbers.shape[1], device=numbers.device)
        x = self.up(self.drop(self.norm(self.word(numbers) + self.place(places_) + self.kind)))
        for layer in self.layers:
            x = layer(x, there[:, None, None, :])
        return x


class Step(nn.Module):
    """Looks at a line and the two lines `apart` before and after it."""

    def __init__(self, line, apart, drop):
        super().__init__()
        self.norm = nn.LayerNorm(line)
        self.near = nn.Conv1d(line, line, 3, padding=apart, dilation=apart)
        self.mix = nn.Linear(line, line)
        self.drop = nn.Dropout(drop)

    def forward(self, x, there):
        y = (self.norm(x) * there).transpose(1, 2)
        y = F.gelu(self.near(y).transpose(1, 2), approximate="tanh")
        return x + self.drop(self.mix(y)) * there


class Reader(nn.Module):
    """`shape` names the sizes, as the head of the phone's file does (teach_reader_file.py), and beside
    them `pieces` and `places`: how many the text model knows."""

    def __init__(self, shape, drop=0.1, drop_own=0.2):
        super().__init__()
        self.shape = dict(shape)
        self.enc = TextModel(shape, drop)
        self.own = nn.Embedding(shape["rows"], shape["own"])
        self.says = nn.Embedding(shape["rows"], SCORES)
        self.lift = nn.Linear(2 * shape["hidden"] + facts_of(shape) + shape["own"], shape["line"])
        self.blocks = nn.ModuleList(Step(shape["line"], apart, drop) for apart in shape["steps"])
        self.last = nn.LayerNorm(shape["line"])
        self.out = nn.Linear(shape["line"], SCORES)
        self.drop_own = nn.Dropout(drop_own)
        # Only for learning: what the text model alone says of a line, and of a piece.
        self.hint_line = nn.Linear(2 * shape["hidden"], len(CLASSES))
        self.hint_piece = nn.Linear(shape["hidden"], len(CLASSES))

    def lines_of(self, rows, ends, line_of, count):
        """What the text model makes of each of `count` lines: `rows` are its states, `ends` the places of
        the closing marks in them, and `line_of` the line of each state (`count` where there is none)."""
        flat = rows.reshape(-1, rows.shape[-1]).float()
        total = torch.zeros(count + 1, flat.shape[1], device=flat.device).index_add(0, line_of, flat)
        many = torch.zeros(count + 1, device=flat.device).index_add(
            0, line_of, torch.ones_like(line_of, dtype=torch.float32))
        return torch.cat([flat[ends], (total / many.clamp(min=1)[:, None])[:-1]], -1)

    def over_lines(self, text, facts, there, own, own_line):
        """The scores of lines laid out as (stretches, lines, numbers). `own` are the rows of the lines' own
        words, and `own_line` the line of each, counted over all stretches."""
        size, count = facts.shape[:2], facts.shape[0] * facts.shape[1]
        many = torch.zeros(count, device=own.device).index_add(
            0, own_line, torch.ones_like(own_line, dtype=torch.float32))

        def summed(table):
            return torch.zeros(count, table.embedding_dim, device=own.device).index_add(
                0, own_line, table(own).float())
        mine = (summed(self.own) / (many + 1).sqrt()[:, None]).view(*size, -1)
        x = self.lift(torch.cat([text, facts, self.drop_own(mine)], -1)) * there[..., None]
        for block in self.blocks:
            x = block(x, there[..., None])
        return self.out(self.last(x)) + summed(self.says).view(*size, -1)


def laid_out(found, size, nothing, count=0):
    """The windows' pieces as one table of at least `count` rows, and where there are any. A row for no
    window has one piece all the same: a text model can't look at nothing."""
    numbers = np.full((max(len(found), count), size), nothing, np.int64)
    there = np.zeros(numbers.shape, bool)
    there[:, 0] = True
    for w, window in enumerate(found):
        numbers[w, :len(window.numbers)] = window.numbers
        there[w, :len(window.numbers)] = True
    return numbers, there


@torch.no_grad()
def scores_of(reader, one, pieces, device="cpu"):
    """The seven scores of every line of a whole episode, as the phone works them out."""
    reader.eval()
    size, wide, count = reader.shape["window"], reader.shape["hidden"], len(one)
    found = all_windows(one, one.name, size, pieces)
    chosen = places(found, count, size)
    text = torch.zeros(count, 2 * wide, device=device)
    for start in range(0, len(found), TOGETHER):
        part = found[start:start + TOGETHER]
        lines = [i for i, (w, _) in enumerate(chosen) if start <= w < start + len(part)]
        if not lines:
            continue
        numbers, there = laid_out(part, size, pieces.nothing)
        rows = reader.enc(torch.from_numpy(numbers).to(device), torch.from_numpy(there).to(device))
        ends, line_of = [], np.full(numbers.shape, len(lines), np.int64)
        for k, i in enumerate(lines):
            w, line = chosen[i][0] - start, chosen[i][1]
            a, b = part[w].lines[line]
            line_of[w, a:b] = k
            ends.append(w * size + b)
        text[lines] = reader.lines_of(rows, torch.tensor(ends, device=device),
                                      torch.from_numpy(line_of.ravel()).to(device), len(lines))
    own, own_line = own_rows(one.numbers, one.at, reader.shape["rows"])
    out = reader.over_lines(
        text[None], torch.from_numpy(one.told(reader.shape)).to(device)[None],
        torch.ones(1, count, device=device),
        torch.from_numpy(own).to(device), torch.from_numpy(own_line).to(device))
    return out[0].float().cpu().numpy()
