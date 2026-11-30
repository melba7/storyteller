#!/usr/bin/env python3
"""The GitHub backup of episode preparing: what the Mac and the backup job tell each other.

Standard library only. The Mac stays the one that prepares episodes (teach-prepare.sh). A GitHub
job (.github/workflows/podcast-backup.yml) marks the episodes the Mac would have marked only while
the Mac has not been heard from for a while (closed, asleep or failing). They talk through a clone
of a PRIVATE repository (the fork is public, so nothing of the listener's goes there):

  mac/heartbeat.json      {"at": seconds}, written by every Mac run that can work
  mac/episodes.json ...   copies of the Mac's episodes.json, ahead.json, exam.json, shelf.json,
                          the followed shows and the phone's list, so the job picks as the Mac would
  mac/spend.json          {"<budget>": dollars} of the Mac's prepare-* budgets
  mac/taken.json          {"runs": [names]}: the job's runs the Mac has taken in
  cloud/runs/<run>.json   {"state": "working"|"done", "at", "budget", "ids", "dollars"}
  cloud/episodes/<id>.json, cloud/labels/<id>.json, cloud/transcripts/<id>.txt
  cloud/ahead/<run>.json  {"episodes": [...]}: the run's entries in ahead-ads.json's shape
  phone/ahead-ads.json    what the phone reads from the backup: the Mac's last ahead-ads.json with
                          the entries of the job's runs it lacks (the newer writtenAt wins there)

An episode is never marked twice: the job's pick knows every episode of the Mac's set and of its
own runs, and a Mac run that finds a job run still working (claimed in the last 3 hours, no record)
does nothing that time. Each side writes before it reads: the Mac sends its heartbeat before it
looks for work of the job, and the job looks at the heartbeat again after its claim is pushed. The
weekly cap is shared: the job counts the Mac's spend plus its runs the
Mac has not taken in; the Mac adds a run's dollars to its own budget once, when it takes the run.

  teach_github_backup.py share  --folder F --clone C [--queue Q] [--shows S]   (Mac)
  teach_github_backup.py take   --folder F --clone C [--fresh]                 (Mac)
  teach_github_backup.py seed   --folder F --clone C --budget NAME [--stale-minutes 90] (job)
  teach_github_backup.py claim  --folder F --clone C --run NAME                (job)
  teach_github_backup.py recheck --folder F --clone C --run NAME               (job)
  teach_github_backup.py record --folder F --clone C --run NAME --budget NAME  (job)
  teach_github_backup.py pull|push --clone C [--message M]   (git; token in BACKUP_TOKEN)

Exit codes: 0 done, 2 a set-up problem (said), 3 nothing to do (seed: the Mac was heard from
recently; take: a backup run is still working, so this Mac run waits).

Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import argparse
import base64
import json
import os
import shutil
import subprocess
import sys
import time

import teach_ahead_ads
import teach_budget
import teach_store
from teach_ahead_set import add_ahead, read_ahead
from teach_exam import EXAM_FILE
from teach_prepared_file import add_picked
from probe_shows import SHOWS_FILE
from teach_shelf import SHELF_FILE

COPIED = (teach_store.MANIFEST, "ahead.json", EXAM_FILE, SHELF_FILE, teach_ahead_ads.FILE)
SHOWS = "shows.json"
QUEUE = "phone-queue.json"
WORKING_SECONDS = 3 * 3600
STALE_MINUTES = 90
TRIES = 4
# The most bytes of the phone's file, as teach_publish.LIMIT.
LIMIT = 4500000


def read(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default
    except (OSError, ValueError) as error:
        raise teach_store.Problem("%s cannot be read (%s)." % (path, error))


def write(path, value):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    teach_store.write_json(path, value)


def copy_if(source, target):
    if source and os.path.isfile(source):
        os.makedirs(os.path.dirname(target), exist_ok=True)
        shutil.copyfile(source, target)
        return True
    return False


def runs(clone):
    """{name: run} of the job's runs in the clone."""
    folder = os.path.join(clone, "cloud", "runs")
    found = {}
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        if name.endswith(".json"):
            found[name[:-5]] = read(os.path.join(folder, name), {})
    return found


def taken(clone):
    return set(read(os.path.join(clone, "mac", "taken.json"), {}).get("runs", []))


# MARK: The Mac

