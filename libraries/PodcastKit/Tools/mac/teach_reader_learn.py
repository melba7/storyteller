"""How the ad reader is taught further (see teach_reader.py).

One lesson goes over every episode once. The windows are cut at another place each time, some words are
hidden, and now and then the reader is not told the show's name or the episode's length, so it does not
learn the marked episodes by heart. The text model at the bottom changes slowly, the net over the lines
faster.

Needs numpy and torch. It is meant for a Mac's graphics chip: on the processor a lesson takes days.
Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import time

import numpy as np
import torch
import torch.nn.functional as F
from torch import nn

from teach_features import CLASSES
from teach_net_lines import IGNORED
from teach_reader_lines import facts_of, own_rows, windows
from teach_reader_model import laid_out

TOGETHER, IN_A_ROW = 16, 4  # windows in a batch, and at most of one episode one after the other
EVEN = 64  # lines are filled up to a multiple of this, because the chip is slow with ever new sizes
RATE, RATE_OVER_LINES = 1.5e-4, 5e-4  # of the text model's last layer, and of the net over the lines
CALMER = 0.9  # each layer below learns this much slower than the one above
WARM_UP, DECAY = 0.05, 0.01
SHIFT, LONG = 24, 60  # the first window ends this many lines early at most, in episodes longer than that
FORGET_NAME, FORGET_LENGTH = 0.3, 0.15  # how often the reader is not told them
HIDE, DROP_OWN = 0.05, 0.25  # of the pieces, and of the line's own words
BORDER_COST = 3.0  # how much more the lines at the borders of a break count
EDGE_COST = 8.0  # and how much more a first or last line than one that is not
HINT_LINE, HINT_PIECE = 0.3, 0.5  # what the text model alone has to say of the lines and the pieces


def lessons(episodes, size, pieces, rng):
    """The batches of one lesson: lists of (episode, neighbouring windows)."""
    parts = []
    for one in episodes:
        name = one.name if rng.random() >= FORGET_NAME else []
        shift = int(rng.integers(0, SHIFT)) if len(one) > LONG else 0
        cut = windows(one, 0, shift, name, size, pieces) + windows(one, shift, len(one), name, size, pieces)
        first = int(rng.integers(0, IN_A_ROW))
        groups = [cut[:first]] + [cut[k:k + IN_A_ROW] for k in range(first, len(cut), IN_A_ROW)]
        parts += [(one, group) for group in groups if group]
    plan, batch, held = [], [], 0
    for k in rng.permutation(len(parts)):
        if batch and held + len(parts[k][1]) > TOGETHER:
            plan.append(batch)
            batch, held = [], 0
        batch.append(parts[k])
        held += len(parts[k][1])
    return plan + [batch] if batch else plan


def border_costs(is_ad):
    """How much each line counts."""
    cost = np.ones(len(is_ad), np.float32)
    for k in np.nonzero(is_ad[1:] != is_ad[:-1])[0]:
        cost[max(0, k - 1):k + 3] = BORDER_COST
    return cost


def batch_of(parts, shape, pieces, rng):
    """`parts` (episodes with neighbouring windows) as tensors, some of it hidden or left out."""
    found = [window for _, group in parts for window in group]
    numbers, there = laid_out(found, shape["window"], pieces.nothing, TOGETHER)
    words = there & (numbers != pieces.opening) & (numbers != pieces.closing)
    numbers[words & (rng.random(numbers.shape) < HIDE)] = pieces.hidden
    longest = max(sum(len(window.lines) for window in group) for _, group in parts)
    size = (len(parts), -(-longest // EVEN) * EVEN)
    facts = np.zeros(size + (facts_of(shape),), np.float32)
    real, first, last = (np.zeros(size, np.float32) for _ in range(3))
    cost, classes = np.ones(size, np.float32), np.full(size, IGNORED, np.int64)
    ends = np.zeros(size, np.int64)
    line_of = np.full(numbers.shape, size[0] * size[1], np.int64)
    of_piece = np.full(numbers.shape, IGNORED, np.int64)
    own, own_line = [], []
    w = 0
    for i, (one, group) in enumerate(parts):
        a, b = group[0].first, group[-1].first + len(group[-1].lines)
        n = b - a
        for window in group:
            for k, (start, end) in enumerate(window.lines, window.first):
                ends[i, k - a] = w * numbers.shape[1] + end
                line_of[w, start:end] = i * size[1] + k - a
                of_piece[w, start:end + 1] = one.classes[k]
            w += 1
        # Another memory each time: a phone may have heard many episodes before this one, or few.
        facts[i, :n], real[i, :n] = one.told(shape, int(rng.integers(len(one.said))))[a:b], 1
        if rng.random() < FORGET_LENGTH:
            facts[i, :, 6:12] = 0
        classes[i, :n], first[i, :n], last[i, :n] = one.classes[a:b], one.first[a:b], one.last[a:b]
        cost[i, :n] = border_costs(one.is_ad[a:b])
        rows, lines = own_rows(one.numbers[one.at[a]:one.at[b]], one.at[a:b + 1] - one.at[a], shape["rows"])
        stays = rng.random(len(rows)) >= DROP_OWN
        own.append(rows[stays])
        own_line.append(lines[stays] + i * size[1])
    batch = dict(numbers=numbers, there=there, ends=ends, line_of=line_of, of_piece=of_piece, facts=facts,
                 real=real, classes=classes, first=first, last=last, cost=cost,
                 own=np.concatenate(own), own_line=np.concatenate(own_line))
    return {name: torch.from_numpy(value) for name, value in batch.items()}


def loss_of(reader, batch):
    """How wrong the reader is about the lines of a batch: the classes, the first and last lines, and what
    its text model alone says."""
    rows = reader.enc(batch["numbers"], batch["there"])
    size = batch["real"].shape
    text = reader.lines_of(rows, batch["ends"].flatten(), batch["line_of"].flatten(), size.numel())
    text = text.view(*size, -1)
    scores = reader.over_lines(text, batch["facts"], batch["real"], batch["own"], batch["own_line"]).float()
    known = (batch["classes"] != IGNORED).float()

    def kinds(said, true, cost):
        wrong = F.cross_entropy(said.flatten(0, 1).float(), true.flatten().clamp(min=0), reduction="none")
        return (wrong * cost.flatten()).sum() / cost.sum().clamp(min=1)

    lines = kinds(scores[..., :len(CLASSES)], batch["classes"], known * batch["cost"])
    loss = lines
    for place, true in ((len(CLASSES), "first"), (len(CLASSES) + 1, "last")):
        edge = F.binary_cross_entropy_with_logits(
            scores[..., place], batch[true], reduction="none",
            pos_weight=torch.tensor(EDGE_COST, device=scores.device))
        loss = loss + (edge * known).sum() / known.sum().clamp(min=1)
    loss = loss + HINT_LINE * kinds(reader.hint_line(text), batch["classes"], known * batch["cost"])
    marked = (batch["of_piece"] != IGNORED).float()
    return loss + HINT_PIECE * kinds(reader.hint_piece(rows), batch["of_piece"], marked), lines


def learner_of(reader):
    """The optimizer, with a pace for every layer."""
    layers = len(reader.enc.layers)
    groups = {}
    for name, value in reader.named_parameters():
        if name.startswith("enc.layers."):
            rate = RATE * CALMER ** (layers - 1 - int(name.split(".")[2]))
        else:
            rate = RATE * CALMER ** layers if name.startswith("enc.") else RATE_OVER_LINES
        groups.setdefault((rate, 0.0 if value.ndim < 2 else DECAY), []).append(value)
    return torch.optim.AdamW([dict(params=values, lr=rate, weight_decay=decay, pace=rate)
                              for (rate, decay), values in groups.items()], betas=(0.9, 0.999), eps=1e-6)


def teach(reader, episodes, pieces, seed=1, say=print):
    """One lesson: the reader learns from every episode once."""
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    device = next(reader.parameters()).device
    plan = lessons(episodes, reader.shape["window"], pieces, rng)
    warm_up = max(1, int(len(plan) * WARM_UP))
    learner = learner_of(reader)
    reader.train()
    reader.drop_own.p = DROP_OWN
    recent, began = [], time.time()
    for number, parts in enumerate(plan):
        share = number / warm_up if number < warm_up else (len(plan) - number) / max(1, len(plan) - warm_up)
        for group in learner.param_groups:
            group["lr"] = group["pace"] * share
        batch = {name: value.to(device) for name, value in batch_of(parts, reader.shape, pieces, rng).items()}
        with torch.autocast(device.type, dtype=torch.bfloat16, enabled=device.type != "cpu"):
            loss, lines = loss_of(reader, batch)
        learner.zero_grad(set_to_none=True)
        loss.backward()
        nn.utils.clip_grad_norm_(reader.parameters(), 1.0)
        learner.step()
        if number % 10 == 0:
            recent = recent[-19:] + [float(lines.detach())]
        if number == 50 or (number + 1) % max(1, len(plan) // 6) == 0:
            left = (time.time() - began) / (number + 1) * (len(plan) - number - 1) / 60
            say("Step %d of %d: loss %.4f, about %.0f minutes left."
                % (number + 1, len(plan), sum(recent) / len(recent), left))
    return reader.eval()


def loss_on(episodes, rows):
    """How wrong the scores of these episodes (`rows`, one table each) are about their marked lines, on
    average. The lines at the borders of a break count more, as in a lesson."""
    wrong = counted = 0.0
    for one, mine in zip(episodes, rows):
        mine = np.asarray(mine, float)[:, :len(CLASSES)]
        most = mine.max(axis=1)
        chances = mine - most[:, None] - np.log(np.exp(mine - most[:, None]).sum(axis=1))[:, None]
        known = one.classes != IGNORED
        cost = border_costs(one.is_ad) * known
        wrong -= (cost * chances[np.arange(len(one)), np.where(known, one.classes, 0)]).sum()
        counted += cost.sum()
    return wrong / max(counted, 1.0)


def averaged(one, other):
    """The numbers in the middle between two readers: better than either end of a lesson."""
    return {name: (value.cpu() + other[name].cpu()) / 2 for name, value in one.items()}
