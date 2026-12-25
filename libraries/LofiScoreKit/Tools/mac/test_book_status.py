"""Tests for book_status.py: python3 -m unittest discover -s libraries/LofiScoreKit/Tools/mac"""
import json
import os
import tempfile
import unittest

import book_status as bs

PROGRESS_LOG = """  108 of 108 scenes to score, then up to 54 in-between checks; a progress line with the expected finish time follows every 10
  10 of 108 scenes (9%); main pass done in about 20 min (14:10)
  50 of 108 scenes (46%), about $1.20 so far; main pass done in about 9 min (14:05)
"""
DONE_LOG = """  all 108 scenes done; in-between check 54 of at most 54
A Short Stay in Hell with claude.opus-5-5/a6: 108 planned, 0 already there, 108 scored, 54 probes, 0 failed, 16 places, 916 s
"""
SIGNED_OUT_LOG = """  1 failed so far (they are skipped; run again without --rescore to retry them): ch0:s2 (#2): unavailable: API key rejected (401): authentication_error: Failed to authenticate: this login reached its time limit
Book with claude.opus-5-5/a6: 108 planned, 0 already there, 0 scored, 0 probes, 108 failed, 0 places, 30 s
"""


class Folder:
    def __init__(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = self.tmp.name
        os.makedirs(os.path.join(self.root, "Books"))
        os.makedirs(os.path.join(self.root, "tracks", "logs"))

    def synced(self, mapping):
        with open(os.path.join(self.root, "Books", ".synced.json"), "w") as f:
            json.dump({u: {"file": n + ".epub", "updatedAt": "x"} for u, n in mapping.items()}, f)

    def track(self, name, text="{}"):
        with open(os.path.join(self.root, "tracks", name + ".score.json"), "w") as f:
            f.write(text)

    def log(self, name, text, stamp="20261225-120000"):
        with open(os.path.join(self.root, "tracks", "logs", f"{name}.atmosphere.{stamp}.log"), "w") as f:
            f.write(text)


class ProgressTests(unittest.TestCase):
    def test_scenes_count_for_most_of_the_way(self):
        self.assertAlmostEqual(bs.progress(PROGRESS_LOG), 0.85 * 50 / 108, places=3)

    def test_checks_finish_the_last_part(self):
        self.assertEqual(bs.progress(DONE_LOG), 1.0)

    def test_nothing_yet_is_zero(self):
        self.assertEqual(bs.progress(""), 0.0)


class ProblemTests(unittest.TestCase):
    def test_signed_out_says_how_to_sign_in(self):
        self.assertIn("claude auth login", bs.log_problem(SIGNED_OUT_LOG))

    def test_usage_limit_says_it_carries_on_and_when(self):
        self.assertIn("usage limit", bs.log_problem("rate_limit_error"))
        line = "failed: HTTP 429 after 5 attempts: rate_limit_error: You've hit your 5-hour limit · resets 7:10pm (America/New_York)"
        self.assertIn("(7:10pm on the Mac's clock)", bs.log_problem(line))

    def test_a_clean_run_has_none(self):
        self.assertIsNone(bs.log_problem(DONE_LOG))


class StatusTests(unittest.TestCase):
    def setUp(self):
        self.f = Folder()

    def tearDown(self):
        self.f.tmp.cleanup()

    def test_scored_book_is_ready_with_its_version(self):
        self.f.synced({"u-1111-2222": "A Short Stay in Hell"})
        self.f.track("A Short Stay in Hell", "{\"x\":1}")
        self.f.log("A Short Stay in Hell", DONE_LOG)
        book = bs.build_status(self.f.root, now=0)["books"][0]
        self.assertEqual(book["state"], "ready")
        self.assertEqual(book["version"], "a6")
        self.assertEqual(book["file"], "A Short Stay in Hell.score.json")
        self.assertEqual(book["size"], 7)
        self.assertNotIn("problem", book)

    def test_book_being_scored_shows_progress(self):
        self.f.synced({"u-1111-2222": "Novel"})
        self.f.log("Novel", PROGRESS_LOG)
        book = bs.build_status(self.f.root, making="Novel", now=0)["books"][0]
        self.assertEqual(book["state"], "making")
        self.assertGreater(book["progress"], 0.3)
        self.assertTrue(bs.build_status(self.f.root, making="Novel", now=0)["mac"]["working"])

    def test_signed_out_book_is_stuck_with_the_reason(self):
        self.f.synced({"u-1111-2222": "Book"})
        self.f.log("Book", SIGNED_OUT_LOG)
        book = bs.build_status(self.f.root, now=0)["books"][0]
        self.assertEqual(book["state"], "stuck")
        self.assertIn("signed out", book["problem"])

    def test_book_paused_at_the_plan_limit_waits_with_the_reason(self):
        self.f.synced({"u-1111-2222": "Book"})
        self.f.log("Book", "  stopping: 1 failed so far; rate_limit_error: You've hit your 5-hour limit · resets 7:10pm\n")
        book = bs.build_status(self.f.root, now=0)["books"][0]
        self.assertEqual(book["state"], "waiting")
        self.assertIn("usage limit", book["problem"])

    def test_requested_book_not_yet_downloaded_is_waiting(self):
        status = bs.build_status(self.f.root, requests={"abcd-1234-ef": {"title": "Dune", "askedAt": 5}}, now=0)
        self.assertEqual(status["books"], [{"uuid": "abcd-1234-ef", "title": "Dune", "requested": True, "state": "waiting"}])

    def test_retry_marker_names_the_silent_scenes(self):
        self.f.synced({"u-1111-2222": "Book"})
        self.f.track("Book")
        self.f.log("Book", "Book with claude.opus-5-5/a6: 9 planned, 0 already there, 7 scored, 0 probes, 2 failed, 3 places, 9 s\n")
        with open(os.path.join(self.f.root, "tracks", "Book.retry"), "w") as f:
            f.write("1")
        book = bs.build_status(self.f.root, now=0)["books"][0]
        self.assertEqual(book["state"], "ready")
        self.assertEqual(book["missingScenes"], 2)

    def test_book_scored_by_hand_is_listed_without_an_id(self):
        self.f.synced({})
        self.f.track("Redwood")
        books = bs.build_status(self.f.root, now=0)["books"]
        self.assertEqual([(b["uuid"], b["title"], b["state"]) for b in books], [("", "Redwood", "ready")])

    def test_mac_check_time_and_problem_carry_over(self):
        first = bs.build_status(self.f.root, checked=True, problem="Could not reach the server.", now=100)
        self.assertEqual(first["mac"]["checkedAt"], "1970-01-01T00:01:40Z")
        later = bs.build_status(self.f.root, previous=first, now=200)
        self.assertEqual(later["mac"]["checkedAt"], "1970-01-01T00:01:40Z")
        self.assertEqual(later["mac"]["problem"], "Could not reach the server.")
        cleared = bs.build_status(self.f.root, previous=first, problem="", checked=True, now=300)
        self.assertNotIn("problem", cleared["mac"])


class RequestTests(unittest.TestCase):
    def test_reads_ids_and_drops_bad_entries(self):
        with tempfile.TemporaryDirectory() as music:
            os.makedirs(os.path.join(music, "Books"))
            with open(os.path.join(music, bs.REQUESTS_FILE), "w") as f:
                json.dump({"version": 1, "books": [
                    {"uuid": "3d91137d-f585-47a9-8ec4-06d0131ace10", "title": "Hell", "askedAt": 1},
                    {"uuid": "../../etc", "title": "bad"},
                    "nonsense",
                ]}, f)
            self.assertEqual(list(bs.read_requests([music])), ["3d91137d-f585-47a9-8ec4-06d0131ace10"])

    def test_a_broken_file_is_no_requests(self):
        with tempfile.TemporaryDirectory() as music:
            os.makedirs(os.path.join(music, "Books"))
            with open(os.path.join(music, bs.REQUESTS_FILE), "w") as f:
                f.write("{nope")
            self.assertEqual(bs.read_requests([music]), {})

    def test_write_command_writes_both_copies(self):
        f = Folder()
        with tempfile.TemporaryDirectory() as a, tempfile.TemporaryDirectory() as b:
            self.assertEqual(bs.main(["write", "--root", f.root, "--out", a, "--out", b, "--checked"]), 0)
            for out in (a, b):
                with open(os.path.join(out, bs.STATUS_FILE)) as s:
                    self.assertEqual(json.load(s)["version"], 1)
        f.tmp.cleanup()


if __name__ == "__main__":
    unittest.main()
