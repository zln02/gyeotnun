"""저장소 루트에서 python -I -B api/tools/compare_quality_replay.py 로 실행한다.

api/requirements-mock.txt 설치 필요. 키와 DB 없이 합성 입력만 사용한다.
저장·HTTP 경로는 제외하고 실제 질문 경고 함수와 리플레이의 각 단계를 대조한다.
"""
from __future__ import annotations

import os
import socket
import sys
from collections import deque
from contextlib import ExitStack
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import ANY, patch


def observed(dialogue, values):
    """독립된 관측 창 하나. 다른 작업자의 요청(None)은 이 창에 넣지 않는다."""
    window = deque(maxlen=dialogue._recent_fallbacks.maxlen)
    snapshots = []
    with (
        patch.object(dialogue, "_recent_fallbacks", window),
        patch.object(dialogue, "_fallback_alerted", False),
        patch.object(dialogue, "log_incident") as incident,
        patch.object(dialogue, "log") as log,
    ):
        for value in values:
            incident.reset_mock()
            log.reset_mock()
            if value is not None:
                dialogue._observe_fallback(value)

            # 임계값 판단을 재구현하지 않고 실제 경고와 복귀 기록을 읽는다.
            assert log.warning.call_count == incident.call_count
            if incident.called:
                incident.assert_called_once_with("GN-003", screen="S3", detail=ANY)
                state = "alert"
            elif log.info.called:
                state = "recovered"
            elif dialogue._fallback_alerted:
                state = "holding"
            elif len(window) < dialogue.fallback_watch.FALLBACK_MIN_SAMPLES:
                state = "warming"
            else:
                state = "ok"
            assert dialogue._fallback_alerted == (state in {"alert", "holding"})
            snapshots.append(dict(count=len(window), fallbacks=sum(window), state=state))
    return snapshots


def compare():
    from quality_replay.replay import example_events, replay
    from routers import dialogue

    rows = [(e["scenario"], e["worker"], e["fallback"]) for e in example_events()]
    scenarios = replay(rows)["scenarios"]
    names = list(dict.fromkeys(name for name, _, _ in rows))
    assert [s["id"] for s in scenarios] == names
    checked = 0
    for scenario in scenarios:
        name = scenario["id"]
        events = [(w, v) for key, w, v in rows if key == name]
        expected = {"global": observed(dialogue, [v for _, v in events])}
        for worker in ("A", "B"):
            expected[worker] = observed(dialogue, [v if w == worker else None for w, v in events])

        for i, (event, step) in enumerate(zip(events, scenario["steps"], strict=True)):
            assert (step["worker"], step["fallback"]) == event, (name, i + 1, event)
            actual = {"global": step["global"], **step["workers"]}
            for key, trace in expected.items():
                assert actual[key] == trace[i], (name, i + 1, key, actual[key], trace[i])
                checked += 1
        print(f"{name}: {len(events)} requests OK")
    assert (len(scenarios), len(rows), checked) == (4, 46, 138)
    print(f"PASS: {len(scenarios)} scenarios, {len(rows)} requests, {checked} states")


def main():
    if not __debug__:
        raise SystemExit("비교 검증에는 -O 옵션을 사용할 수 없습니다.")

    def blocked(*args, **kwargs):
        raise AssertionError("외부 연결 또는 DB 세션 사용 금지")

    # 앱 설정(.env), DB 엔진과 세션은 라우터를 가져오기 전부터 대체한다.
    settings = SimpleNamespace(DATABASE_URL="mock://disabled")
    config = SimpleNamespace(settings=settings, MissingKeyError=RuntimeError)
    api_path = str(Path(__file__).resolve().parents[1])
    with ExitStack() as stack:
        stack.enter_context(patch.object(sys, "path", [api_path, *sys.path]))
        stack.enter_context(patch.dict(os.environ, {}, clear=True))
        stack.enter_context(patch.dict(sys.modules, {"config": config}))
        stack.enter_context(patch("sqlalchemy.create_engine", return_value=None))
        stack.enter_context(patch("sqlalchemy.orm.sessionmaker", return_value=blocked))
        stack.enter_context(patch.object(socket, "getaddrinfo", blocked))
        for method in ("connect", "connect_ex", "sendto"):
            stack.enter_context(patch.object(socket.socket, method, blocked))
        compare()


if __name__ == "__main__":
    main()
