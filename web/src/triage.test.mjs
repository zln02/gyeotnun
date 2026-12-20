import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectMessage, adviceFor } from "./triage.js";
test("정해진 항목만 반환하고 원문과 식별 정보를 남기지 않는다", () => {
  const r = inspectMessage("두더지 모임 새 번호로 연락해 주세요. 010-0000-0000 https://hidden.invalid");
  assert(r.signals.includes("contact"));
  assert.deepEqual(Object.keys(r).sort(), ["advice", "context", "signals", "topic", "version"]);
  assert.doesNotMatch(JSON.stringify(r), /두더지|010|hidden|0000/);
  assert.match(r.advice.step, /전에 저장/);
});
test("빈 값, 긴 값, 잘못된 선택을 거절한다", () => {
  for (const t of [null, " ", 123, "가".repeat(1501), "…"])
    assert.equal(inspectMessage(t).error, "invalid_input");
  assert.throws(() => adviceFor("__proto__"), RangeError);
});
test("이미 조치했거나 불명확할 때 직접 전화 유도보다 다른 기기 사용을 우선한다", () => {
  for (const stage of ["unsure", "yes"]) {
    const r = adviceFor("contact", stage);
    assert.equal(r.ask, undefined);
    assert.match(r.step, /다른 전화기/);
  }
});
