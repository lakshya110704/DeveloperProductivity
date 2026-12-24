import json
import tempfile
from datetime import datetime, timedelta, timezone
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from django.core.exceptions import ImproperlyConfigured
from django.core.management import call_command
from django.test import SimpleTestCase, override_settings

from core.connectors.identity import github_anon_id
from core.management.commands import compute_metrics

NOW = datetime.now(timezone.utc)


def days_ago(days):
    return (NOW - timedelta(days=days)).isoformat()


def pr_row(number, login="alice", email=None, **changes):
    row = {
        "repo_full_name": "owner/repo",
        "pr_number": number,
        "author": {"login": login, "email": email, "anon_id": "old-email-hash"},
        "created_at": days_ago(5),
        "merged_at": None,
        "closed_at": None,
        "state": "open",
        "additions": 1,
        "deletions": 1,
        "changed_files": 1,
        "reviews": [],
    }
    return {**row, **changes}


def commit_row(sha):
    return {
        "repo_full_name": "owner/repo",
        "sha": sha,
        "author": {"login": "alice", "email": "alice@example.com"},
        "committed_at": days_ago(3),
        "message": "Fix bug",
    }


@override_settings(ANON_ID_SALT="test-salt")
class ComputeMetricsTests(SimpleTestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        files = {
            "PULLS_FALLBACK": "pull_requests.jsonl",
            "COMMITS_FALLBACK": "commits.jsonl",
            "TASKS_FALLBACK": "tasks.jsonl",
            "METRICS_FALLBACK": "metric_snapshots.jsonl",
        }
        for name, filename in files.items():
            patcher = patch.object(compute_metrics, name, self.folder / filename)
            patcher.start()
            self.addCleanup(patcher.stop)

    def write(self, filename, rows):
        text = "\n".join(json.dumps(row) for row in rows)
        (self.folder / filename).write_text(text)

    def test_each_pr_is_counted_once_using_its_latest_row(self):
        self.write("pull_requests.jsonl", [
            pr_row(1),
            pr_row(2),
            pr_row(1, state="merged", merged_at=days_ago(4)),
        ])
        df = compute_metrics.read_pulls_df()
        self.assertEqual(sorted(df["pr_number"]), [1, 2])
        self.assertEqual(df.loc[df["pr_number"] == 1, "state"].item(), "merged")

    def test_each_commit_is_counted_once(self):
        self.write("commits.jsonl", [commit_row("a"), commit_row("b"), commit_row("a")])
        self.assertEqual(sorted(compute_metrics.read_commits_df()["sha"]), ["a", "b"])

    def test_authors_without_an_email_get_different_ids(self):
        self.write("pull_requests.jsonl", [pr_row(1, login="alice"), pr_row(2, login="bob")])
        df = compute_metrics.read_pulls_df()
        self.assertEqual(df["author_anon_id"].nunique(), 2)

    def test_first_review_time_is_computed_per_author(self):
        reviewed = pr_row(
            1,
            state="merged",
            created_at=days_ago(5),
            merged_at=days_ago(2),
            reviews=[{"state": "APPROVED", "submitted_at": days_ago(4)}],
        )
        self.write("pull_requests.jsonl", [reviewed])
        with patch.object(compute_metrics, "try_get_db", side_effect=RuntimeError("no Mongo")):
            call_command("compute_metrics", days=30, stdout=StringIO())
        lines = (self.folder / "metric_snapshots.jsonl").read_text().splitlines()
        rows = [json.loads(line) for line in lines]
        [row] = [r for r in rows if r["metric"] == "pr_first_review_seconds_by_author"]
        self.assertEqual(row["target_id"], github_anon_id({"login": "alice"}))
        self.assertAlmostEqual(row["value"], 24 * 60 * 60, places=3)


class AnonIdTests(SimpleTestCase):
    @override_settings(ANON_ID_SALT="test-salt")
    def test_id_is_a_hash_and_does_not_contain_the_login(self):
        anon_id = github_anon_id({"login": "alice", "email": None})
        self.assertRegex(anon_id, r"^[0-9a-f]{64}$")

    def test_changing_the_salt_changes_the_id(self):
        with override_settings(ANON_ID_SALT="one"):
            first = github_anon_id({"login": "alice"})
        with override_settings(ANON_ID_SALT="two"):
            second = github_anon_id({"login": "alice"})
        self.assertNotEqual(first, second)

    @override_settings(ANON_ID_SALT="")
    def test_missing_salt_gives_a_clear_error(self):
        with self.assertRaisesMessage(ImproperlyConfigured, "ANON_ID_SALT is not set"):
            github_anon_id({"login": "alice"})

    @override_settings(ANON_ID_SALT="", LINEAR_API_KEY="key", GITHUB_TOKEN="token")
    def test_fetch_commands_stop_when_the_salt_is_missing(self):
        for command, options in [("fetch_github", {"repos": "owner/repo"}), ("fetch_linear", {})]:
            with self.subTest(command), self.assertRaises(ImproperlyConfigured):
                call_command(command, **options)
