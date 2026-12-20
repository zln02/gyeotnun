"""한 호스트의 여러 작업자가 같은 SQLite 파일에 기본 질문 사용 여부를 집계한다.

기존 라우터에서 자동으로 호출하지 않는다. 입력은 관측 전용 정수와 참·거짓뿐이다.
"""
from collections.abc import Iterable
from contextlib import closing
from pathlib import Path
import sqlite3
from typing import NamedTuple

from .replay import FALLBACK_ALERT_RATE, FALLBACK_MIN_SAMPLES, FALLBACK_WINDOW, Monitor

_POLICY = (1, FALLBACK_WINDOW, FALLBACK_MIN_SAMPLES, FALLBACK_ALERT_RATE)


class Observation(NamedTuple):
    sequence: int
    count: int
    fallbacks: int
    state: str


def _check_policy(db: sqlite3.Connection) -> None:
    # 서로 다른 코드 버전의 작업자가 같은 기록에 다른 기준을 섞지 못하게 한다.
    config = db.execute("SELECT version, width, minimum, threshold FROM watch_policy").fetchall()
    if config != [_POLICY]:
        raise ValueError("기존 집계의 형식 또는 경고 기준이 다릅니다. 별도 파일이 필요합니다.")


def _restore(db: sqlite3.Connection) -> Monitor:
    # 직전 창의 마지막 비율이 지금 경고 중인지 결정한다. 앞선 이력 전체는 읽지 않는다.
    recent = db.execute(
        "SELECT fallback FROM observations ORDER BY sequence DESC LIMIT ?", (FALLBACK_WINDOW,)
    ).fetchall()
    monitor = Monitor()
    for (value,) in reversed(recent):
        monitor.step(bool(value))
    return monitor


def _append(db: sqlite3.Connection, monitor: Monitor, event_id: int, fallback: bool):
    if type(event_id) is not int or not 1 <= event_id < 2**63:
        raise ValueError("관측 번호는 SQLite 범위 안의 양의 정수여야 합니다.")
    if type(fallback) is not bool:
        raise ValueError("기본 질문 사용 여부는 bool이어야 합니다.")
    previous = db.execute(
        "SELECT fallback FROM observations WHERE event_id = ?", (event_id,)
    ).fetchone()
    if previous is not None:
        if previous != (int(fallback),):
            raise ValueError("같은 관측 번호에 이미 다른 값이 저장됐습니다.")
        return None

    result = monitor.step(fallback)
    cursor = db.execute(
        """INSERT INTO observations (event_id, fallback, count, fallbacks, state)
           VALUES (?, ?, ?, ?, ?)""",
        (event_id, int(fallback), result["count"], result["fallbacks"], result["state"]),
    )
    return Observation(sequence=cursor.lastrowid, **result)


class SharedWatch:
    """여러 프로세스가 경로만 공유한다. 연결과 메모리 상태는 매 요청마다 새로 만든다."""

    def __init__(self, database: str | Path, *, timeout: float = 5.0):
        if str(database) in ("", ":memory:"):
            raise ValueError("작업자들이 함께 열 수 있는 전용 SQLite 파일이 필요합니다.")
        self._uri = Path(database).resolve().as_uri()
        self._timeout = timeout
        with closing(self._connect("rwc")) as db, db:
            db.execute("BEGIN IMMEDIATE")
            tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            if not tables:
                db.execute("""
                    CREATE TABLE watch_policy (
                        version INTEGER, width INTEGER, minimum INTEGER, threshold REAL
                    )
                """)
                db.execute("INSERT INTO watch_policy VALUES (?, ?, ?, ?)", _POLICY)
                db.execute("""
                    CREATE TABLE observations (
                        sequence INTEGER PRIMARY KEY,
                        event_id INTEGER NOT NULL UNIQUE CHECK (event_id > 0),
                        fallback INTEGER NOT NULL CHECK (fallback IN (0, 1)),
                        count INTEGER NOT NULL CHECK (count > 0),
                        fallbacks INTEGER NOT NULL CHECK (fallbacks BETWEEN 0 AND count),
                        state TEXT NOT NULL
                            CHECK (state IN ('warming', 'ok', 'alert', 'holding', 'recovered'))
                    )
                """)
                db.execute("""
                    CREATE INDEX transitions ON observations(sequence)
                    WHERE state IN ('alert', 'recovered')
                """)
            elif tables != {"watch_policy", "observations"}:
                raise ValueError("다른 용도의 데이터베이스입니다. 별도 파일이 필요합니다.")
            _check_policy(db)

    def _connect(self, mode: str) -> sqlite3.Connection:
        return sqlite3.connect(f"{self._uri}?mode={mode}", uri=True, timeout=self._timeout)

    def observe(self, event_id: int, fallback: bool) -> Observation | None:
        """이미 반영한 요청은 None. 새 상태는 기록이 확정된 뒤에만 반환한다."""
        return self.observe_many([(event_id, fallback)])[0]

    def observe_many(
        self, events: Iterable[tuple[int, bool]]
    ) -> list[Observation | None]:
        """이벤트 묶음을 주어진 순서대로 함께 확정하거나 전부 취소한다."""
        # 잠금을 잡고 입력 스트림을 기다리지 않는다.
        if not isinstance(events, Iterable) or isinstance(events, (str, bytes, dict)):
            raise ValueError("관측 묶음은 순서가 있는 목록이나 반복자로 전달하세요.")
        batch = list(events)
        with closing(self._connect("rw")) as db, db:
            db.execute("BEGIN IMMEDIATE")
            _check_policy(db)
            monitor = _restore(db)
            results = []
            for event in batch:
                if type(event) is not tuple or len(event) != 2:
                    raise ValueError("각 관측은 (관측 번호, 기본 질문 사용 여부) 두 값만 허용합니다.")
                results.append(_append(db, monitor, *event))
        return results

    def transitions(self, after: int = 0) -> list[Observation]:
        """지정한 순번 이후 확정된 경고와 해제를 읽는다. 외부로 보내거나 지우지 않는다."""
        if type(after) is not int or not 0 <= after < 2**63:
            raise ValueError("조회 순번은 0 이상의 정수여야 합니다.")
        with closing(self._connect("ro")) as db:
            _check_policy(db)
            rows = db.execute(
                """SELECT sequence, count, fallbacks, state FROM observations
                   WHERE sequence > ? AND state IN ('alert', 'recovered') ORDER BY sequence""",
                (after,),
            )
            return [Observation(*row) for row in rows]
