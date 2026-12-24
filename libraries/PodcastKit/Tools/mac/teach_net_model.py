"""The ad net and how it learns (see teach_net.py).

A line is the sum of what it knows of its words, beside a few facts about the line (teach_net_lines.py)
and what it knows of the show. A light net then looks from each line to the lines around it, up to some
minutes away, and gives seven scores: one for each of the five classes, and how much the line looks like
the first and like the last line of a break of ads. The phone does the same sums (AdNet.swift,
AdNetSteps.swift).

Needs numpy and torch (the Mac's python-mood environment has both). It uses the processor, not the
graphics chip, which is no quicker for this.

Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import math

import numpy as np
import torch
import torch.nn.functional as F
from torch import nn

import teach_net_file as file
from teach_features import CLASSES
from teach_net_lines import FACTS, IGNORED

SCORES = len(CLASSES) + 2
WORD, SHOW, LINE = 96, 16, 160  # numbers for each word, each show, and each line inside the net
STEPS = (1, 2, 4, 8, 16, 1)  # how far apart the three lines are that each step looks at
AROUND = 5  # lines whose words' own scores are looked at together

# A word is worth knowing when it stands in the ads of 2 episodes, or anywhere in 10.
IN_ADS, ANYWHERE = 2, 10

STRETCH, BATCH, PASSES = 160, 24, 3  # lines in a row, rows at once, times over all episodes
RATE, WARM_UP, DECAY = 0.003, 200, 0.01
DROP = 0.2  # of the numbers inside the net
DROP_WORDS = 0.2  # so that no ad is known by a few words alone
FORGET_LENGTH = 0.15  # how often the net is not told the length of the episode
FORGET_SHOW = 0.3  # and how often not which show it is, as for a show it has never heard
BORDER_COST = 2.0  # how much more the lines at the borders of a break count
EDGE_COST = 8.0  # and how much more a first or last line than one that is not
KEEP, KEEP_EVERY = 0.98, 5  # the net that is kept is a slow average of the one that learns


def chosen_words(episodes):
    """The hashes of the words and pairs worth knowing, in order."""
    def count(lists):
        lists = list(lists)
        return np.unique(np.concatenate(lists), return_counts=True) if lists else (np.zeros(0, np.uint32),) * 2
    words, times = count(np.unique(e.hashes) for e in episodes)
    in_ads, ad_times = count(np.unique(e.ad_hashes()) for e in episodes)
    return np.union1d(words[times >= ANYWHERE], in_ads[ad_times >= IN_ADS]).astype(np.uint32)


class Known:
    """An episode as the net sees it: the rows of the words it knows, and the finished facts."""

    def __init__(self, episode, words, shows):
        at = np.minimum(np.searchsorted(words, episode.hashes), len(words) - 1)
        hit = words[at] == episode.hashes
        every = np.diff(episode.at)
        self.rows = at[hit].astype(np.int64)
        self.at = np.concatenate([[0], np.cumsum(hit)])[episode.at]
        self.facts = episode.facts.copy()
        self.facts[:, FACTS - 1] = 1 - np.diff(self.at) / np.maximum(every, 1)
        self.show = shows.get(episode.feed, 0)
        self.classes, self.first, self.last = episode.classes, episode.first, episode.last
        self.is_ad = episode.is_ad

    def __len__(self):
        return len(self.facts)


class Step(nn.Module):
    """Looks at a line and the two lines `apart` before and after it."""

    def __init__(self, apart):
        super().__init__()
        self.norm = nn.LayerNorm(LINE)
        self.near = nn.Conv1d(LINE, LINE, 3, padding=apart, dilation=apart)
        self.mix = nn.Linear(LINE, LINE)
        self.drop = nn.Dropout(DROP)

    def forward(self, x, there):
        y = (self.norm(x) * there).transpose(1, 2)
        y = F.gelu(self.near(y).transpose(1, 2), approximate="tanh")
        return x + self.drop(self.mix(y)) * there


class Net(nn.Module):
    def __init__(self, words, shows):
        super().__init__()
        self.words = nn.EmbeddingBag(words, WORD, mode="sum", include_last_offset=True)
        self.says = nn.EmbeddingBag(words, SCORES, mode="sum", include_last_offset=True)
        self.shows = nn.Embedding(shows + 1, SHOW)  # row 0 is for a show it does not know
        self.lift = nn.Linear(WORD + SHOW + FACTS, LINE)
        self.steps = nn.ModuleList(Step(apart) for apart in STEPS)
        self.last = nn.LayerNorm(LINE)
        self.out = nn.Linear(LINE, SCORES)
        self.around = nn.Conv1d(SCORES, SCORES, AROUND, padding=AROUND // 2)
        self.drop = nn.Dropout(DROP)
        nn.init.normal_(self.words.weight, std=0.02)
        for one in (self.says.weight, self.around.weight, self.around.bias):
            nn.init.zeros_(one)

    def forward(self, batch):
        size = batch["there"].shape
        rows, at = batch["rows"], batch["at"]
        count = (at[1:] - at[:-1]).view(*size, 1).float()
        words = self.words(rows, at).view(*size, WORD) / (count + 1).sqrt()
        says = self.says(rows, at).view(*size, SCORES)
        show = self.shows(batch["show"])[:, None].expand(*size, SHOW)
        x = self.lift(torch.cat([self.drop(words), show, batch["facts"]], -1))
        there = batch["there"][..., None]
        for step in self.steps:
            x = step(x, there)
        around = self.around(says.transpose(1, 2)).transpose(1, 2)
        return self.out(self.last(x)) + says + around


def batch_of(pieces, length, rng=None):
    """`pieces` (an episode, its first line and the line after the last) as what the net takes, each
    filled up to `length` lines. With `rng` some of it is left out, as when learning."""
    size = (len(pieces), length)
    facts = np.zeros(size + (FACTS,), np.float32)
    there, first, last = (np.zeros(size, np.float32) for _ in range(3))
    cost = np.ones(size, np.float32)
    classes = np.full(size, IGNORED, np.int64)
    counts, show, rows = np.zeros(size, np.int64), np.zeros(len(pieces), np.int64), []
    for i, (one, a, b) in enumerate(pieces):
        n = b - a
        mine, count = one.rows[one.at[a]:one.at[b]], np.diff(one.at[a:b + 1])
        if rng is not None:
            stays = rng.random(len(mine)) >= DROP_WORDS
            count = np.bincount(np.repeat(np.arange(n), count)[stays], minlength=n)
            mine = mine[stays]
        rows.append(mine)
        counts[i, :n], facts[i, :n], there[i, :n] = count, one.facts[a:b], 1
        classes[i, :n], first[i, :n], last[i, :n] = one.classes[a:b], one.first[a:b], one.last[a:b]
        show[i] = one.show
        if rng is not None:
            if rng.random() < FORGET_LENGTH:
                facts[i, :, 6:12] = 0
            if rng.random() < FORGET_SHOW:
                show[i] = 0
            for k in np.nonzero(one.is_ad[a + 1:b] != one.is_ad[a:b - 1])[0]:
                cost[i, max(0, k - 1):k + 3] = BORDER_COST
    batch = dict(rows=np.concatenate(rows), at=np.concatenate([[0], np.cumsum(counts.ravel())]),
                 facts=facts, there=there, show=show, classes=classes, first=first, last=last, cost=cost)
    return {name: torch.from_numpy(value) for name, value in batch.items()}


def loss_of(scores, batch):
    """How wrong the scores are: the classes, and the first and last lines."""
    known = (batch["classes"] != IGNORED).float()
    cost = (known * batch["cost"]).flatten()
    kinds = F.cross_entropy(scores[..., :len(CLASSES)].flatten(0, 1),
                            batch["classes"].flatten().clamp(min=0), reduction="none")
    loss = (kinds * cost).sum() / cost.sum().clamp(min=1)
    for place, true in ((len(CLASSES), "first"), (len(CLASSES) + 1, "last")):
        edge = F.binary_cross_entropy_with_logits(
            scores[..., place], batch[true], reduction="none", pos_weight=torch.tensor(EDGE_COST))
        loss = loss + (edge * known).sum() / known.sum().clamp(min=1)
    return loss


def lessons(episodes, rng, passes):
    """The batches of the whole training: every episode cut into stretches at another place each time."""
    plan = []
    for _ in range(passes):
        pieces = []
        for one in episodes:
            for a in range(-int(rng.integers(0, STRETCH)), len(one), STRETCH):
                b = min(len(one), a + STRETCH)
                if b - max(a, 0) > 8:
                    pieces.append((one, max(a, 0), b))
        rng.shuffle(pieces)
        plan += [pieces[k:k + BATCH] for k in range(0, len(pieces), BATCH)]
    return plan


def train(episodes, words, shows, seed=1, passes=PASSES, say=print):
    """A net taught on the episodes (`Known`)."""
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    net = Net(words, shows)
    plan = lessons(episodes, rng, passes)
    plain = [p for name, p in net.named_parameters() if p.ndim < 2]
    heavy = [p for name, p in net.named_parameters() if p.ndim >= 2]
    learner = torch.optim.AdamW([dict(params=heavy, weight_decay=DECAY), dict(params=plain, weight_decay=0)],
                                lr=RATE, betas=(0.9, 0.99))
    kept = [value.detach().clone() for value in net.state_dict().values()]
    recent = None
    for number, pieces in enumerate(plan):
        net.train()
        share = min(1, (number + 1) / WARM_UP) * (1 + math.cos(math.pi * number / len(plan))) / 2
        for group in learner.param_groups:
            group["lr"] = RATE * share
        batch = batch_of(pieces, STRETCH, rng)
        loss = loss_of(net(batch), batch)
        learner.zero_grad()
        loss.backward()
        nn.utils.clip_grad_norm_(net.parameters(), 1.0)
        learner.step()
        if number % KEEP_EVERY == 0:
            keep = min(KEEP, (1 + number / KEEP_EVERY) / (10 + number / KEEP_EVERY))
            with torch.no_grad():
                torch._foreach_lerp_(kept, list(net.state_dict().values()), 1 - keep)
        recent = float(loss.detach()) if recent is None else 0.98 * recent + 0.02 * float(loss.detach())
        if (number + 1) % max(1, len(plan) // 6) == 0:
            say("Lesson %d of %d: loss %.4f." % (number + 1, len(plan), recent))
    net.load_state_dict(dict(zip(net.state_dict(), kept)))
    return net.eval()


@torch.no_grad()
def scores_of(net, one):
    """The seven scores of every line of a whole episode."""
    return net(batch_of([(one, 0, len(one))], len(one)))[0].numpy()


def tables(net, words):
    """The net's numbers as the phone's file holds them: every layer with a row for each number that goes
    in, and the lines a step looks at one after the other."""
    def of(value):
        return value.detach().float().numpy()

    def side_by_side(layer):
        return np.concatenate(list(of(layer.weight).transpose(2, 1, 0)))

    found = {"list": file.whole(words), "words": file.small(of(net.words.weight)),
             "says": file.small(of(net.says.weight)), "shows": file.fine(of(net.shows.weight)),
             "around": file.fine(side_by_side(net.around)), "around.add": file.fine(of(net.around.bias)),
             "lift": file.fine(of(net.lift.weight).T), "lift.add": file.fine(of(net.lift.bias))}
    for i, step in enumerate(net.steps):
        found.update({
            "step%d.gain" % i: file.fine(of(step.norm.weight)),
            "step%d.shift" % i: file.fine(of(step.norm.bias)),
            "step%d.near" % i: file.fine(side_by_side(step.near)),
            "step%d.near.add" % i: file.fine(of(step.near.bias)),
            "step%d.mix" % i: file.fine(of(step.mix.weight).T),
            "step%d.mix.add" % i: file.fine(of(step.mix.bias))})
    found.update({"last.gain": file.fine(of(net.last.weight)), "last.shift": file.fine(of(net.last.bias)),
                  "out": file.fine(of(net.out.weight).T), "out.add": file.fine(of(net.out.bias))})
    return found
