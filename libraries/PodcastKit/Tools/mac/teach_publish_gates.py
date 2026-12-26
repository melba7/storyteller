"""The checks of teach_publish.py that are about the newest teaching files: the scorecard half of the
gate for ad-meaning.json, the shape of show-settings.json, ahead-ads.json and ad-cues.json, and what
ad-net.bin and ad-reader.bin have to be.

Standard library only. The meaning model is published only when it passes the word model's check on
held-out episodes (teach_publish.py does that half) AND the newest run of scorecard.json shows that
the row "Plus the meaning model" helps. Rows are cumulative: each stands on the row before it, so
what the model added is the difference between the two (right seconds are adSeconds - heardSeconds,
wrong seconds are cutSeconds, as in teach_settings_rows.py). The row must

- add right seconds for host_ask or network_promo (the sorts the model is meant for: plugs read
  by the host that use no ad words), which the scorecard keeps per row in total.bySort
  (seconds of the sort, and seconds of it still heard);
- add them with a precision of at least the bar (85 percent): the right seconds it added divided
  by the right and the wrong seconds it added;
- come from a scorecard that is not older than the model (a model trained after the last score
  has not been scored); a model or a scorecard run with no time in it waits too.

With no scorecard, no such row or no numbers per sort the model is not published: the phone never
runs a meaning model nobody has measured.

Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import json
import math
import os

import teach_net_file
from teach_settings_rows import SCORECARD, read_row, read_scorecard
from teach_store import Problem

MEANING_ROW = "Plus the meaning model"
SORTS = ("host_ask", "network_promo")
EPSILON = 1e-6
NETS = ("ad-net.bin", "ad-reader.bin")
# The versions the phone reads (AdNet.swift, AdReader.swift).
NET_VERSIONS = {"ad-net.bin": (1,), "ad-reader.bin": (1, 2)}
# The phone fetches these two up to 40 MB (MAX_BIG_BYTES in teaching.ts).
NET_LIMIT = 36000000
# A net that misses many ads must not take the place of one that finds them.
MIN_RECALL = 0.8


def finite(value):
    """A finite JSON number (a boolean or a string is not one)."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        return math.isfinite(value)
    except OverflowError:
        return False


def written_at(data):
    """When the meaning model says it was trained (milliseconds), or None."""
    trained = json.loads(data).get("trained")
    value = trained.get("writtenAt") if isinstance(trained, dict) else None
    return value if finite(value) else None


def sort_gain(row, before):
    """The right seconds of host_ask and network_promo that the raw row `row` has over `before`, or
    None when either row has no numbers for them."""
    gain = 0.0
    for sort in SORTS:
        found = []
        for item in (row, before):
            total = item.get("total") if isinstance(item, dict) else None
            kept = total.get("bySort") if isinstance(total, dict) else None
            one = kept.get(sort) if isinstance(kept, dict) else None
            seconds = one.get("seconds") if isinstance(one, dict) else None
            heard = one.get("heardSeconds") if isinstance(one, dict) else None
            if not (finite(seconds) and finite(heard)):
                return None
            found.append(seconds - heard)
        gain += found[0] - found[1]
    return gain


def percent(value):
    return "%g%%" % round(value * 100, 1)