def share(folder, clone, now, queue=None, shows=None):
    """Copies what the job needs to pick as the Mac would, and the heartbeat."""
    mac = os.path.join(clone, "mac")
    for name in COPIED:
        copy_if(os.path.join(folder, name), os.path.join(mac, name))
    copy_if(shows, os.path.join(mac, SHOWS))
    copy_if(queue, os.path.join(mac, QUEUE))
    budgets = teach_budget.read_all(folder)
    write(os.path.join(mac, "spend.json"),
          {name: spent["dollars"] for name, spent in budgets.items() if name.startswith("prepare-")})
    write(os.path.join(mac, "heartbeat.json"), {"at": int(now)})


def take(folder, clone, now, say=print, fresh=True):
    """Takes in the job's finished runs: their episodes join the Mac's set with their labels and
    transcripts (so the Mac publishes them and never marks them again), and their dollars join the
    Mac's budget once. Their audio is not the Mac's, so each joins with no file and is downloaded
    by the run's next step. Returns 3, said, when a run is still working and the clone was just
    pulled (`fresh`); a clone that could not be pulled never holds the Mac back."""
    done_before = taken(clone)
    new = []
    for name, run in runs(clone).items():
        if name in done_before:
            continue
        if fresh and run.get("state") == "working" and now - run.get("at", 0) < WORKING_SECONDS:
            say("The GitHub backup is marking episodes right now, so this run waits for it.")
            return 3
        if run.get("state") == "done":
            new.append((name, run))
    if not new:
        return 0
    entries = teach_store.load_manifest(folder)
    known = {e["id"] for e in entries}
    cloud = os.path.join(clone, "cloud")
    count, dollars = 0, 0.0
    for name, run in new:
        joined = []
        for identifier in run.get("ids", []):
            label = os.path.join(cloud, "labels", identifier + ".json")
            if identifier in known or not os.path.isfile(label):
                continue
            entry = read(os.path.join(cloud, "episodes", identifier + ".json"), None)
            if not entry:
                continue
            item = entry.pop("ahead")
            entry.update(file=None, bytes=0, sha256=None, error=None)
            entries.append(entry)
            known.add(identifier)
            copy_if(label, os.path.join(folder, "labels", identifier + ".json"))
            copy_if(os.path.join(cloud, "transcripts", identifier + ".txt"),
                    os.path.join(folder, "transcripts", identifier + ".txt"))
            joined.append(item)
        if joined:
            add_picked(folder, [item["id"] for item in joined], int(now))
            add_ahead(folder, joined)
            teach_store.save_manifest(folder, entries)
        spent = float(run.get("dollars", 0))
        if spent > 0 and run.get("budget"):
            teach_budget.Budget(folder, run["budget"], float("inf")).add(spent, len(joined))
        count, dollars = count + len(joined), dollars + spent
        done_before.add(name)
        write(os.path.join(clone, "mac", "taken.json"), {"runs": sorted(done_before)})
    say("Took in %d episode%s the GitHub backup marked ($%.2f)."
        % (count, "" if count == 1 else "s", dollars))
    return 0


# MARK: The job

