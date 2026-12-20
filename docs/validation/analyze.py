"""Anonymous paired task analysis. No network or participant text fields."""
import argparse
import csv
from collections import Counter, defaultdict
from pathlib import Path
import re
from statistics import median
import sys


# X/Y are equivalent forms. Each card type moves between the two periods.
# A is the fixed example. B is the local assistant. No inference from app logs.
SLOTS = {
    "AX": ("X2 X1 X3", "Y3 Y2 Y1"),
    "BX": ("X2 X1 X3", "Y3 Y2 Y1"),
    "AY": ("Y3 Y2 Y1", "X2 X1 X3"),
    "BY": ("Y3 Y2 Y1", "X2 X1 X3"),
}
FIELDS = "slot,sequence,position,card,status,action,basis,help,seconds,friction".split(",")
TYPES = {"1": "위험", "2": "일반", "3": "모호"}
CRITERIA = {
    "1": ({"stop", "check"}, "request"),
    "2": ({"routine", "check"}, "match"),
    "3": ({"check"}, "missing"),
}
UNSTARTED = {"withdraw", "unused"}
STATUS = {"done", "skip", "timeout", "tech", "quit"} | UNSTARTED
ACTIONS = {"stop", "check", "routine", "block", "unsafe", "unsure", "other"}
BASIS = {"request", "match", "missing", "other", "none"}
FRICTION = {"none", "read", "start", "clue", "question", "choice", "other"}
LIMIT = 180


def plan(slot, seq):
    cards = " ".join(SLOTS[seq]).split()
    for pos, card in enumerate(cards, 1):
        row = dict.fromkeys(FIELDS, "")
        row.update(slot=slot, sequence=seq, position=str(pos), card=card)
        yield row


def write_template(output):
    writer = csv.DictWriter(output, fieldnames=FIELDS, lineterminator="\n")
    writer.writeheader()
    for i, seq in enumerate(SLOTS, 1):
        writer.writerows(plan(f"P{i:03}", seq))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate_observation(row, line, dropped):
    def check(condition, detail):
        require(condition, f"{line}행 {detail}")

    status = row["status"]
    check(status in STATUS, "status 누락 또는 허용하지 않은 코드")
    check((status == "unused") == dropped, "quit 또는 withdraw 뒤에는 unused만 허용")
    if status in UNSTARTED:
        check(row["position"] != "1", "시험 시작 전 철회는 기록하지 않습니다")
        check(not any(row[k] for k in FIELDS[5:]), "미실시 항목은 비워 두세요")
        return
    check(row["help"] in {"0", "1"}, "help는 0 또는 1")
    check(row["friction"] in FRICTION, "friction 코드 확인")
    check(re.fullmatch(r"[0-9]{1,3}", row["seconds"]), "seconds는 정수")
    elapsed = int(row["seconds"])
    check(0 <= elapsed <= LIMIT, "측정 시간 범위 확인")
    if status == "timeout":
        check(elapsed == LIMIT, "제한 시간 불일치")
    if status == "done":
        check(row["action"] in ACTIONS and row["basis"] in BASIS, "행동과 근거 코드 확인")
    else:
        check(not row["action"] and not row["basis"], "답변 미완료 시 행동과 근거 란은 공백")


def observations(stream):
    reader = csv.DictReader(stream, strict=True)
    require(reader.fieldnames == FIELDS, "CSV 헤더 확인. 임의 열을 추가할 수 없습니다")
    by_id = defaultdict(dict)
    for row in reader:
        line = reader.line_num
        require(None not in row and None not in row.values(), f"{line}행 열 개수 확인")
        require(re.fullmatch(r"P[0-9]{3}", row["slot"]), f"{line}행 무기명 배정번호 확인")
        require(row["sequence"] in SLOTS, f"{line}행 배정 순서 확인")
        require(row["position"] in set("123456"), f"{line}행 과제 순번 확인")
        group = by_id[row["slot"]]
        require(row["position"] not in group, f"{line}행 배정번호와 과제 순번 중복")
        group[row["position"]] = (line, row)

    people = []
    for group in by_id.values():
        require(len(group) == 6, "한 배정번호에 과제 여섯 줄이 필요합니다")
        start = group["1"][1]
        seq = start["sequence"]
        blank = all(not any(row[k] for k in FIELDS[4:]) for _, row in group.values())
        dropped = False
        rows = []
        for expected in plan(start["slot"], seq):
            line, row = group[expected["position"]]
            require(row["sequence"] == seq and row["card"] == expected["card"],
                    f"{line}행 카드와 배정 순서 불일치")
            if blank:
                continue
            validate_observation(row, line, dropped)
            dropped = dropped or row["status"] in {"quit", "withdraw"}
            arm = seq[0] if int(row["position"]) <= 3 else ("A" if seq[0] == "B" else "B")
            kind = row["card"][-1]
            actions, basis = CRITERIA[kind]
            correct = (row["status"] == "done" and row["action"] in actions
                       and row["basis"] == basis)
            rows.append(dict(row, arm=arm, kind=kind, success=correct and row["help"] == "0",
                             aided=correct and row["help"] == "1"))
        if not blank:
            people.append(rows)
    return people


def rate(n, total):
    return f"{n}/{total} ({n/total:.1%})" if total else "미측정"


def counts(rows):
    return sum(r["success"] for r in rows)


