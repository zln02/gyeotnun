import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX, validInput, excerpt, assess } from "./signals.js";
import { examples } from "./guidance.js";
import { remember, clearRecords, records } from "./records.js";
test("입력 안내와 처리 한도", () => {
  assert.equal(validInput("가".repeat(MAX)), "");
  for (const invalid of ["   ", "!!!!", "\u200B", "가".repeat(MAX + 1)]) assert.ok(validInput(invalid));
});
test("연습 예시 네 종류에서 단서를 구분한다", () => {
  assert.deepEqual(
    examples.map((x) => assess(x[2]).topic),
    ["link", "contact", "app", "routine"],
  );
});
test("보이는 주소를 열지 않고 숫자와 주소를 가린다", () => {
  const val = "메일 test@demo.invalid / https://가상.invalid １２３４-５６７８";
  assert(!excerpt(val).includes("1234"));
  assert(!excerpt(val).includes("test@"));
  assert(!excerpt(val).includes("https:"));
  assert.equal(excerpt("문자 https://parcel.invalid에서 확인"), "문자 [웹 주소]에서 확인");
});
test("복합 요청과 완료 안내", () => {
  assert.deepEqual(assess("인증번호를 알려 주세요. 지금 돈을 보내 주세요.").signals, [
    "secret",
    "money",
    "urgent",
  ]);
  assert.deepEqual(assess("예약이 완료되었습니다. 계좌로 돈을 보내지 마세요.").signals, []);
  assert.deepEqual(assess("돈을 보내지 마시고 인증번호를 회신해 주세요.").signals, ["secret"]);
  assert.equal(assess("…").topic, "unclear");
});
test("저장값 검증, 20건 제한, 선택 삭제", () => {
  const db = new Map();
  globalThis.localStorage = {
    getItem: (k) => db.get(k),
    setItem: (k, v) => db.set(k, v),
    removeItem: (k) => db.delete(k),
  };
  try {
    assert(!remember("constructor", "app"));
    assert(!remember("direct", "원문"));
    for (let n = 0; n < 28; n++) assert(remember("direct", "link"));
    assert.equal(records().length, 20);
    assert.deepEqual(Object.keys(records()[0]).sort(), ["action", "day", "topic"]);
    db.set("gn.decisions.v1", "[{invalid");
    assert.equal(records(), null);
    db.set("other", "ok");
    assert(clearRecords());
    assert.deepEqual(records(), []);
    assert.equal(db.get("other"), "ok");
  } finally {
    delete globalThis.localStorage;
  }
});
test("저장소가 차단돼도 확인 가능", () => {
  assert.equal(records(), null);
  assert.equal(remember("direct", "link"), false);
  assert.equal(clearRecords(), false);
});
