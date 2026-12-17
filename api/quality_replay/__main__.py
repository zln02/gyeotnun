"""python -m quality_replay [--db example.sqlite3]"""
import argparse
import json
import sqlite3

from .replay import example_events, replay
from .storage import store_and_read


def main():
    parser = argparse.ArgumentParser(description="곁눈의 기본 질문 경고를 합성 예시로 재현합니다.")
    parser.add_argument("--db", default=":memory:", help="예시 전용 SQLite 파일 (기본값은 메모리)")
    args = parser.parse_args()
    try:
        rows = store_and_read(example_events(), args.db)
        result = replay(rows)
    except (ValueError, sqlite3.Error) as error:
        parser.error(str(error))
    print(json.dumps(result, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