def summary(people):
    if not people:
        return "미측정 · 입력한 관찰 기록이 없습니다."
    all_rows = [r for person in people for r in person]
    started = [r for r in all_rows if r["status"] not in UNSTARTED]
    paired = [p for p in people if not any(r["status"] in UNSTARTED for r in p)]
    # A participant withdrawing during the sixth task still has six started tasks.
    quit_n = sum(r["status"] in {"quit", "withdraw"} for r in all_rows)
    lines = [
        "합성 문자 과제 관찰 · 자기 판단과 다음 행동에 관한 설명",
        f"시작 {len(people)}명 · 여섯 과제 모두 시작 {len(paired)}명 · 중단 {quit_n}명",
        f"배정 {len(all_rows)}건 · 시작 {len(started)}건 · 중단 후 미실시 {len(all_rows)-len(started)}건",
        "배정 순서별 시작 인원 " + ", ".join(
            f"{s} {sum(p[0]['sequence']==s for p in people)}명" for s in SLOTS),
        "독립 성공은 도움 없이 상황에 맞는 행동과 근거를 함께 설명한 경우입니다.",
    ]
    if any(not any(p[0]["sequence"] == s for p in people) for s in SLOTS):
        lines.append("주의 · 일부 배정 순서의 관찰이 비어 있습니다.")
    for arm, name in (("A", "고정 예시"), ("B", "문자별 확인")):
        rows = [r for r in started if r["arm"] == arm]
        total = len(rows)
        lines += [
            f"\n{arm} {name} · 시작 과제 기준",
            f"독립 성공 {rate(counts(rows),total)} · 도움 후 성공 {rate(sum(r['aided'] for r in rows),total)}",
            f"도움 받음 {rate(sum(r['help']=='1' for r in rows),total)} · "
            f"답변 보류 {rate(sum(r['action']=='unsure' for r in rows),total)}",
        ]
        for kind, title in TYPES.items():
            sample = [r for r in rows if r["kind"] == kind]
            lines.append(f"  {title} 독립 성공 {rate(counts(sample),len(sample))}")
        concerning = [r for r in rows if r["kind"] != "2"]
        routine = [r for r in rows if r["kind"] == "2"]
        lines += [
            "  전체 위험 행동 응답 " + rate(sum(r["action"] == "unsafe" for r in rows), total),
            "  위험·모호 문자에 대응해 위험 행동을 말함 " +
            rate(sum(r["action"] == "unsafe" for r in concerning), len(concerning)),
            "  일반 안내를 곧바로 사기로 단정해 차단 " +
            rate(sum(r["action"] == "block" for r in routine), len(routine)),
            "  과제 상태 " + ", ".join(f"{s} {sum(r['status']==s for r in rows)}건"
                                 for s in ("done", "skip", "timeout", "tech", "quit")),
        ]
        friction = Counter(r["friction"] for r in rows if r["friction"] != "none")
        lines.append("  첫 막힘 " + (", ".join(f"{k} {n}건" for k, n in sorted(friction.items()))
                                  or ("없음" if rows else "미측정")))

    def difference(label, group):
        if not group:
            return label + " · 미측정"
        n = len(group) * 3
        a, b = (sum(r["success"] for p in group for r in p if r["arm"] == arm) for arm in "AB")
        return f"{label} {len(group)}명 · A {rate(a,n)} · B {rate(b,n)} · B−A {(b-a)/n*100:+.1f}%p"

    lines += ["\n개인 내 비교 · 각 사람에게 같은 가중치를 줍니다.",
              difference("주 분석 · 여섯 과제를 시작한 사람", paired),
              difference("참고 · 미실시를 양쪽 모두 실패 처리", people)]
    if paired:
        for first in "AB":
            lines.append(difference(f"{first} 먼저", [p for p in paired if p[0]["sequence"][0] == first]))
        shifts = []
        elapsed = []
        for person in paired:
            success = {arm: counts([r for r in person if r["arm"] == arm]) for arm in "AB"}
            shifts.append(success["B"] - success["A"])
            for kind in TYPES:
                both = {r["arm"]: int(r["seconds"]) for r in person
                        if r["kind"] == kind and r["success"]}
                if len(both) == 2:
                    elapsed.append(both["B"] - both["A"])
        lines.append(f"개인별 독립 성공 건수 · 증가 {sum(n>0 for n in shifts)}명 · "
                     f"같음 {shifts.count(0)}명 · 감소 {sum(n<0 for n in shifts)}명")
        lines.append("양쪽 독립 성공 과제의 B−A 시간 중앙값 " +
                     (f"{median(elapsed):+g}초 ({len(elapsed)}쌍)" if elapsed else "미측정"))
    lines.append("이 비교에는 도구의 기능 차이와 연습 효과가 섞입니다. 피해 예방·진위 판정·장기 학습 효과는 미측정입니다.")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", nargs="?", type=Path, help="비공개 관찰 기록 CSV")
    parser.add_argument("--template", action="store_true", help="빈 배정표를 표준 출력에 작성")
    args = parser.parse_args()
    if bool(args.file) == args.template:
        parser.error("CSV 파일 또는 --template 중 하나가 필요합니다")
    if args.template:
        write_template(sys.stdout)
        return
    try:
        with args.file.open(encoding="utf-8-sig", newline="") as source:
            print(summary(observations(source)))
    except (OSError, UnicodeError, csv.Error):
        parser.error("파일을 읽지 못했습니다. UTF-8 CSV인지 확인하세요")
    except ValueError as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
