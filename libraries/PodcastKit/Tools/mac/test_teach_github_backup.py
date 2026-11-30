"""Tests for teach_github_backup.py: the Mac shares and takes in, the job seeds, claims and
records, an episode is never marked twice and the weekly spend is counted once. Folders are made
up; git is not run. Run: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import json
import os
import shutil
import tempfile
import unittest

import teach_budget
import teach_github_backup as backup
import teach_store as store
from teach_ahead_set import add_ahead, read_ahead
from teach_testing import entry

NOW = 1_800_000_000
BUDGET = "prepare-2026-W49"


def item(number):
    e = entry(number)
    return {"id": e["id"], "feed": e["feed"], "guid": "g%d" % number, "title": e["title"], "picked": NOW}


class Backup(unittest.TestCase):
    def setUp(self):
        self.base = tempfile.mkdtemp()
        self.addCleanup(lambda: shutil.rmtree(self.base, ignore_errors=True))
        self.mac = os.path.join(self.base, "mac-folder")
        self.job = os.path.join(self.base, "job-folder")
        self.clone = os.path.join(self.base, "clone")
        os.makedirs(self.mac)
        os.makedirs(self.clone)
        store.save_manifest(self.mac, [entry(1), entry(2)])
        teach_budget.Budget(self.mac, BUDGET, 35).add(4.0, 2)
        teach_budget.Budget(self.mac, "big-run-1", 95).add(50.0, 9)
        self.lines = []

    def say(self, line):
        self.lines.append(line)

    def read(self, *names):
        with open(os.path.join(self.clone, *names), encoding="utf-8") as f:
            return json.load(f)

    def job_marks(self, numbers, dollars):
        """The job picks and marks these episodes, as the steps between claim and record would."""
        store.save_manifest(self.job, store.load_manifest(self.job) + [entry(n, audio=True) for n in numbers])
        add_ahead(self.job, [item(n) for n in numbers])
        backup.claim(self.job, self.clone, "run-1", NOW)
        for n in numbers:
            identifier = entry(n)["id"]
            os.makedirs(os.path.join(self.job, "labels"), exist_ok=True)
            with open(os.path.join(self.job, "labels", identifier + ".json"), "w") as f:
                f.write("{}")
        teach_budget.Budget(self.job, BUDGET, 35).add(dollars, len(numbers))
        return backup.record(self.job, self.clone, "run-1", BUDGET, NOW, self.say)

    def test_share_writes_copies_spend_and_heartbeat(self):
        shows = os.path.join(self.base, "shows.json")
        with open(shows, "w") as f:
            f.write('{"shows": []}')
        backup.share(self.mac, self.clone, NOW, None, shows)
        self.assertEqual(self.read("mac", "heartbeat.json"), {"at": NOW})
        self.assertEqual(self.read("mac", "spend.json"), {BUDGET: 4.0})
        self.assertEqual(len(self.read("mac", "episodes.json")["episodes"]), 2)
        self.assertTrue(os.path.exists(os.path.join(self.clone, "mac", "shows.json")))

    def test_seed_does_nothing_while_the_mac_is_heard_from(self):
        backup.share(self.mac, self.clone, NOW - 30 * 60)
        self.assertEqual(backup.seed(self.job, self.clone, BUDGET, NOW, 90, self.say), 3)
        self.assertFalse(os.path.exists(self.job))

    def test_seed_without_any_heartbeat_does_nothing(self):
        self.assertEqual(backup.seed(self.job, self.clone, BUDGET, NOW, 90, self.say), 3)

    def test_stale_mac_seeds_known_episodes_and_the_shared_spend(self):
        backup.share(self.mac, self.clone, NOW - 3 * 3600)
        self.assertEqual(backup.seed(self.job, self.clone, BUDGET, NOW, 90, self.say), 0)
        self.assertEqual({e["id"] for e in store.load_manifest(self.job)},
                         {entry(1)["id"], entry(2)["id"]})
        self.assertEqual(read_ahead(self.job), [])
        self.assertEqual(teach_budget.Budget(self.job, BUDGET, 35).dollars, 4.0)

    def test_record_and_take_count_each_episode_and_dollar_once(self):
        backup.share(self.mac, self.clone, NOW - 3 * 3600)
        backup.seed(self.job, self.clone, BUDGET, NOW, 90, self.say)
        self.job_marks([3], 0.25)
        run = self.read("cloud", "runs", "run-1.json")
        self.assertEqual((run["state"], run["ids"], run["dollars"]), ("done", [entry(3)["id"]], 0.25))
        self.assertTrue(os.path.exists(os.path.join(self.clone, "phone", "ahead-ads.json")))
        # The next job run, before the Mac took the run in, counts it and knows the episode.
        shutil.rmtree(self.job)
        backup.seed(self.job, self.clone, BUDGET, NOW, 90, self.say)
        self.assertAlmostEqual(teach_budget.Budget(self.job, BUDGET, 35).dollars, 4.25)
        self.assertIn(entry(3)["id"], {e["id"] for e in store.load_manifest(self.job)})
        # The Mac takes it in once.
        self.assertEqual(backup.take(self.mac, self.clone, NOW, self.say), 0)
        self.assertEqual(backup.take(self.mac, self.clone, NOW, self.say), 0)
        self.assertAlmostEqual(teach_budget.Budget(self.mac, BUDGET, 35).dollars, 4.25)
        self.assertIn(entry(3)["id"], {e["id"] for e in store.load_manifest(self.mac)})
        self.assertEqual([e["id"] for e in read_ahead(self.mac)], [entry(3)["id"]])
        self.assertTrue(os.path.exists(os.path.join(self.mac, "labels", entry(3)["id"] + ".json")))
        taken_in = [e for e in store.load_manifest(self.mac) if e["id"] == entry(3)["id"]][0]
        self.assertEqual((taken_in["file"], taken_in["bytes"], taken_in["sha256"]), (None, 0, None))
        # After the Mac shares again, the job counts the dollars once, inside the Mac's spend.
        backup.share(self.mac, self.clone, NOW - 3 * 3600)
        shutil.rmtree(self.job)
        backup.seed(self.job, self.clone, BUDGET, NOW, 90, self.say)
        self.assertAlmostEqual(teach_budget.Budget(self.job, BUDGET, 35).dollars, 4.25)

    def test_the_phone_file_holds_the_macs_entries_and_the_jobs_new_ones(self):
        mac_file = {"version": 1, "writtenAt": NOW - 600, "episodes": [
            {"feed": "f", "guid": "mac", "title": "M", "marked": NOW - 600, "ads": []}]}
        with open(os.path.join(self.mac, "ahead-ads.json"), "w") as f:
            json.dump(mac_file, f)
        backup.share(self.mac, self.clone, NOW - 3 * 3600)
        os.makedirs(os.path.join(self.clone, "cloud", "ahead"))
        with open(os.path.join(self.clone, "cloud", "ahead", "run-1.json"), "w") as f:
            json.dump({"episodes": [
                {"feed": "f", "guid": "mac", "title": "again", "marked": NOW, "ads": []},
                {"feed": "f", "guid": "new", "title": "N", "marked": NOW, "ads": []},
                {"feed": "f", "guid": "old", "title": "O", "marked": NOW - 15 * 86400, "ads": []}]}, f)
        backup.phone_file(self.clone, NOW)
        phone = self.read("phone", "ahead-ads.json")
        self.assertEqual(phone["writtenAt"], NOW)
        self.assertEqual([(e["guid"], e["title"]) for e in phone["episodes"]], [("mac", "M"), ("new", "N")])

    def test_a_damaged_job_file_is_said_and_the_mac_entries_go_last_over_the_limit(self):
        os.makedirs(os.path.join(self.clone, "mac"))
        with open(os.path.join(self.clone, "mac", "ahead-ads.json"), "w") as f:
            json.dump({"version": 1, "writtenAt": NOW, "episodes": [
                {"feed": "f", "guid": "mac", "marked": NOW, "ads": []}]}, f)
        os.makedirs(os.path.join(self.clone, "cloud", "ahead"))
        with open(os.path.join(self.clone, "cloud", "ahead", "run-1.json"), "w") as f:
            json.dump({"episodes": [{"feed": "f", "guid": "job", "marked": NOW, "ads": [],
                                     "title": "x" * 300}]}, f)
        limit = backup.LIMIT
        backup.LIMIT = 200
        self.addCleanup(setattr, backup, "LIMIT", limit)
        backup.phone_file(self.clone, NOW, self.say)
        self.assertEqual([e["guid"] for e in self.read("phone", "ahead-ads.json")["episodes"]], ["mac"])
        with open(os.path.join(self.clone, "cloud", "ahead", "run-2.json"), "w") as f:
            f.write("not json")
        backup.phone_file(self.clone, NOW, self.say)
        self.assertIn("not written", self.lines[-1])

    def test_the_mac_waits_while_a_job_run_works(self):
        backup.share(self.mac, self.clone, NOW - 3 * 3600)
        backup.seed(self.job, self.clone, BUDGET, NOW, 90, self.say)
        add_ahead(self.job, [item(3)])
        backup.claim(self.job, self.clone, "run-1", NOW - 600)
        self.assertEqual(backup.take(self.mac, self.clone, NOW, self.say), 3)
        # A clone that could not be pulled just now never holds the Mac back.
        self.assertEqual(backup.take(self.mac, self.clone, NOW, self.say, fresh=False), 0)
        # A claim left by a run that died long ago no longer holds the Mac back.
        self.assertEqual(backup.take(self.mac, self.clone, NOW + 4 * 3600, self.say), 0)

    def test_the_job_stops_when_the_mac_came_back_after_the_seed(self):
        backup.share(self.mac, self.clone, NOW - 3 * 3600)
        backup.seed(self.job, self.clone, BUDGET, NOW, 90, self.say)
        add_ahead(self.job, [item(3)])
        backup.claim(self.job, self.clone, "run-1", NOW)
        self.assertEqual(backup.recheck(self.job, self.clone, "run-1", NOW), 0)
        backup.share(self.mac, self.clone, NOW + 60)
        self.assertEqual(backup.recheck(self.job, self.clone, "run-1", NOW + 120, self.say), 3)
        run = self.read("cloud", "runs", "run-1.json")
        self.assertEqual((run["state"], run["ids"]), ("done", []))

    def test_an_episode_the_mac_already_has_is_not_taken_twice(self):
        backup.share(self.mac, self.clone, NOW - 3 * 3600)
        backup.seed(self.job, self.clone, BUDGET, NOW, 90, self.say)
        self.job_marks([3], 0.2)
        store.save_manifest(self.mac, store.load_manifest(self.mac) + [entry(3)])
        backup.take(self.mac, self.clone, NOW, self.say)
        self.assertEqual([e["id"] for e in store.load_manifest(self.mac)].count(entry(3)["id"]), 1)

    def test_push_retries_once_after_pulling_and_sends_the_token_only_to_github(self):
        calls = []

        class Done:
            def __init__(self, code):
                self.returncode = code

        def runner(arguments, **_):
            calls.append(arguments)
            if "diff" in arguments:
                return Done(1)  # there are changes
            if "push" in arguments:
                return Done(1 if sum("push" in c for c in calls) == 1 else 0)
            return Done(0)
        self.assertEqual(backup.push(self.clone, "m", runner=runner, token="t", say=self.say), 0)
        self.assertEqual(sum("pull" in c for c in calls), 1)
        self.assertEqual(sum("push" in c for c in calls), 2)
        with_token = [c for c in calls if any("extraHeader" in part for part in c)]
        self.assertTrue(all("push" in c or "pull" in c for c in with_token))
        self.assertEqual(len(with_token), 3)

    def test_push_gives_up_after_four_refusals(self):
        calls = []

        class Done:
            def __init__(self, code):
                self.returncode = code

        def runner(arguments, **_):
            calls.append(arguments)
            return Done(1 if ("diff" in arguments or "push" in arguments) else 0)
        self.assertEqual(backup.push(self.clone, "m", runner=runner, token="t", say=self.say), 2)
        self.assertEqual(sum("push" in c for c in calls), 4)

    def test_push_with_nothing_new_sends_nothing(self):
        calls = []

        class Done:
            returncode = 0

        def runner(arguments, **_):
            calls.append(arguments)
            return Done()
        self.assertEqual(backup.push(self.clone, "m", runner=runner, token="t", say=self.say), 0)
        self.assertFalse(any("push" in c for c in calls))

if __name__ == "__main__":
    unittest.main()