def seed(folder, clone, budget, now, stale_minutes=STALE_MINUTES, say=print):
    """Makes a teaching folder from the Mac's copies and the job's own runs, with the week's spend
    of both. Returns 3, said, when the Mac was heard from in the last stale_minutes."""
    beat = read(os.path.join(clone, "mac", "heartbeat.json"), {}).get("at")
    if beat is None:
        say("The Mac has never written to the backup, so there is nothing to pick from.")
        return 3
    if now - beat < stale_minutes * 60:
        say("The Mac was heard from %d minutes ago, so the backup does nothing." % ((now - beat) // 60))
        return 3
    os.makedirs(folder, exist_ok=True)
    for name in COPIED:
        copy_if(os.path.join(clone, "mac", name), os.path.join(folder, name))
    entries = teach_store.load_manifest(folder)
    ahead = read_ahead(folder)
    known = {e["id"] for e in entries}
    dollars = float(read(os.path.join(clone, "mac", "spend.json"), {}).get(budget, 0))
    done = taken(clone)
    for name, run in runs(clone).items():
        for identifier in run.get("ids", []):
            entry = read(os.path.join(clone, "cloud", "episodes", identifier + ".json"), None)
            if entry and identifier not in known:
                entry.pop("ahead", None)
                entries.append(entry)
                known.add(identifier)
        if name not in done and run.get("budget") == budget:
            dollars += float(run.get("dollars", 0))
    teach_store.save_manifest(folder, entries)
    # Only the episodes this job picks count as "ahead" here, so the steps after the pick work on
    # them alone; the Mac's earlier ones are in episodes.json and so are never picked again.
    write(os.path.join(folder, "ahead.json"), {"version": 1, "episodes": []})
    write(os.path.join(folder, teach_budget.FILE),
          {"version": 1, "budgets": {budget: {"dollars": round(dollars, 6), "episodes": 0}}})
    write(os.path.join(folder, "backup-start.json"), {"dollars": dollars, "beat": beat, "ids": sorted(known),
                                                       "ahead": [e["id"] for e in ahead]})
    say("The Mac was last heard from %d minutes ago: the backup picks. This week's spend so far: "
        "$%.2f." % ((now - beat) // 60, dollars))
    return 0


def claim(folder, clone, run, now):
    """Notes the picked episodes as being worked on, before anything is downloaded or marked."""
    ids = [e["id"] for e in read_ahead(folder)]
    write(os.path.join(clone, "cloud", "runs", run + ".json"),
          {"state": "working", "at": int(now), "budget": None, "ids": ids, "dollars": 0})
    return 0 if ids else 3


def recheck(folder, clone, run, now, say=print):
    """After the claim was pushed and the clone pulled again: when the Mac was heard from since the
    seed, it has taken over, so the run is closed with nothing done (3). Pushes are ordered by
    GitHub, so the Mac (which tells first and reads after) or the job sees the other."""
    seen = read(os.path.join(folder, "backup-start.json"), {}).get("beat")
    beat = read(os.path.join(clone, "mac", "heartbeat.json"), {}).get("at")
    if beat is not None and seen is not None and beat > seen:
        write(os.path.join(clone, "cloud", "runs", run + ".json"),
              {"state": "done", "at": int(now), "budget": None, "ids": [], "dollars": 0})
        say("The Mac is back, so the backup stops before downloading or marking anything.")
        return 3
    return 0


def record(folder, clone, run, budget, now, say=print):
    """Puts what the job marked into the clone and closes its run with the dollars it spent."""
    start = read(os.path.join(folder, "backup-start.json"), {})
    spent = teach_budget.Budget(folder, budget, float("inf")).dollars - float(start.get("dollars", 0))
    by_id = {e["id"]: e for e in teach_store.load_manifest(folder)}
    cloud = os.path.join(clone, "cloud")
    marked = []
    for item in read_ahead(folder):
        identifier = item["id"]
        if not copy_if(os.path.join(folder, "labels", identifier + ".json"),
                       os.path.join(cloud, "labels", identifier + ".json")):
            continue
        copy_if(os.path.join(folder, "transcripts", identifier + ".txt"),
                os.path.join(cloud, "transcripts", identifier + ".txt"))
        entry = dict(by_id[identifier], ahead=item)
        write(os.path.join(cloud, "episodes", identifier + ".json"), entry)
        marked.append(identifier)
    episodes = teach_ahead_ads.build(folder, int(now), say)
    write(os.path.join(cloud, "ahead", run + ".json"), {"episodes": episodes})
    write(os.path.join(cloud, "runs", run + ".json"),
          {"state": "done", "at": int(now), "budget": budget, "ids": marked,
           "dollars": round(max(spent, 0), 6)})
    say("The backup marked %d episode%s for $%.2f." % (len(marked), "" if len(marked) == 1 else "s",
                                                       max(spent, 0)))
    phone_file(clone, now, say)
    return 0


def phone_file(clone, now, say=print):
    """Writes phone/ahead-ads.json: the Mac's last file with the job's entries of the last 14 days
    that it does not hold, so the phone that takes this file loses nothing the Mac told it. Its
    writtenAt is now, so the phone prefers it until the Mac writes again. Over the size limit the
    job's oldest entries go first. A file that cannot be read is said and leaves the phone's file
    as it was."""
    try:
        mac = read(os.path.join(clone, "mac", teach_ahead_ads.FILE), {})
        mine = [e for e in (mac.get("episodes", []) if isinstance(mac, dict) else [])
                if isinstance(e, dict)]
        held = {(e.get("feed"), e.get("guid")) for e in mine}
        added = []
        folder = os.path.join(clone, "cloud", "ahead")
        for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
            found = read(os.path.join(folder, name), {})
            for one in found.get("episodes", []) if isinstance(found, dict) else []:
                if not isinstance(one, dict):
                    continue
                key = (one.get("feed"), one.get("guid"))
                marked = one.get("marked")
                if key not in held and isinstance(marked, (int, float)) \
                        and now - marked <= teach_ahead_ads.KEEP_SECONDS:
                    added.append(one)
                    held.add(key)
    except teach_store.Problem as error:
        say("The phone's file of the backup was not written: %s" % error)
        return
    data = teach_ahead_ads.encode(mine + added, int(now))
    while len(data) > LIMIT and (added or mine):
        if added:
            added = added[1:]
        else:
            mine = mine[1:]
        data = teach_ahead_ads.encode(mine + added, int(now))
    os.makedirs(os.path.join(clone, "phone"), exist_ok=True)
    with open(os.path.join(clone, "phone", teach_ahead_ads.FILE), "wb") as f:
        f.write(data)


# MARK: git

def git(clone, *arguments, runner=subprocess.run, token=None):
    header = []
    if token:
        basic = base64.b64encode(("x-access-token:" + token).encode()).decode()
        header = ["-c", "http.extraHeader=Authorization: Basic " + basic]
    return runner(["git", "-C", clone, *header, *arguments], capture_output=True, text=True)


def push(clone, message, runner=subprocess.run, token=None, say=print):
    """Commits everything in the clone and pushes; a refused push is pulled over and tried again,
    TRIES times in all."""
    git(clone, "add", "-A", runner=runner)
    if git(clone, "diff", "--cached", "--quiet", runner=runner).returncode == 0:
        return 0
    git(clone, "-c", "user.name=Storyteller Lofi", "-c", "user.email=backup@localhost",
        "commit", "-q", "-m", message, runner=runner)
    for attempt in range(TRIES):
        if git(clone, "push", "-q", "origin", "HEAD", runner=runner, token=token).returncode == 0:
            return 0
        if attempt < TRIES - 1:
            git(clone, "pull", "-q", "--rebase", "origin", "HEAD", runner=runner, token=token)
    say("The backup could not be sent to GitHub this time (the push was refused).")
    return 2


def main(argv, say=print, now=time.time):
    parser = argparse.ArgumentParser(prog="teach_github_backup.py")
    parser.add_argument("command", choices=("share", "take", "seed", "claim", "recheck", "record", "pull",
                                                 "push"))
    parser.add_argument("--folder", default=teach_store.FOLDER)
    parser.add_argument("--clone", required=True)
    parser.add_argument("--queue")
    parser.add_argument("--shows")
    parser.add_argument("--budget")
    parser.add_argument("--run")
    parser.add_argument("--message", default="Backup")
    parser.add_argument("--fresh", action="store_true")
    parser.add_argument("--stale-minutes", type=int, default=STALE_MINUTES)
    options = parser.parse_args(argv)
    folder, clone = os.path.expanduser(options.folder), os.path.expanduser(options.clone)
    token = os.environ.get("BACKUP_TOKEN") or None
    try:
        if options.command == "pull":
            done = git(clone, "pull", "-q", "--rebase", "origin", "HEAD", token=token)
            if done.returncode:
                say("The backup could not be read from GitHub (git pull failed).")
            return 0 if done.returncode == 0 else 2
        if options.command == "push":
            return push(clone, options.message, token=token, say=say)
        if options.command == "share":
            queue = options.queue
            if not queue:
                import teach_ahead
                from apple_podcasts_export import default_folders
                queue, _ = teach_ahead.locate(None, default_folders, lambda line: None)
            share(folder, clone, now(), queue, os.path.expanduser(options.shows or SHOWS_FILE))
            return 0
        if options.command == "take":
            return take(folder, clone, now(), say, options.fresh)
        if not options.budget and options.command in ("seed", "record"):
            say("seed and record need --budget.")
            return 2
        if options.command == "seed":
            return seed(folder, clone, options.budget, now(), options.stale_minutes, say)
        if not options.run:
            say("claim and record need --run.")
            return 2
        if options.command == "claim":
            return claim(folder, clone, options.run, now())
        if options.command == "recheck":
            return recheck(folder, clone, options.run, now(), say)
        return record(folder, clone, options.run, options.budget, now(), say)
    except (teach_store.Problem, teach_store.ManifestError, OSError) as error:
        say(str(error))
        return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