def scorecard_reason(folder, meaning, minimum):
    """A sentence saying why the scorecard in `folder` does not show that the meaning model (the
    bytes `meaning`) helps, or None when it does. The rows are read as they stand in the file: the
    row before the meaning row is the one just above it there, and when that one (or the meaning
    row itself) cannot be read the model waits, so a damaged row's gain is never counted as the
    model's. When the file has a row of that name twice, the first counts, as in teach_settings.py.
    A model and a scorecard without a time cannot be matched, so they wait too."""
    try:
        root = read_scorecard(os.path.join(folder, SCORECARD))
    except Problem as error:
        return "the scorecard could not be used (%s)" % str(error).replace(" Nothing was written.", "")
    if root is None:
        return "there is no scorecard yet, so nobody has measured it (run \"Score the ad skipping\")"
    runs = root["runs"]
    newest = runs[-1] if runs else None
    items = newest.get("rows") if isinstance(newest, dict) else None
    items = items if isinstance(items, list) else []
    where = [i for i, item in enumerate(items) if isinstance(item, dict) and item.get("name") == MEANING_ROW]
    if not where:
        return "the newest run of the scorecard has no row \"%s\" (run \"Score the ad skipping\")" \
            % MEANING_ROW
    index = where[0]
    if index == 0:
        return "the scorecard has no row before \"%s\" to compare it with" % MEANING_ROW
    row, before = read_row(items[index]), read_row(items[index - 1])
    if row is None:
        return "the row \"%s\" in the scorecard cannot be read, so it says nothing about the model" \
            % MEANING_ROW
    if before is None:
        return "the row before \"%s\" in the scorecard cannot be read, so what the model added " \
            "cannot be told" % MEANING_ROW
    at, trained = newest.get("at"), written_at(meaning)
    if not finite(at):
        return "the scorecard has no time in it, so it cannot be told whether it scored this model " \
            "(run \"Score the ad skipping\")"
    if trained is None:
        return "the meaning model has no time in it, so it cannot be told whether the scorecard " \
            "scored it (run \"Score the ad skipping\")"
    if at < trained:
        return "the scorecard is older than the meaning model, so it was not scored (run " \
            "\"Score the ad skipping\")"
    right = row.total.right - before.total.right
    wrong = max(0.0, row.total.wrong - before.total.wrong)
    if right <= EPSILON:
        return "it added no right seconds to the row before it in the scorecard"
    if right / (right + wrong) < minimum - 1e-9:
        return "what it added in the scorecard was right with a precision of %s, and %s is needed" \
            % (percent(right / (right + wrong)), percent(minimum))
    gain = sort_gain(items[index], items[index - 1])
    if gain is None:
        return "the scorecard has no numbers per sort, so it cannot say whether the model finds " \
            "%s" % " or ".join(SORTS)
    if gain <= EPSILON:
        return "it added no right seconds for %s in the scorecard" % " or ".join(SORTS)
    return None


def settings_shape(data):
    """Raises ValueError (with the reason in plain words) when the phone would refuse these bytes of
    show-settings.json: it must have a list of shows, which the Mac always writes."""
    if not isinstance(json.loads(data).get("shows"), list):
        raise ValueError("it has no list of shows")


def ahead_shape(data):
    """Raises ValueError (with the reason in plain words) when the phone would refuse these bytes of
    ahead-ads.json: it must have a list of episodes, which the Mac always writes."""
    if not isinstance(json.loads(data).get("episodes"), list):
        raise ValueError("it has no list of episodes")


def cues_shape(data):
    """Raises ValueError (with the reason in plain words) when the phone would refuse these bytes of
    ad-cues.json: it must have the lists starts, returns, shows, common and usual, which the Mac
    always writes."""
    value = json.loads(data)
    for name in ("starts", "returns", "shows", "common", "usual"):
        if not isinstance(value.get(name), list):
            raise ValueError("it has no list of %s" % name)


def net_of(path):
    """The bytes of a net's file and its head as JSON bytes. Raises ValueError (with the reason in plain
    words) when the phone would refuse it, and OSError when it cannot be read."""
    size = os.path.getsize(path)
    if size > NET_LIMIT:
        raise ValueError("it is too large (%d bytes, the most is %d)" % (size, NET_LIMIT))
    with open(path, "rb") as f:
        data = f.read()
    head = teach_net_file.head_of(data)
    versions = NET_VERSIONS[os.path.basename(path)]
    if type(head.get("version")) is not int or head["version"] not in versions:
        raise ValueError("its head has no \"version\": %s" % " or ".join(str(v) for v in versions))
    return data, json.dumps(head).encode("utf-8")


def recall_reason(recall):
    """Why a net finds too few of the ads in the held-out episodes, or None when it finds enough."""
    if not finite(recall):
        return "it has no number for how many of the ads it found in the held-out episodes"
    if recall < MIN_RECALL:
        return "it found %s of the ads in the held-out episodes, and %s is needed" \
            % (percent(recall), percent(MIN_RECALL))
    return None
