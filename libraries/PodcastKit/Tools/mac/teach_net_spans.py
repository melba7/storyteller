"""How the ad net's scores become ads, exactly as the phone does it (AdNetSpans.swift), and the check
on the held-out shelf.

Of all the ways to cut the lines of an episode into show and ads this takes the best one: every ad has
to bring more than it costs to begin and to end it, and the scores for a first and a last line pay part
of that. So a lead-in with weak words is still the start of the break it leads into, and one odd line
in the middle of the show is no ad.

Needs numpy.
Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import numpy as np

from teach_shelf import scores

# How sure the net has to be of a line, what the scores for a first and a last line count, what an ad
# has to bring for its two ends, and from where on the phone calls it sure. They did best on average for
# many nets on episodes none of them had learned from (docs/PLAN.md), so they are not chosen again with
# every net.
SETTINGS = {"bias": -1.5, "edge": 0.85, "enter": 0.0, "leave": 6.0, "sure": 0.85}


def ad_odds(rows):
    """How likely each line is an ad (the three sorts the phone skips), in log odds."""
    rows = np.asarray(rows, float)[:, :5]
    chances = np.exp(rows - rows.max(axis=1, keepdims=True))
    ad = np.clip(chances[:, 1:4].sum(axis=1) / chances.sum(axis=1), 1e-6, 1 - 1e-6)
    return np.log(ad) - np.log1p(-ad)


def runs(ad, first, last, settings=SETTINGS):
    """The breaks as (first line, last line), counted from 0, in order."""
    count = len(ad)
    if not count:
        return []
    begins = settings["edge"] * np.asarray(first, float) - settings["enter"]
    ends = settings["edge"] * np.asarray(last, float) - settings["leave"]
    gain = np.asarray(ad, float) - settings["bias"]
    # The best sum of a way that is in an ad at this line, and of one that is in the show, and whether
    # each came from an ad at the line before.
    in_ad, in_show = begins[0] + gain[0], 0.0
    ad_from_ad, show_from_show = [False] * count, [False] * count
    for t in range(1, count):
        new, over = in_show + begins[t], in_ad + ends[t - 1]
        ad_from_ad[t], show_from_show[t] = in_ad >= new, in_show >= over
        in_ad, in_show = max(in_ad, new) + gain[t], max(in_show, over)
    found = []
    # An ad may run to the end of the lines, which costs nothing.
    up_to = count - 1 if in_ad + max(ends[-1], 0) >= in_show else None
    for t in range(count - 1, 0, -1):
        if up_to is not None:
            if not ad_from_ad[t]:
                found.append((t, up_to))
                up_to = None
        elif not show_from_show[t]:
            up_to = t - 1
    if up_to is not None:
        found.append((0, up_to))
    return found[::-1]


def breaks_of(rows, settings=SETTINGS):
    rows = np.asarray(rows, float)
    return runs(ad_odds(rows), rows[:, 5], rows[:, 6], settings) if len(rows) else []


def held_out(episodes, rows, settings=SETTINGS):
    """What the phone would cut in the episodes of the shelf, in seconds, as teach_publish.py reads it.
    `rows` are the net's scores of each episode's lines. A line Claude was not sure of is no ad."""
    cut = right = real = 0.0
    for episode, mine in zip(episodes, rows):
        long = episode.ends - episode.starts
        real += long[episode.is_ad].sum()
        for first, last in breaks_of(mine, settings):
            inside = slice(first, last + 1)
            cut += long[inside].sum()
            right += long[inside][episode.is_ad[inside]].sum()
    return {"episodes": len(episodes), "shows": len({one.feed for one in episodes}),
            "predictedAdSeconds": round(float(cut), 1), "adSeconds": round(float(real), 1),
            "anyAd": scores(float(right), float(cut), float(real))}
