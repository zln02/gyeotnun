"""합성 예시만 저장한다. 앱의 설정, DB 연결, 사용자 데이터는 사용하지 않는다."""
import sqlite3
from collections.abc import Iterable
from contextlib import closing

from .replay import SAMPLES, WORKERS


def _validated(event, position):
    if type(event) is not dict or event.keys() != {"id", "scenario", "worker", "fallback"}:
        raise ValueError(f"{position}번째 이벤트에는 id, scenario, worker, fallback만 필요합니다.")
    event_id = event["id"]
    if type(event_id) is not int or not 1 <= event_id <= 2**63 - 1:
        raise ValueError(f"{position}번째 이벤트의 id는 SQLite 범위 안의 양의 정수여야 합니다.")
    if type(event["scenario"]) is not str or event["scenario"] not in SAMPLES:
        raise ValueError(f"{position}번째 이벤트의 scenario가 등록된 예시가 아닙니다.")
    if type(event["worker"]) is not str or event["worker"] not in WORKERS:
        raise ValueError(f"{position}번째 이벤트의 worker는 A 또는 B여야 합니다.")
    if type(event["fallback"]) is not bool:
        raise ValueError(f"{position}번째 이벤트의 fallback은 bool이어야 합니다.")
    return event_id, event["scenario"], event["worker"], int(event["fallback"])


def store_and_read(events, database=":memory:"):
    """묶음 전체를 반영하거나 취소하고, ID순으로 정렬한 스냅샷을 반환한다."""
    if not isinstance(events, Iterable) or isinstance(events, (str, bytes, dict)):
        raise ValueError("이벤트를 순서대로 담은 목록 또는 반복자가 필요합니다.")
    with closing(sqlite3.connect(database)) as db, db:
        # 중복 확인과 저장 사이에 다른 쓰기가 끼어들지 않도록 먼저 잠근다.
        db.execute("BEGIN IMMEDIATE")
        db.execute("""
            CREATE TABLE IF NOT EXISTS quality_replay_events (
                event_id INTEGER PRIMARY KEY CHECK (event_id > 0),
                scenario TEXT NOT NULL,
                worker TEXT NOT NULL CHECK (worker IN ('A', 'B')),
                fallback INTEGER NOT NULL CHECK (fallback IN (0, 1))
            )
        """)
        for position, event in enumerate(events, start=1):
            event_id, scenario, worker, fallback = _validated(event, position)
            saved = db.execute(
                "SELECT scenario, worker, fallback FROM quality_replay_events WHERE event_id = ?",
                (event_id,),
            ).fetchone()
            if saved is not None:
                if saved != (scenario, worker, fallback):
                    raise ValueError(f"id={event_id}의 내용이 기존 이벤트와 다릅니다.")
                continue
            db.execute(
                "INSERT INTO quality_replay_events (event_id, scenario, worker, fallback) "
                "VALUES (?, ?, ?, ?)",
                (event_id, scenario, worker, fallback),
            )
        return [
            (scenario, worker, bool(value))
            for scenario, worker, value in db.execute(
                "SELECT scenario, worker, fallback FROM quality_replay_events ORDER BY event_id"
            )
        ]
