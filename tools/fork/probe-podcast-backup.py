"""LOFI-FORK: measures whether a GitHub runner could stand in for the Mac's podcast marking.

Run by .github/workflows/podcast-backup-probe.yml on a macos-26 runner. It never reads the
listener's own shows (the repo is public): it takes the shows of Apple's public US top chart,
keeps a few on each podcast host the Mac's followed shows use, and for each one:

  1. fetches the feed (time, HTTP status),
  2. asks for the first megabyte of the newest episode's audio (does audio come back at all),
  3. downloads the whole episode for the first few (time and size), into --out.

It prints one line per show, a YES or NO line per host and the time of each part, and writes
<out>/episodes.txt (one downloaded file per line) for the transcribing step. Standard library
only; it never fails the job, because a NO is an answer.

  python3 tools/fork/probe-podcast-backup.py --out /tmp/probe --full 3"""
import argparse
import json
import os
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

CHART = "https://rss.marketingtools.apple.com/api/v2/us/podcasts/top/100/podcasts.json"
LOOKUP = "https://itunes.apple.com/lookup?id=%s"
# The hosts the Mac's followed shows use, most used first (counted from the listener's list,
# which is not in the repo). A show of the chart is kept when its feed is on one of them.
HOSTS = ["feeds.megaphone.fm", "www.omnycontent.com", "rss.art19.com", "feeds.bloomberg.fm",
         "video-api.wsj.com", "feeds.wnyc.org", "feeds.simplecast.com", "feeds.npr.org",
         "www.npr.org", "rss.libsyn.com", "feeds.acast.com", "anchor.fm"]
PER_HOST = 2
AGENT = "StorytellerLofi-probe/1 (+https://github.com/melba7/storyteller)"
TIMEOUT = 60


def get(url, headers=None, limit=None):
    """(status, final url, content type, bytes, seconds). status is 0 when it failed outright."""
    started = time.monotonic()
    request = urllib.request.Request(url, headers={"User-Agent": AGENT, **(headers or {})})
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT) as answer:
            body = answer.read(limit) if limit else answer.read()
            return (answer.status, answer.geturl(), answer.headers.get("Content-Type", ""), body,
                    time.monotonic() - started)
    except urllib.error.HTTPError as error:
        return error.code, url, "", b"", time.monotonic() - started
    except Exception as error:  # a network failure is an answer here, said in the line
        return 0, url, type(error).__name__, b"", time.monotonic() - started


def chart_feeds():
    status, _, _, body, _ = get(CHART)
    if status != 200:
        print("The chart did not answer (status %s), so there is nothing to probe." % status)
        return []
    ids = [entry["id"] for entry in json.loads(body)["feed"]["results"]]
    feeds = []
    for start in range(0, len(ids), 50):
        status, _, _, body, _ = get(LOOKUP % ",".join(ids[start:start + 50]))
        if status == 200:
            feeds += [(show.get("collectionName", "?"), show["feedUrl"])
                      for show in json.loads(body).get("results", []) if show.get("feedUrl")]
    return feeds


def newest_audio(feed_bytes):
    root = ET.fromstring(feed_bytes)
    for item in root.iter("item"):
        enclosure = item.find("enclosure")
        if enclosure is not None and enclosure.get("url"):
            return enclosure.get("url")
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--full", type=int, default=3, help="episodes downloaded whole")
    args = parser.parse_args()
    os.makedirs(args.out, exist_ok=True)

    started = time.monotonic()
    feeds = chart_feeds()
    picked, count = [], {}
    for name, url in feeds:
        host = urllib.parse.urlparse(url).hostname
        if host in HOSTS and count.get(host, 0) < PER_HOST:
            count[host] = count.get(host, 0) + 1
            picked.append((host, name, url))
    print("Chart: %d shows with feeds, %d kept on %d of the %d hosts (%.0f s)."
          % (len(feeds), len(picked), len(count), len(HOSTS), time.monotonic() - started))
    print("Hosts with no chart show to try: %s" % (", ".join(h for h in HOSTS if h not in count) or "none"))

    works, downloaded, download_seconds, download_bytes = {}, [], 0.0, 0
    for host, name, url in picked:
        status, _, _, body, seconds = get(url)
        line = "%-22s %-40.40s feed %s %.1f s" % (host, name, status, seconds)
        audio = None
        if status == 200:
            try:
                audio = newest_audio(body)
            except ET.ParseError:
                line += ", feed unreadable"
        ok = False
        if audio:
            a_status, final, kind, part, a_seconds = get(audio, {"Range": "bytes=0-1048575"}, 1048576)
            ok = a_status in (200, 206) and len(part) > 100000
            line += ", audio %s %s %d KB %.1f s via %s" % (a_status, kind or "-", len(part) // 1024,
                                                         a_seconds, urllib.parse.urlparse(final).hostname)
            if ok and len(downloaded) < args.full:
                f_status, _, _, whole, f_seconds = get(audio)
                if f_status == 200 and whole:
                    path = os.path.join(args.out, "episode-%d.mp3" % (len(downloaded) + 1))
                    with open(path, "wb") as f:
                        f.write(whole)
                    downloaded.append(path)
                    download_seconds += f_seconds
                    download_bytes += len(whole)
                    line += ", whole %.0f MB in %.0f s" % (len(whole) / 1e6, f_seconds)
        works.setdefault(host, []).append(ok)
        print(line)

    print()
    for host in HOSTS:
        if host in works:
            print("%s %s (%d of %d shows)" % ("YES" if all(works[host]) else "NO ", host,
                                               sum(works[host]), len(works[host])))
    print("Downloaded whole: %d episodes, %.0f MB in %.0f s." % (len(downloaded), download_bytes / 1e6,
                                                                download_seconds))
    print("Probe of feeds and audio took %.1f minutes." % ((time.monotonic() - started) / 60))
    with open(os.path.join(args.out, "episodes.txt"), "w") as f:
        f.write("".join(path + "\n" for path in downloaded))
    return 0


if __name__ == "__main__":
    sys.exit(main())
