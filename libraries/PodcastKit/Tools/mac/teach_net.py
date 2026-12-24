#!/usr/bin/env python3
"""Teaches the ad net, the phone's own finder of ads in the words of an episode, and writes it as
ad-net.bin. Where the phone has it, it finds the ads in place of the word rules and the word model.

  teach_net.py [--folder F] [--labels labels] [--seed 1] [--min-episodes 100]

It reads <folder>/episodes.json, transcripts/<id>.txt and <labels>/<id>.json, as teach_train.py does,
and learns from nothing but them: no model from anywhere else is needed, so it can be taught again
every night on all the episodes Claude has marked. That takes 5 to 10 minutes.

- It never learns from the held-out shelf (shelf.json, which teach_train.py writes just before), from the
  sealed exam (exam.json), or from an episode that repeats one of them (teach_overlap.py).
- What a line is to the net, and what the net has to say of it, is in teach_net_lines.py. The net itself
  is in teach_net_model.py, and how its scores become ads in teach_net_spans.py.
- Afterwards the shelf is checked. The numbers are printed and stand in the file under trained.heldOut,
  in seconds of what the phone would cut; teach_publish.py publishes the net only when they are good.
- With fewer than --min-episodes episodes nothing is taught or written.

It needs numpy and torch, which the Mac's python-mood environment has
(libraries/LofiScoreKit/Tools/mac/finetune.sh makes it), so teach-finish.sh starts it with that Python.

Exit code: 0 it worked (also with too few episodes), 2 a set-up problem.

Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import argparse
import os
import sys
import time

import teach_store
from teach_exam import read_exam
from teach_overlap import same_episode_ids
from teach_shelf import read_shelf

NET_FILE = "ad-net.bin"
MIN_EPISODES = 100


def gather(folder, say, load):
    """The episodes to learn from and those of the shelf, each as `load` makes it of its entry in
    episodes.json (None for one that cannot be used)."""
    if not os.path.exists(os.path.join(folder, teach_store.MANIFEST)):
        raise teach_store.Problem("There is no episodes.json in %s. Run the gather step first." % folder)
    try:
        entries = {one["id"]: one for one in teach_store.load_manifest(folder)}
    except teach_store.ManifestError as error:
        raise teach_store.Problem(str(error))
    shelf = [i for i in read_shelf(folder) if i in entries]
    apart = shelf + [i for i in sorted(read_exam(folder)) if i in entries]
    free = [i for i in entries if i not in set(apart)]
    repeats = set(same_episode_ids(folder, entries, apart, free))
    learning = [load(entries[i]) for i in free if i not in repeats]
    shelved = [load(entries[i]) for i in shelf]
    say("Left %d episodes out because they repeat one of the shelf or of the exam." % len(repeats))
    return [one for one in learning if one], [one for one in shelved if one]


def teach(learning, shelved, seed, now, say):
    """The bytes of the net's file, and its check on the shelf."""
    import teach_net_file as file
    import teach_net_model as model
    from teach_net_spans import SETTINGS, held_out
    words = model.chosen_words(learning)
    feeds = sorted({one.feed for one in learning})
    shows = {feed: at + 1 for at, feed in enumerate(feeds)}
    say("Teaching the net on %d episodes of %d shows, with %d words and word pairs worth knowing."
        % (len(learning), len(feeds), len(words)))
    net = model.train([model.Known(one, words, shows) for one in learning], len(words), len(feeds), seed, say=say)
    rows = [model.scores_of(net, model.Known(one, words, shows)) for one in shelved]
    check = held_out(shelved, rows)
    head = {"version": 1, "sort": "words", "word": model.WORD, "show": model.SHOW, "line": model.LINE,
            "steps": list(model.STEPS), "shows": feeds, "spans": SETTINGS,
            "trained": {"writtenAt": now, "episodes": len(learning), "heldOut": check}}
    return file.contents(head, model.tables(net, words)), check


def percent(value):
    return "n/a" if value is None else "%.0f%%" % (value * 100)


def main(argv, say=print, now=None):
    parser = argparse.ArgumentParser(prog="teach_net.py")
    parser.add_argument("--folder", default=teach_store.FOLDER)
    parser.add_argument("--labels", default="labels")
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--min-episodes", type=int, default=MIN_EPISODES)
    try:
        options = parser.parse_args(argv)
    except SystemExit as stop:
        return stop.code if isinstance(stop.code, int) else 2
    try:
        import torch  # noqa: F401
        import teach_net_file as file
        from teach_net_lines import load_episode
    except ImportError as error:
        say("The ad net needs %s, which this Python does not have. The Mac's python-mood environment has "
            "it (libraries/LofiScoreKit/Tools/mac/finetune.sh makes it)." % (error.name or "torch"))
        return 2
    folder = os.path.expanduser(options.folder)
    started = time.monotonic()
    try:
        known = {}
        learning, shelved = gather(folder, say, lambda entry: load_episode(folder, options.labels, entry, known, say))
        if len(learning) < max(options.min_episodes, 1):
            say("Only %d episodes are marked and free to learn from; at least %d are needed, so no net was "
                "written." % (len(learning), options.min_episodes))
            return 0
        data, check = teach(learning, shelved, options.seed, int(time.time() * 1000) if now is None else now(),
                            say)
        path = os.path.join(folder, NET_FILE)
        file.write(path, data)
    except teach_store.Problem as error:
        say(str(error))
        return 2
    except OSError as error:
        say("The teaching folder cannot be used: %s" % error)
        return 2
    say("Check on %d held-out episodes from %d shows: the phone would cut %d seconds of them, precision %s, "
        "recall %s." % (check["episodes"], check["shows"], round(check["predictedAdSeconds"]),
                        percent(check["anyAd"]["precision"]), percent(check["anyAd"]["recall"])))
    say("Wrote %s, %.1f MB, in %.0f minutes." % (path, len(data) / 1e6, (time.monotonic() - started) / 60))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
