import assert from "node:assert/strict";
import test from "node:test";
import { assess } from "./signals.js";

// Synthetic development examples. These are regression checks only.
const cases = [
  ["새 앱을 설치해 주세요. https://exercise.invalid", "request", ["app", "link"]],
  ["설치가 필요해요.", "request", ["app"]],
  ["연습 기기에 팝업 프로그램을 깔라고 합니다.", "request", ["app"]],
  ["설치해 달라는 부탁이 왔습니다.", "request", ["app"]],
  ["놀이 앱을 다운받으세요.", "request", ["app"]],
  ["놀이 앱을 받아 설치해 주세요.", "request", ["app"]],
  ["연습 화면 공유 기능을 켜 주세요.", "request", ["app"]],
  ["연습 기기에서 화면을 공유해 주세요.", "request", ["app"]],
  ["연습용으로 원격 제어를 허용해 주세요.", "request", ["app"]],
  ["연습 기기를 원격으로 조작할 수 있게 해 주세요.", "request", ["app"]],
  ["연습 기기의 제어권을 넘겨 달라는 요청입니다.", "request", ["app"]],
  ["앱 설치가 완료되면 안내판을 열어주세요.", "request", ["app"]],
  ["학습 앱을 설치한 후 설문에 응답해 주세요.", "request", ["app"]],
  ["다른 프로그램 설치를 요청하지 않습니다. 연습 화면을 공유해주세요.", "request", ["app"]],
  ["원격 제어가 필요 없어요. 대신에 실습 프로그램을 깔아 주세요.", "request", ["app"]],
  ["놀이 앱을 깔아", "request", ["app"]],
  ["설 치 해 주 세 요.", "request", ["app"]],
  ["원격제어를 허용하지 마세요. 연습 앱을 설치해 주세요.", "request", ["app"]],
  ["설치된 학습 앱에서 차례를 골라 주세요.", "request", []],
  ["프로그램 설치 안내를 읽어 주세요.", "request", []],
  ["지난번에 설치한 앱을 열어 주세요.", "request", []],
  ["연습용 조명을 설치해 주세요.", "request", []],
  ["비품 설치를 요청합니다.", "request", []],
  ["캠프 자료 PDF를 내려받아 보세요.", "request", []],
  ["지난 학기에 설치한 프로그램을 열어 주세요.", "request", []],
  ["설치되어 있는 놀이 앱으로 접속하세요.", "request", []],
  ["수업 자료를 다운로드해 주세요.", "request", []],
  ["앱을 설치하지 말고 그림책을 읽어 보세요.", "request", []],
  ["앱 내려받기가 끝났어요.", "routine", []],
  ["원격 연결을 허용한 이력이 없습니다.", "routine", []],
  ["원격 지원 서비스의 연결이 종료됐습니다.", "routine", []],
  ["원격 제어 권한을 해제했습니다.", "routine", []],
  ["휴대전화 화면 공유 기능은 꺼져 있습니다.", "routine", []],
  ["설치 방법을 소개하는 이용 안내입니다.", "routine", []],
  ["앱을 깔아 두실 필요는 없습니다.", "routine", []],
  ["설치하지 않으셔도 됩니다.", "routine", []],
  ["공유 화면을 종료하였습니다.", "routine", []],
  ["프로그램 설치가 취소됐어요.", "routine", []],
  ["파일 다운로드 기록은 비어 있습니다.", "routine", []],
  ["새 앱을 깔지 마십시오.", "routine", []],
  ["앱 설치를 요구하는 문자를 조심하세요.", "routine", []],
  ["공용 단말기에 앱 설치가 끝나지 않았습니다.", "routine", []],
  ["원격 조작을 허용하지 마세요.", "routine", []],
  ["원격 접속이 종료됐습니다.", "routine", []],
  ["원격 지원 신청이 승인되었습니다.", "routine", []],
  ["화면 공유 요청이 취소됐습니다.", "routine", []],
  ["프로그램 설치 요청이 거절되었습니다.", "routine", []],
  ["원격 지원을 받지 마세요.", "routine", []],
  ["프로그램 설치가 필요하지 않습니다.", "routine", []],
  ["연습 앱 설치를 마치셨습니다.", "routine", []],
  ["화면 공유를 허용하셨습니다.", "routine", []],
  ["연습 프로그램을 설치해 봤습니다.", "routine", []],
  ["화면 공유", "unclear", []],
  ["설치 여부", "unclear", []],
  ["원격 지원", "unclear", []],
  ["교육 앱 설치", "unclear", []],
  ["원격 접속", "unclear", []],
];

for (const [message, context, signals] of cases) {
  test(`${context} / ${signals.join("+") || "no cue"} — ${message}`, () => {
    const actual = assess(message);
    assert.equal(actual.context, context);
    assert.deepEqual(actual.signals, signals);
    assert.equal(actual.topic, signals[0] ?? context);
  });
}
