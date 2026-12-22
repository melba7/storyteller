"""Tests for old_builds.py: which old builds of the app it finds, and that it deletes nothing else.
Run: python3 -m unittest discover -s libraries/PodcastKit/Tools/mac"""
import os
import tempfile
import unittest
from unittest import mock

import old_builds


class OldBuildsTests(unittest.TestCase):
    def setUp(self):
        holder = tempfile.TemporaryDirectory()
        self.addCleanup(holder.cleanup)
        self.folder = os.path.join(holder.name, "testflight-build")
        os.makedirs(self.folder)
        self.said = []

    def add(self, *names):
        """Folders with one file of 1,000 bytes in each."""
        for name in names:
            os.makedirs(os.path.join(self.folder, name))
            with open(os.path.join(self.folder, name, "app"), "wb") as f:
                f.write(b"x" * 1000)

    def run_it(self, *words):
        return old_builds.main(["--folder", self.folder, *words], say=self.said.append)

    def left(self, inside=""):
        return sorted(os.listdir(os.path.join(self.folder, inside)))

    def test_it_deletes_all_but_the_newest_two_archives_and_temporary_folders(self):
        self.add("Storyteller-9.1.xcarchive", "Storyteller-57.1.xcarchive", "Storyteller-62.1.xcarchive",
                 "Storyteller-62.2.xcarchive", ".tmp/9.1", ".tmp/62.1", ".tmp/62.2", ".tmp/70.1")
        self.assertEqual(self.run_it("--delete"), 0)
        self.assertEqual(self.left(), [".tmp", "Storyteller-62.1.xcarchive", "Storyteller-62.2.xcarchive"])
        self.assertEqual(self.left(".tmp"), ["62.2", "70.1"])
        self.assertIn("Deleted 4 old builds", " ".join(self.said))

    def test_without_delete_it_only_says_what_would_go(self):
        self.add("Storyteller-1.1.xcarchive", "Storyteller-2.1.xcarchive", "Storyteller-10.1.xcarchive")
        self.assertEqual(self.run_it(), 0)
        self.assertEqual(len(self.left()), 3)
        self.assertIn("Storyteller-1.1.xcarchive", " ".join(self.said))
        self.assertNotIn("Storyteller-2.1.xcarchive", " ".join(self.said))

    def test_it_leaves_every_other_file_and_folder(self):
        others = ["logs-1.1", "Storyteller.xcarchive", "Storyteller-1.xcarchive", "Storyteller-1.1.xcarchive.old",
                  "Other-1.1.xcarchive", "applications", ".tmp/xcode", ".tmp/1.1.old"]
        self.add(*others)
        self.assertEqual(self.run_it("--delete"), 0)
        for name in others:
            self.assertTrue(os.path.exists(os.path.join(self.folder, name)), name)
        self.assertIn("nothing to delete", " ".join(self.said).lower())

    def test_a_link_is_never_followed_or_counted(self):
        self.add("Storyteller-2.1.xcarchive", "Storyteller-3.1.xcarchive", "elsewhere")
        os.symlink(os.path.join(self.folder, "elsewhere"), os.path.join(self.folder, "Storyteller-1.1.xcarchive"))
        self.assertEqual(self.run_it("--delete"), 0)
        self.assertTrue(os.path.exists(os.path.join(self.folder, "elsewhere", "app")))
        self.assertTrue(os.path.islink(os.path.join(self.folder, "Storyteller-1.1.xcarchive")))

    def test_a_temporary_folder_that_is_a_link_is_not_followed(self):
        elsewhere = os.path.join(os.path.dirname(self.folder), "elsewhere")
        for name in ("1.1", "2.1", "3.1"):
            os.makedirs(os.path.join(elsewhere, name))
        os.symlink(elsewhere, os.path.join(self.folder, ".tmp"))
        self.assertEqual(self.run_it("--delete"), 0)
        self.assertEqual(sorted(os.listdir(elsewhere)), ["1.1", "2.1", "3.1"])

    def test_a_folder_that_cannot_be_read_is_said(self):
        self.add("Storyteller-1.1.xcarchive", ".tmp/1.1")
        real = old_builds.os.listdir

        def refuse(path):
            if path.endswith(".tmp"):
                raise PermissionError("not allowed")
            return real(path)

        with mock.patch.object(old_builds.os, "listdir", refuse):
            self.assertEqual(self.run_it("--delete"), 4)
        self.assertIn("Could not read", " ".join(self.said))

    def test_a_missing_folder_is_nothing_to_do(self):
        self.assertEqual(old_builds.main(["--folder", self.folder + "-none", "--delete"], say=self.said.append), 0)
        self.assertIn("There is no upload folder", " ".join(self.said))

    def test_a_build_that_cannot_be_deleted_is_said_and_the_others_still_go(self):
        self.add("Storyteller-1.1.xcarchive", "Storyteller-2.1.xcarchive", "Storyteller-3.1.xcarchive",
                 "Storyteller-4.1.xcarchive")
        real = old_builds.shutil.rmtree

        def refuse(path):
            if path.endswith("-1.1.xcarchive"):
                raise OSError("not allowed")
            real(path)

        with mock.patch.object(old_builds.shutil, "rmtree", refuse):
            self.assertEqual(self.run_it("--delete"), 4)
        self.assertEqual(self.left(), ["Storyteller-1.1.xcarchive", "Storyteller-3.1.xcarchive",
                                       "Storyteller-4.1.xcarchive"])
        self.assertIn("Could not delete", " ".join(self.said))
        self.assertIn("Deleted 1 old build ", " ".join(self.said))


if __name__ == "__main__":
    unittest.main()
