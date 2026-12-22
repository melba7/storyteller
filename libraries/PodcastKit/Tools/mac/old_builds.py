"""Deletes old builds of the app from the folder that uploads to TestFlight.

Standard library only. Every upload from this Mac leaves its archive (Storyteller-57.1.xcarchive)
and a temporary folder (.tmp/57.1) in ~/Storyteller Lofi/testflight-build, and nothing took them
away: 45 GB had piled up by 2026-12-22, when Mo chose to have the old ones deleted every night.

  python3 old_builds.py [--folder F]            says what it would delete; nothing is deleted
  python3 old_builds.py [--folder F] --delete   deletes them

The newest two of each stay, by build number, so the build that uploads now and the one before it
are never touched. Only folders with exactly these names count: the logs, the code and everything
else in the folder stay, and a link is never followed. A build can be made again from its commit.

Exit codes: 0 well (also when there is nothing to delete), 4 some could not be read or deleted (the
rest was).

Run the tests: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import argparse
import os
import re
import shutil
import sys

FOLDER = "~/Storyteller Lofi/testflight-build"
KEEP = 2
GB = 1_000_000_000
# Where each kind is below the folder, and what one of its names looks like.
KINDS = (("", re.compile(r"^Storyteller-(\d+)\.(\d+)\.xcarchive$")), (".tmp", re.compile(r"^(\d+)\.(\d+)$")))


def old_builds(folder):
    """(paths, errors): the builds past the newest KEEP of their kind, the oldest first, and what
    went wrong with a folder that could not be read."""
    found, errors = [], []
    for where, name_of in KINDS:
        top = os.path.join(folder, where) if where else folder
        if where and os.path.islink(top):
            continue
        try:
            names = os.listdir(top)
        except FileNotFoundError:
            continue
        except OSError as error:
            errors.append(str(error))
            continue
        builds = []
        for name in names:
            match = name_of.match(name)
            path = os.path.join(top, name)
            if match and os.path.isdir(path) and not os.path.islink(path):
                builds.append((int(match.group(1)), int(match.group(2)), path))
        found += [path for _, _, path in sorted(builds)[:-KEEP]]
    return found, errors


def size_of(path):
    total = 0
    for where, _, files in os.walk(path):
        for name in files:
            try:
                total += os.lstat(os.path.join(where, name)).st_size
            except OSError:
                pass
    return total


def main(argv=None, say=print):
    parser = argparse.ArgumentParser(description="Deletes old builds of the app, except the newest two.")
    parser.add_argument("--folder", default=FOLDER)
    parser.add_argument("--delete", action="store_true", help="delete (without it, only say what could go)")
    args = parser.parse_args(argv)
    folder = os.path.expanduser(args.folder)
    if not os.path.isdir(folder):
        say("There is no upload folder at %s, so there are no old builds." % folder)
        return 0
    found, errors = old_builds(folder)
    for error in errors:
        say("Could not read a folder of old builds: %s" % error)
    if not found:
        say("Old builds of the app: nothing to delete (the newest two stay).")
        return 4 if errors else 0
    deleted = freed = 0
    for path in found:
        size = size_of(path)
        if not args.delete:
            say("%s could go (%.2f GB)." % (os.path.relpath(path, folder), size / GB))
            continue
        try:
            shutil.rmtree(path)
        except OSError as error:
            say("Could not delete %s: %s" % (path, error))
            continue
        deleted += 1
        freed += size
    if args.delete:
        say("Deleted %d old build%s of the app (%.1f GB)." % (deleted, "" if deleted == 1 else "s", freed / GB))
    return 4 if errors or (args.delete and deleted < len(found)) else 0


if __name__ == "__main__":
    sys.exit(main())
