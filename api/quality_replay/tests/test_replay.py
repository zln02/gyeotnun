import json
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from quality_replay.replay import example_events, replay
from quality_replay.storage import store_and_read
from services import fallback_watch

HERE = Path(__file__).resolve().parent
API = HERE.parents[1]


def cli(*arguments):
    return subprocess.run(
        [sys.executable, "-B", "-m", "quality_replay", *arguments],
        cwd=API, capture_output=True, text=True, encoding="utf-8",
    )


class ScenarioTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = replay(store_and_read(example_events()))
        cls.steps = {s["id"]: s["steps"] for s in data["scenarios"]}

    def test_split_global_alert_before_either_worker_is_ready(self):
        steps = self.steps["split"]
        self.assertEqual([s["worker"] for s in steps], list("ABABABAB"))
        self.assertEqual([s["global"]["state"] for s in steps],
                         ["warming"] * 4 + ["alert"] + ["holding"] * 3)
        self.assertEqual(steps[4]["global"]["fallbacks"], 4)
        for worker in ("A", "B"):
            self.assertEqual(steps[-1]["workers"][worker],
                             {"count": 4, "fallbacks": 3, "state": "warming"})

    def test_exact_half_does_not_trigger(self):
        steps = self.steps["boundary"]
        self.assertEqual(len(steps), 6)
        self.assertEqual(steps[-1]["global"], {"count": 6, "fallbacks": 3, "state": "ok"})
        self.assertEqual(steps[-2]["global"]["state"], "ok")

    def test_recovery_rearms_only_after_leaving_the_alert_range(self):
        snapshots = [step["global"] for step in self.steps["recovery"]]
        self.assertEqual([s["state"] for s in snapshots[4:]],
                         ["alert", "holding", "holding", "recovered", "alert"])
        self.assertEqual(snapshots[7], {"count": 8, "fallbacks": 4, "state": "recovered"})

    def test_window_drops_old_events_before_evaluating(self):
        steps = self.steps["window"]
        self.assertEqual(sum(s["fallback"] for s in steps[:22]), 11)
        self.assertEqual([(s["global"]["count"], s["global"]["fallbacks"], s["global"]["state"])
                          for s in steps[19:]],
                         [(20, 10, "ok"), (20, 11, "alert"), (20, 11, "holding"), (20, 10, "recovered")])

    def test_other_worker_neither_advances_count_nor_repeats_transitions(self):
        rows = [("split", "A", True)] * 5 + [("split", "B", False)]
        rows += [("split", "A", False)] * 5 + [("split", "B", True)]
        steps = replay(rows)["scenarios"][0]["steps"]
        a = [s["workers"]["A"] for s in steps]
        self.assertEqual(a[4]["state"], "alert")
        self.assertEqual(a[5], {"count": 5, "fallbacks": 5, "state": "holding"})
        self.assertEqual(a[10]["state"], "recovered")
        self.assertEqual(a[11], {"count": 10, "fallbacks": 5, "state": "ok"})


class StorageTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory(dir=HERE)
        self.addCleanup(folder.cleanup)
        self.db = Path(folder.name) / "examples.sqlite3"
        self.events = list(example_events())

    def test_event_order_and_duplicate_handling_across_runs(self):
        expected = store_and_read(self.events)
        self.assertEqual(len(expected), len(self.events))
        self.assertEqual(store_and_read(self.events[::-1] + self.events, self.db), expected)
        self.assertEqual(store_and_read(self.events, self.db), expected)

    def test_conflicting_id_rolls_back_new_rows_and_keeps_prior_commit(self):
        saved, new = self.events[:2]
        before = store_and_read([saved], self.db)
        for change in ({"fallback": False}, {"worker": "B"}, {"scenario": "window"}):
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, "id=1"):
                store_and_read([new, saved | change], self.db)
            self.assertEqual(store_and_read([], self.db), before)
        with self.assertRaisesRegex(ValueError, "id=2"):
            store_and_read([new, new | {"worker": "A"}], self.db)
        self.assertEqual(store_and_read([], self.db), before)

    def test_strict_fields_and_types_roll_back_the_batch(self):
        first, second = self.events[:2]
        invalid = [None, [], {}, second | {"text": "unused"}]
        invalid.extend({k: v for k, v in second.items() if k != omit} for omit in second)
        for key, bad in {
            "id": [False, True, 0, -1, 2.0, "2", 2**63],
            "scenario": [None, [], "unknown"],
            "worker": [None, 1, "C"],
            "fallback": [1, 0, None, "false"],
        }.items():
            invalid.extend(second | {key: value} for value in bad)
        for event in invalid:
            with self.subTest(event=event), self.assertRaisesRegex(ValueError, "2번째"):
                store_and_read([first, event], self.db)
            self.assertEqual(store_and_read([], self.db), [])
        for bad in (None, {}, "[]", b""):
            with self.subTest(batch=bad), self.assertRaises(ValueError):
                store_and_read(bad, self.db)

    def test_cli_stdout_matches_contract_and_is_repeatable(self):
        first_run = cli()
        self.assertEqual(first_run.returncode, 0, first_run.stderr)
        self.assertEqual(first_run.stderr, "")
        for _ in range(2):
            saved_run = cli("--db", self.db)
            self.assertEqual(saved_run.returncode, 0, saved_run.stderr)
            self.assertEqual(saved_run.stdout, first_run.stdout)
        data = json.loads(first_run.stdout)
        self.assertEqual(set(data), {"policy", "scenarios"})
        self.assertEqual(data["policy"], {
            "window": fallback_watch.FALLBACK_WINDOW,
            "minimum": fallback_watch.FALLBACK_MIN_SAMPLES,
            "threshold": fallback_watch.FALLBACK_ALERT_RATE,
        })
        self.assertEqual([s["id"] for s in data["scenarios"]],
                         ["split", "boundary", "recovery", "window"])
        for scenario in data["scenarios"]:
            self.assertEqual(set(scenario), {"id", "steps"})
            for step in scenario["steps"]:
                self.assertEqual(set(step), {"worker", "fallback", "global", "workers"})
                self.assertIs(type(step["fallback"]), bool)
                self.assertEqual(set(step["workers"]), {"A", "B"})
                for obj in (step["global"], *step["workers"].values()):
                    self.assertEqual(set(obj), {"count", "fallbacks", "state"})
                    self.assertIn(obj["state"], {"warming", "ok", "alert", "holding", "recovered"})

    def test_cli_conflict_returns_failure_without_partial_json(self):
        before = store_and_read([self.events[1] | {"fallback": False}], self.db)
        failed = cli("--db", self.db)
        self.assertNotEqual(failed.returncode, 0)
        self.assertEqual(failed.stdout, "")
        self.assertIn("id=2", failed.stderr)
        self.assertEqual(store_and_read([], self.db), before)
