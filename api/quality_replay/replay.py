"""작업자별 관측과 동일한 사건을 한 줄로 세워 본 관측을 비교한다."""
from collections import deque

from services.fallback_watch import (
    FALLBACK_ALERT_RATE,
    FALLBACK_MIN_SAMPLES,
    FALLBACK_WINDOW,
)

WORKERS = ("A", "B")
# True는 AI가 생성한 질문 대신 기본 질문을 사용한 요청이다.
SAMPLES = {
    "split": (True, True, False, True, True, False, True, True),
    "boundary": (True, False, True, False, False, True),
    "recovery": (True, True, False, False, True, True, False, False, True),
    "window": (False, False) + (True, False) * 8 + (True, True, True, False, False),
}


def example_events():
    """전체에서 유일한 정수 ID를 발생 순번으로도 쓴다."""
    sequence = 0
    for scenario, values in SAMPLES.items():
        for index, fallback in enumerate(values):
            sequence += 1
            worker = WORKERS[index % 2] if scenario == "split" else "A"
            yield dict(id=sequence, scenario=scenario, worker=worker, fallback=fallback)


class Monitor:
    """한 프로세스의 관측 창. alert와 recovered는 상태가 바뀐 요청에만 표시한다."""

    def __init__(self):
        self.recent = deque(maxlen=FALLBACK_WINDOW)
        self.alerted = False

    def step(self, fallback: bool | None) -> dict:
        # None은 이번 요청을 다른 작업자가 처리했음을 뜻한다.
        if fallback is not None:
            self.recent.append(fallback)
        count = len(self.recent)
        fallbacks = sum(self.recent)
        if count < FALLBACK_MIN_SAMPLES:
            state = "warming"
        elif fallbacks / count > FALLBACK_ALERT_RATE:
            state = "holding" if self.alerted else "alert"
            self.alerted = True
        else:
            state = "recovered" if self.alerted else "ok"
            self.alerted = False
        return {"count": count, "fallbacks": fallbacks, "state": state}


def replay(rows) -> dict:
    """저장소가 순번대로 돌려준 (사례, 작업자, 대체 여부)를 한 번씩 반영한다."""
    streams = {name: [] for name in SAMPLES}
    for scenario, worker, fallback in rows:
        streams[scenario].append((worker, fallback))

    scenarios = []
    for name, requests in streams.items():
        if not requests:
            continue
        combined = Monitor()
        workers = {key: Monitor() for key in WORKERS}
        steps = []
        for worker, fallback in requests:
            steps.append({
                "worker": worker,
                "fallback": fallback,
                "global": combined.step(fallback),
                "workers": {
                    key: monitor.step(fallback if key == worker else None)
                    for key, monitor in workers.items()
                },
            })
        scenarios.append({"id": name, "steps": steps})
    return {
        "policy": {
            "window": FALLBACK_WINDOW,
            "minimum": FALLBACK_MIN_SAMPLES,
            "threshold": FALLBACK_ALERT_RATE,
        },
        "scenarios": scenarios,
    }
