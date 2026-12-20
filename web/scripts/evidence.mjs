// Generate a static, inspectable report. No visitor data or arbitrary submitted text.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const base = new URL("../eval/", import.meta.url);
const read = (file) => readFileSync(new URL(file, base));
const data = (file) => JSON.parse(read(file + ".json"));
const hash = (file) => createHash("sha256").update(read(file)).digest("hex");
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const names = {
  routine: "안내",
  request: "요청",
  unclear: "판단 보류",
  app: "설치·제어",
  money: "돈",
  link: "주소",
  contact: "연락처 변경",
  urgent: "재촉",
  secret: "정보 요구",
};
const cues = (a) => (a.length ? a.map((x) => names[x]).join(" · ") : "단서 없음");
const same = (a, b) => a.slice().sort().join() === b.slice().sort().join();
const normalize = (t) => t.normalize("NFC").replace(/\s/g, "");
export function report(font) {
  const replay = data("closed-replay"),
    newPhotos = data("closed-img-replay");
  const cases = data("closed"),
    initial = data("closed-before"),
    current = data("closed-first"),
    oldPhotos = data("closed-img-before"),
    photos = data("closed-img-first");
  const n = cases.length;
  for (const d of [initial, current, oldPhotos, photos, replay, newPhotos]) {
    assert.equal(d.dataset ?? d.data, hash("closed.json"));
    assert.equal(d.total, n);
  }
  assert.equal(photos.source, current.implementation);
  assert.equal(newPhotos.source, replay.implementation);
  const rows = cases
    .map((row, i) => {
      const { id, sourceUrl, text, expected, context } = row;
      assert.equal(new URL(sourceUrl).protocol, "https:");
      const miss = current.missed.find((x) => x.id === id);
      const direct = miss
        ? { signals: miss.signals, context: miss.observed }
        : { signals: expected, context };
      const retry = replay.missed.find((x) => x.id === id);
      assert.equal(newPhotos.results[i].id, id);
      const photo = photos.results[i],
        fromPhoto = { signals: photo.flags, context: photo.context };
      assert.equal(photo.id, id);
      assert.equal(photo.exact, normalize(photo.read) === normalize(text));
      assert.equal(photo.correct, !!photo.read && same(photo.flags, expected));
      const bad = [];
      if (!same(expected, direct.signals)) bad.push("문자 단서");
      if (direct.context !== context) bad.push("문맥");
      if (!photo.exact) bad.push("글자");
      if (!photo.correct) bad.push("사진 단서");
      if (fromPhoto.context !== context) bad.push("사진 문맥");
      return `<details><summary><span class="mark ${bad.length ? "bad" : ""}">${bad.length ? bad.join(" · ") + " 차이" : "모두 일치"}</span><strong>${esc(text)}</strong></summary>
  <div class="info"><p><b>평가 기준</b>　${cues(expected)} / ${names[context]}</p><p>${esc(row.why)}</p>
  <p><b>직접 입력</b>　${cues(direct.signals)} / ${names[direct.context]}</p>
  <p><b>말풍선에서 읽은 글</b></p><blockquote>${esc(photo.read || "읽지 못함")}</blockquote>
  <p><b>사진 결과</b>　${cues(fromPhoto.signals)} / ${names[fromPhoto.context]}</p>
  <p><b>수정 후 재검사</b>　문자 ${cues(retry?.signals ?? expected)} / ${names[retry?.observed ?? context]} · 사진 ${cues(newPhotos.results[i].flags)} / ${names[newPhotos.results[i].context]}</p>
  <a rel="noreferrer" href="${esc(sourceUrl)}">${esc(row.sourceTitle)} ↗</a></div></details>`;
    })
    .join("\n");
  const metric = (label, before, after) =>
    `<div>${label}<b>${after} / ${n}</b><small>이전 ${before} / ${n}</small></div>`;
  const { tp, fp, fn } = current.signals.contact;
  writeFileSync(
    new URL("../dist/evidence.html", import.meta.url),
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>곁눈 · 공개 사례 검증 기록</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
 <link rel="icon" href="eyes.svg"><link rel="stylesheet" href="evidence.css"><style>@font-face{font-family:GN;src:url("${font}") format("woff2");font-weight:100 950;font-display:swap}</style><script defer src="evidence.js"></script></head>
 <body><header><a href="./"><img src="eyes.svg" alt="">곁눈</a><a href="showcase.html">서비스 소개 ↗</a></header>
 <main><p class="eyebrow">공개 사례 검증 기록　/　2026.12</p><h1>새 번호로 답하라는 말,<br>어디까지 찾았을까요?</h1>
 <p>공개 자료를 한국어로 다시 쓴 ${n}건을 규칙 수정 후 처음 검사했습니다. 같은 문장을 직접 입력하고 밝은색과 어두운색 말풍선 이미지로도 읽혔습니다.</p>
 <div class="metrics">${metric("입력한 문자의 단서", initial.sets, current.sets)}${metric("사진의 글자 일치", oldPhotos.exact, photos.exact)}${metric("사진에서 찾은 단서", oldPhotos.correct, photos.correct)}</div>
 <p>직접 입력한 연락처 변경 요청 ${tp + fn}건 중 ${tp}건을 찾았고 ${fp}건을 잘못 짚었습니다. 요청·안내·판단 보류를 구별한 결과는 ${current.contexts}건에서 맞았습니다.</p>
 <p>단서는 종류가 전부 같아야 맞은 것으로 셉니다. 글자는 공백만 빼고 문장부호까지 비교합니다. 이전 버전은 bd8dc3e입니다. 실제 수신함이나 카메라 사진이 아니며 사기 탐지율, 어르신의 이용 성공률, 피해 감소 효과는 알 수 없습니다.</p>
 <h2>수정 후 같은 자료를 다시 확인했습니다</h2>
 <p>‘지금 번호로 저장’이라는 말과 말풍선에서 두 줄로 나뉜 요청을 보완했습니다. 같은 문자 ${n}건에서 단서는 ${replay.sets}건, 문맥은 ${replay.contexts}건이 맞았습니다. 같은 말풍선 사진에서는 글자가 ${newPhotos.exact}장, 단서가 ${newPhotos.correct}장에서 일치했습니다. 오류를 보고 고친 뒤의 결과입니다. 새 문자에 대한 성능은 이후 자료로 다시 확인해야 합니다.</p>
 <h2>첫 시험에서 무엇이 달랐나요?</h2><p>문장을 누르면 판독한 글과 출처가 나옵니다. 아래 문장은 시험용입니다.</p>
 <div class="filter"><label><input type="checkbox" id="miss">차이가 있는 사례만</label><output aria-live="polite"></output></div>${rows}</main>
 <footer><a href="https://github.com/zln02/gyeotnun/tree/main/web/eval">자료와 재현 방법 ↗</a>　·　<a href="./">곁눈 사용하기</a></footer></body></html>`,
  );
}
