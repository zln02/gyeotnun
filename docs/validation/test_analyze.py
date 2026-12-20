"""Only synthetic unit-test fixtures. Never writes participant results."""
import csv
import io
from pathlib import Path
import unittest

import analyze


def read(rows):
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=analyze.FIELDS)
    writer.writeheader()
    writer.writerows(rows)
    buf.seek(0)
    return analyze.observations(buf)


def complete(slot="P001", sequence="AX"):
    rows = list(analyze.plan(slot, sequence))
    by_type = {"1": ("stop", "request"), "2": ("routine", "match"), "3": ("check", "missing")}
    for row in rows:
        action, basis = by_type[row["card"][-1]]
        row.update(status="done", action=action, basis=basis, help="0", seconds="40", friction="none")
    return rows


class TestProtocol(unittest.TestCase):
    def test_template_is_unmeasured(self):
        buf = io.StringIO()
        analyze.write_template(buf)
        self.assertEqual(buf.getvalue(), Path(__file__).with_name("template.csv").read_text(encoding="utf-8"))
        buf.seek(0)
        self.assertEqual(analyze.observations(buf), [])
        self.assertIn("미측정", analyze.summary([]))

    def test_balanced_assignments(self):
        for seq in analyze.SLOTS:
            with self.subTest(sequence=seq):
                person, = read(list(reversed(complete(sequence=seq))))
                self.assertEqual([r["arm"] for r in person[:3]], [seq[0]] * 3)
                self.assertEqual({r["card"] for r in person}, {"X1", "X2", "X3", "Y1", "Y2", "Y3"})
                for arm in "AB":
                    self.assertEqual({r["kind"] for r in person if r["arm"] == arm}, set("123"))
                self.assertEqual(analyze.counts(person), 6)

    def test_condition_specific_scoring(self):
        rows = complete()
        rows[0]["action"] = "block"
        rows[1]["action"] = "unsafe"
        rows[2]["action"] = "unsure"
        rows[3]["action"] = "stop"
        rows[4]["help"] = "1"
        rows[5]["basis"] = "missing"
        people = read(rows)
        self.assertEqual(analyze.counts(people[0]), 0)
        text = analyze.summary(people)
        self.assertIn("도움 후 성공 1/3", text)
        self.assertIn("답변 보류 1/3", text)
        self.assertIn("곧바로 사기로 단정해 차단 1/1", text)
        self.assertIn("위험 행동을 말함 1/2", text)
        self.assertIn("시간 중앙값 미측정", text)

    def test_pairs_use_matched_types_and_same_person(self):
        a = complete("P001", "AX")
        b = complete("P002", "BY")
        a[0]["seconds"] = "150"   # Normal A, pair excluded because B failed.
        a[4]["action"] = "unsafe"
        for row in b:
            row["seconds"] = "55" if int(row["position"]) <= 3 else "40"
        result = analyze.summary(read(a + b))
        self.assertIn("B−A -16.7%p", result)
        self.assertIn("시간 중앙값 +15초 (5쌍)", result)
        self.assertIn("증가 0명 · 같음 1명 · 감소 1명", result)

    def test_quit_and_timeouts(self):
        rows = complete()
        for index, status in enumerate(["timeout", "tech", "skip", "quit", "unused", "unused"]):
            rows[index].update(status=status, action="", basis="")
            if status == "unused":
                rows[index].update(help="", seconds="", friction="")
            if status == "timeout":
                rows[index]["seconds"] = "180"
        text = analyze.summary(read(rows))
        self.assertIn("시작 4건 · 중단 후 미실시 2건", text)
        self.assertIn("주 분석 · 여섯 과제를 시작한 사람 · 미측정", text)
        self.assertIn("중단 1명", text)
        self.assertIn("B 0/3", text)
        self.assertIn("timeout 1건", text)
        rows[5]["status"] = "quit"
        with self.assertRaises(ValueError):
            read(rows)

    def test_withdrawal_between_tasks(self):
        rows = complete()[:3] + list(analyze.plan("P001", "AX"))[3:]
        for index in range(3, 6):
            rows[index]["status"] = "withdraw" if index == 3 else "unused"
        text = analyze.summary(read(rows))
        self.assertIn("시작 3건 · 중단 후 미실시 3건", text)
        self.assertIn("중단 1명", text)
        self.assertIn("B 문자별 확인 · 시작 과제 기준\n독립 성공 미측정", text)

    def test_incomplete_or_duplicate_records_rejected(self):
        for rows in [complete()[:5], complete() * 2]:
            with self.assertRaises(ValueError):
                read(rows)
        for key, value in [("position", "7"), ("card", "Y1"), ("status", ""),
                           ("status", "unused"), ("slot", "real name"), ("help", "yes"),
                           ("friction", "private text"), ("seconds", "-4"), ("seconds", "181")]:
            rows = complete()
            rows[1][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError) as caught:
                read(rows)
            if key in ("friction", "slot"):
                self.assertNotIn(value, str(caught.exception))

    def test_no_extra_columns(self):
        with self.assertRaises(ValueError):
            analyze.observations(io.StringIO(",".join(analyze.FIELDS + ["phone"]) + "\n"))


if __name__ == "__main__":
    unittest.main()
