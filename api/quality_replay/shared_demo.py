"""합성 split 요청을 두 Python 프로세스에 순서대로 보내 기존 JSON과 대조한다."""
from concurrent.futures import ProcessPoolExecutor
from contextlib import ExitStack
import multiprocessing
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from .replay import WORKERS, example_events, replay
from .shared import SharedWatch


def _observe(path, number, fallback):
    return os.getpid(), SharedWatch(path).observe(number, fallback)


def main():
    events = [e for e in example_events() if e["scenario"] == "split"]
    rows = [(e["scenario"], e["worker"], e["fallback"]) for e in events]
    expected = replay(rows)["scenarios"][0]["steps"]
    context = multiprocessing.get_context("spawn")
    with TemporaryDirectory() as directory, ExitStack() as stack:
        path = Path(directory) / "shared.sqlite3"
        # 작업자마다 전용 프로세스 한 개. 순서 고정 실험이며 경합은 test_shared에서 검증한다.
        workers = {
            key: stack.enter_context(ProcessPoolExecutor(max_workers=1, mp_context=context))
            for key in WORKERS
        }
        processes = set()
        print("순번   작업자   작업자 단독 집계   공유 집계")
        for seq, (event, step) in enumerate(zip(events, expected, strict=True), 1):
            key = event["worker"]
            task = workers[key].submit(_observe, path, event["id"], event["fallback"])
            pid, actual = task.result(timeout=15)
            processes.add(pid)
            if actual is None or actual._asdict() != dict(sequence=seq, **step["global"]):
                raise RuntimeError(f"{seq}번의 공유 집계가 비교 기준과 다릅니다.")
            local = step["workers"][key]
            print(f"{seq:>3}      {key}      {local['fallbacks']}/{local['count']} {local['state']:<10}"
                  f"   {actual.fallbacks}/{actual.count} {actual.state}")
        if len(processes) != len(workers):
            raise RuntimeError("각 작업자가 독립된 프로세스에서 실행되지 않았습니다.")
        changes = SharedWatch(path).transitions()
        print(f"독립 프로세스 {len(processes)}개 · 합성 요청 {len(events)}건 · "
              f"경고 순번 {[item.sequence for item in changes if item.state == 'alert']}")


if __name__ == "__main__":
    main()
