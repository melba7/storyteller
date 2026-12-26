#!/usr/bin/env python3
"""What the Mac tells the phone about each book's scene sounds, and what the phone asks for.

The phone and the Mac share the sounds folder (LofiMusic in iCloud Drive). Each writes one file
there and only reads the other's:

  Books/phone-requests.json  written by the phone: the books the listener asked sounds for.
  Books/status.json          written here, by lofi-sync.sh: every book the Mac knows, with its
                             state (ready, making, waiting, stuck), how far it got, and any
                             problem in plain words, plus when the Mac last checked.

  book_status.py requests MUSIC_DIR [MUSIC_DIR ...]
      Prints the server ids of the books the phone asked for, one per line (fetch-books.sh
      downloads them even when they are older than "since").
  book_status.py write --root ROOT --out DIR [--out DIR ...] [--making NAME] [--problem TEXT]
                       [--checked] [--requests MUSIC_DIR]
      Writes Books/status.json into each DIR (atomically). --checked marks this moment as the
      Mac's last check; --problem is the Mac's own problem for this run (empty clears it).

Only names, ids, counts and times go into the status: never a word of a book.
"""
import argparse
import datetime as dt
import glob
import json
import os
import re
import sys

STATUS_FILE = os.path.join("Books", "status.json")
REQUESTS_FILE = os.path.join("Books", "phone-requests.json")
UUID = re.compile(r"^[0-9a-fA-F-]{8,64}$")
VERSION = 1


