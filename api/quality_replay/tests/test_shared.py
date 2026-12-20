"""독립 프로세스의 합성 요청과 단일 관측 결과를 비교한다."""
from concurrent.futures import ProcessPoolExecutor
from contextlib import closing
import multiprocessing
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from quality_replay.replay import SAMPLES, Monitor
from quality_replay.shared import Observation, SharedWatch
from quality_replay.storage import store_and_read


def _start_worker(db, barrier):
    global worker_watch, ready
    worker_watch = SharedWatch(db)
    ready = barrier


def _write(events):
    ready.wait(timeout=10)
    return os.getpid(), [worker_watch.observe(*event) for event in events]


class SharedTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory(dir=Path(__file__).resolve().parent)
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)
        self.path = self.directory / "경고 #1.sqlite3"

    def concurrent(self, first, second):
        ctx = multiprocessing.get_context("spawn")
        with ProcessPoolExecutor(
            max_workers=2, mp_context=ctx,
            initializer=_start_worker, initargs=(self.path, ctx.Barrier(2)),
        ) as pool:
            jobs = [pool.submit(_write, batch) for batch in (first, second)]
            a, b = [job.result(timeout=20) for job in jobs]
            self.assertNotEqual(a[0], b[0])
            return a[1] + b[1]

    def test_shared_demo_recreates_ordered_split(self):
        demo = subprocess.run(
            [sys.executable, "-B", "-m", "quality_replay.shared_demo"],
            cwd=Path(__file__).resolve().parents[2], check=True,
            capture_output=True, text=True, encoding="utf-8", timeout=30,
        )
        self.assertIn("4/5 alert", demo.stdout)
        self.assertIn("6/8 holding", demo.stdout)
        self.assertIn("독립 프로세스 2개 · 합성 요청 8건 · 경고 순번 [5]", demo.stdout)

    def test_reopen_matches_single_monitor_for_every_step(self):
        for case, values in SAMPLES.items():
            with self.subTest(case=case):
                monitor = Monitor()
                path = self.directory / (case + ".sqlite3")
                for i, fallback in enumerate(values, 1):
                    expected = Observation(sequence=i, **monitor.step(fallback))
                    self.assertEqual(SharedWatch(path).observe(i, fallback), expected)

    def test_two_processes_share_the_initial_minimum_and_restart(self):
        # 요청 4건씩 두 처리기에 나눠 주되, 실행 순서에 무관하게 모두 기본 질문이다.
        results = self.concurrent(
            [(i, True) for i in (1, 3, 5, 7)], [(i, True) for i in (2, 4, 6, 8)]
        )
        self.assertEqual([r.state for r in sorted(results)],
                         ["warming"] * 4 + ["alert"] + ["holding"] * 3)
        restarted = SharedWatch(self.path)
        self.assertEqual(restarted.transitions(), [Observation(5, 5, 5, "alert")])
        self.assertEqual(restarted.observe(9, False), Observation(9, 9, 8, "holding"))

    def test_simultaneous_retries_commit_once_even_after_window_moves(self):
        batch = list(enumerate(SAMPLES["window"], 1))
        results = self.concurrent(batch, batch)
        self.assertEqual(results.count(None), len(batch))
        monitor = Monitor()
        self.assertEqual(sorted(r for r in results if r),
                         [Observation(i, **monitor.step(flag)) for i, flag in batch])
        watch = SharedWatch(self.path)
        self.assertIsNone(watch.observe(1, False))
        self.assertIsNone(watch.observe(21, True))
        self.assertEqual(watch.transitions(), [
            Observation(21, 20, 11, "alert"), Observation(23, 20, 10, "recovered")
        ])

    def test_recovery_rearms_across_restarts_including_exact_half(self):
        events = list(enumerate(SAMPLES["recovery"], 1))
        for event in events:
            SharedWatch(self.path).observe(*event)
        changes = [
            Observation(5, 5, 3, "alert"), Observation(8, 8, 4, "recovered"),
            Observation(9, 9, 5, "alert"),
        ]
        restarted = SharedWatch(self.path)
        self.assertEqual(restarted.transitions(), changes)
        self.assertEqual(restarted.transitions(after=5), changes[1:])
        self.assertEqual(restarted.transitions(after=9), [])

    def test_rollback_does_not_consume_sequence_or_emit_an_alert(self):
        watch = SharedWatch(self.path)
        watch.observe_many([(i, True) for i in range(1, 5)])
        for conflict in [(1, False), (6, False), (7, "true"), (8, True, "extra")]:
            with self.subTest(conflict=conflict), self.assertRaises(ValueError):
                watch.observe_many([(5, True), (6, True), conflict])
            self.assertEqual(watch.transitions(), [])
        self.assertEqual(watch.observe(5, True), Observation(5, 5, 5, "alert"))

    def test_late_number_and_clock_changes_never_rewrite_commit_order(self):
        watch = SharedWatch(self.path)
        # 관측 시간·ID 정렬이 아닌 DB 확정 순서로 20건을 유지한다.
        with patch("time.time", return_value=9_000_000):
            watch.observe_many([(100 + i, value) for i, value in enumerate(SAMPLES["window"][:20])])
        with patch("time.time", return_value=1):
            self.assertEqual(watch.observe(1, True), Observation(21, 20, 11, "alert"))
        self.assertIsNone(watch.observe(100, False))

    def test_busy_timeout_then_retry_does_not_lose_or_double_count(self):
        watch = SharedWatch(self.path, timeout=0)
        with closing(sqlite3.connect(self.path)) as other:
            other.execute("BEGIN IMMEDIATE")
            with self.assertRaises(sqlite3.OperationalError):
                watch.observe(1, True)
            other.rollback()
        self.assertEqual(watch.observe(1, True), Observation(1, 1, 1, "warming"))
        self.assertIsNone(watch.observe(1, True))

    def test_reject_unknown_fields_wrong_types_or_foreign_database(self):
        watch = SharedWatch(self.path)
        for event in [(0, False), (True, False), (2**63, False), ("sample", True), (1, 1),
                      (9, None), (1, False, "extra"), {"message": "omitted"}]:
            with self.subTest(event=event), self.assertRaises(ValueError):
                watch.observe_many([event])
        self.assertEqual(watch.observe(1, False).sequence, 1)
        for source in ("", ":memory:"):
            with self.assertRaises(ValueError):
                SharedWatch(source)
        other = self.directory / "replay.db"
        store_and_read([], other)
        before = other.read_bytes()
        with self.assertRaises(ValueError):
            SharedWatch(other)
        self.assertEqual(other.read_bytes(), before)

    def test_mixed_policy_writers_refuse_to_continue(self):
        watch = SharedWatch(self.path)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("UPDATE watch_policy SET minimum = 4")
        with self.assertRaises(ValueError):
            watch.observe(1, True)
        with self.assertRaises(ValueError):
            SharedWatch(self.path)