def iso(seconds):
    return dt.datetime.fromtimestamp(seconds, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def read_requests(music_dirs):
    """The books the phone asked for, as {uuid: {"title", "askedAt"}}. A broken file is no file."""
    found = {}
    for music in music_dirs:
        data = load_json(os.path.join(music, REQUESTS_FILE), {})
        books = data.get("books") if isinstance(data, dict) else None
        for book in books if isinstance(books, list) else []:
            if not isinstance(book, dict):
                continue
            uuid = str(book.get("uuid") or "")
            if not UUID.match(uuid):
                continue
            title = book.get("title")
            asked = book.get("askedAt")
            found[uuid] = {
                "title": title[:300] if isinstance(title, str) else "",
                "askedAt": asked if isinstance(asked, (int, float)) else None,
            }
    return found


def newest_log(tracks, name):
    logs = glob.glob(os.path.join(glob.escape(tracks), "logs", glob.escape(name) + ".atmosphere.*.log"))
    return max(logs, key=os.path.getmtime) if logs else None


def read_text(path):
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            return f.read()
    except (OSError, TypeError):
        return ""


def progress(log_text):
    """How far a scoring run is, 0 to 1, from its progress lines (scenes first, then checks)."""
    scenes = re.findall(r"^\s+(\d+) of (\d+) scenes \(", log_text, re.M)
    checks = re.findall(r"in-between check (\d+) of at most (\d+)", log_text)
    if checks:
        done, most = (int(x) for x in checks[-1])
        return round(0.85 + 0.15 * min(1.0, done / most if most else 1.0), 3)
    if scenes:
        done, planned = (int(x) for x in scenes[-1])
        return round(0.85 * min(1.0, done / planned if planned else 0.0), 3)
    if re.search(r"all \d+ scenes done|main pass over", log_text):
        return 0.85
    return 0.0


def log_problem(log_text):
    """A plain sentence for what stopped or slowed the last scoring run, or None."""
    if "authentication_error" in log_text or "login reached its time limit" in log_text:
        return "Claude on your Mac is signed out. In Terminal on the Mac, type: claude auth login"
    if "rate_limit_error" in log_text or "hour limit" in log_text:
        resets = re.findall(r"resets ([0-9:]+\s*[ap]m)", log_text)
        when = f" ({resets[-1]} on the Mac's clock)" if resets else ""
        return f"Paused at your Claude plan's usage limit{when}. It carries on by itself after the limit resets."
    if "stopped at --max-dollars" in log_text:
        return "Stopped at the limit for one run. The next check carries on where it stopped."
    return None


def engine(log_text):
    """The prompt version that made the track, like "a6", from the run's summary line."""
    found = re.findall(r" with [\w.-]+/(a\d+):", log_text)
    return found[-1] if found else None


def book_entry(uuid, name, tracks, making, requested):
    score = os.path.join(tracks, name + ".score.json")
    log_text = read_text(newest_log(tracks, name))
    entry = {"uuid": uuid, "title": name, "requested": requested}
    if name == making:
        entry["state"] = "making"
        entry["progress"] = progress(log_text)
        problem = log_problem(log_text)
        if problem:
            entry["problem"] = problem
        return entry
    if os.path.isfile(score) and os.path.getsize(score) > 0:
        entry["state"] = "ready"
        entry["scoredAt"] = iso(os.path.getmtime(score))
        entry["file"] = name + ".score.json"
        entry["size"] = os.path.getsize(score)
        version = engine(log_text)
        if version:
            entry["version"] = version
        missing = re.findall(r"(\d+) failed, \d+ places", log_text)
        if os.path.exists(os.path.join(tracks, name + ".retry")) and missing and int(missing[-1]) > 0:
            entry["missingScenes"] = int(missing[-1])
            entry["problem"] = log_problem(log_text) or "A few scenes are still silent. Your Mac tries them again on its next check."
        return entry
    problem = log_problem(log_text)
    # The plan's usage limit passes by itself: the book waits. A signed-out Claude needs a hand.
    entry["state"] = "stuck" if problem and "signed out" in problem else "waiting"
    if problem:
        entry["problem"] = problem
    if log_text:
        entry["progress"] = progress(log_text)
    return entry


def build_status(root, making=None, problem=None, checked=False, requests=None, previous=None, now=None):
    now = now if now is not None else dt.datetime.now(dt.timezone.utc).timestamp()
    requests = requests or {}
    previous = previous if isinstance(previous, dict) else {}
    synced = load_json(os.path.join(root, "Books", ".synced.json"), {})
    synced = synced if isinstance(synced, dict) else {}
    tracks = os.path.join(root, "tracks")
    books = []
    seen = set()
    for uuid, known in sorted(synced.items()):
        if not isinstance(known, dict) or not str(known.get("file", "")).endswith(".epub"):
            continue
        name = known["file"][: -len(".epub")]
        entry = book_entry(uuid, name, tracks, making, uuid in requests)
        if requests.get(uuid, {}).get("title"):
            entry["title"] = requests[uuid]["title"]
        books.append(entry)
        seen.add(uuid)
    # Books put into Books/ by hand have no server id; the phone finds their sounds by their text.
    named = {b["title"] for b in books} | {str(k.get("file", ""))[: -len(".epub")] for k in synced.values() if isinstance(k, dict)}
    for score in sorted(glob.glob(os.path.join(glob.escape(tracks), "*.score.json"))):
        name = os.path.basename(score)[: -len(".score.json")]
        if name not in named:
            books.append(book_entry("", name, tracks, making, False))
    for uuid, asked in sorted(requests.items()):
        if uuid in seen:
            continue
        books.append({"uuid": uuid, "title": asked.get("title") or "", "requested": True, "state": "waiting"})
    mac = dict(previous.get("mac") or {})
    if checked:
        mac["checkedAt"] = iso(now)
    if problem is not None:
        if problem.strip():
            mac["problem"] = problem.strip()[:400]
        else:
            mac.pop("problem", None)
    mac["working"] = making is not None
    mac["checksEveryMinutes"] = 30
    return {"version": VERSION, "writtenAt": iso(now), "mac": mac, "books": books}


def write_atomically(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    # A leading dot and .tmp: the iCloud copy step leaves such files out.
    tmp = os.path.join(os.path.dirname(path), "." + os.path.basename(path) + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, path)


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = parser.add_subparsers(dest="command", required=True)
    req = sub.add_parser("requests")
    req.add_argument("music", nargs="+")
    wr = sub.add_parser("write")
    wr.add_argument("--root", required=True)
    wr.add_argument("--out", action="append", required=True)
    wr.add_argument("--making")
    wr.add_argument("--problem")
    wr.add_argument("--checked", action="store_true")
    wr.add_argument("--requests", action="append", default=[])
    args = parser.parse_args(argv)
    if args.command == "requests":
        for uuid in read_requests(args.music):
            print(uuid)
        return 0
    previous = load_json(os.path.join(args.out[0], STATUS_FILE), {})
    status = build_status(
        args.root, making=args.making, problem=args.problem, checked=args.checked,
        requests=read_requests(args.requests), previous=previous,
    )
    text = json.dumps(status, indent=1, ensure_ascii=False)
    failed = 0
    for out in args.out:
        if not os.path.isdir(out):
            continue
        try:
            write_atomically(os.path.join(out, STATUS_FILE), text)
        except OSError as error:
            print(f"could not write the book status into {out}: {error}", file=sys.stderr)
            failed += 1
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
