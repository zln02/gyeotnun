# 곁눈을 휴대폰에서 쓰기

[바로 실행](https://zln02.github.io/gyeotnun/) · [화면 둘러보기](https://zln02.github.io/gyeotnun/showcase.html) · [이전 팀 예시](https://zln02.github.io/gyeotnun/?legacy=1)

첫 화면에서 ‘문자 입력 없이 상황 고르기’와 ‘새 번호로 연락하래요’를 차례로 누르면 원래 저장한 연락처에 확인할 방법이 보인다. 문자를 붙여넣거나 화면 사진에서 글을 읽을 수도 있다. 사진을 사용했다면 원본과 글자를 대조한다. ‘문자 확인하기’를 누른 뒤 다른 단서가 보이면 ‘다른 단서 직접 고르기’를 사용한다. 선택한 단서에 따라 조언이 바뀐다. 돈이나 정보를 보냈는지, 앱 설치나 원격 제어를 허용했는지는 자동 결과와 별도로 묻는다.

## 기기와 데이터

- 홈 화면에 추가하는 순서는 [iPhone의 Safari 안내](https://support.apple.com/ko-kr/guide/iphone/iphea86e5236/27/ios/27)와 [Android의 Chrome 안내](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=ko_US)를 참고했다. 기기에 따라 메뉴가 다르다. 인터넷에 연결해 첫 화면을 연 뒤 앱 아래 ‘홈 화면에 추가’에서 준비 상태를 확인한다.
- [React 화면](../web/src/reader.jsx)에서 입력한 내용을 [한국어 규칙](../web/src/signals.js)과 대조한다. 사진은 [별도 작업 스레드](../web/src/photo.js)에서 한국어 PP-OCRv5로 읽고 필요시 Tesseract.js를 사용하며 판독 후 수정할 수 있다. [사진 처리 범위](../web/docs-ocr.md)와 [검증 자료](../web/eval/)를 공개한다.
- 글이나 사진을 분석 서버로 보내지 않는다. 사이트를 여는 요청과 글꼴·도구 다운로드에는 웹 호스팅이 사용된다. 설치 파일은 [명시한 경로에 한해](../web/scripts/prepare-pwa.mjs) 브라우저에 저장한다. 처음 사진을 읽을 때 약 25MB가 필요하다. 보조 인식기로 전환하면 약 9MB가 추가될 수 있다. 저장소가 비워졌거나 기기와 브라우저가 달라지면 다시 내려받아야 한다.
- [선택 기록](../web/src/records.js)은 기본적으로 꺼져 있다. 허용하면 해당 브라우저의 저장소에 날짜·선택한 분류·행동만 최대 20건 남는다. 같은 출처의 다른 페이지와 저장 공간이 공유된다. ‘확인 기록’에서 지울 수 있다. 공용 기기에서는 저장하지 않는다. 원문은 작업 도중 메모리에 남아 있으므로 완료하거나 ‘지우기’를 누른다. 원문 전체의 개인정보가 자동으로 가려진다고 가정하지 않는다.
- 공식 안내는 이용자가 직접 열 때만 이동한다. [보호나라 확인서비스](https://www.boho.or.kr/kr/subPage.do?menuNo=205116)로 문자를 자동 전송하지 않는다. [한국인터넷진흥원](https://www.kisa.or.kr/1020601)과 [경찰청](https://www.police.go.kr/user/bbs/BD_selectBbs.do?q_bbsCode=1007&q_bbscttSn=20251229171049555)의 신고·상담 정보를 구분했다. 악성 앱이 의심되는 경우 다른 기기로 신고하라는 [경찰 안내](https://www.yeonsu.go.kr/UpFiles/board_1/%5B%EB%B6%99%EC%9E%84%5D_%E2%98%85%EC%A7%80%EC%97%AD%EC%82%AC%ED%9A%8C_%EA%B2%BD%EC%B0%B0%ED%99%9C%EB%8F%99_FAQ_100%EC%84%A0%28%EC%B5%9C%EC%A2%85%29.pdf#page=77)를 결과 화면까지 유지한다.

## 어떤 화면을 왜 바꿨나

| 위치 | 문제 | 참고 기준 | 바꾼 동작 |
|---|---|---|---|
| 첫 화면 | 고정 예시만 제공해 본인 문자로 확인하기 어려웠다 | [보호나라](https://www.boho.or.kr/kr/subPage.do?menuNo=205116) · [토스의 문장 원칙](https://toss.tech/article/8-writing-principles-of-toss) | 입력칸을 먼저 보여 주고 붙여넣기와 사진을 나란히 놓았다. 예시는 별도로 분리했다. |
| 확인 | 기계의 해석이 틀려도 수정할 길이 없었다 | [GOV.UK 질문](https://design-system.service.gov.uk/patterns/question-pages/) · [검토와 수정](https://design-system.service.gov.uk/patterns/check-answers/) | 단서, 원문 수정, 사용자가 직접 고른 단서를 구분한다. 도움 안내는 이미 취한 행동을 기준으로 한다. |
| 이동 | 화면마다 주요 기능을 다시 찾게 된다 | [Apple 탭 구조](https://developer.apple.com/design/human-interface-guidelines/tab-bars) | 문자·연습·기록 세 곳을 유지한다. 긴급 도움은 별도로 표시한다. |
| 읽기 | 글자를 키우면 제목과 그림, 버튼이 겹칠 수 있다 | [W3C 확대](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html) · [터치 영역](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) | 큰 글씨, 고대비 초점 표시, 좁은 영역의 세로 배치, 축소 동작 설정과 어두운 화면을 지원한다. |
| 연습 | 오답에 붙은 체크를 정답으로 오해할 수 있다 | [사용자 검증 과제](validation/) | 내 선택과 권장 행동을 나눴다. 연습 결과에는 실제 전화 버튼과 기록 저장을 제공하지 않는다. |

## 재현

[빌드](../README.md#빠르게-돌려보기) 후 `web`에서 아래를 실행한다. 브라우저 검사는 Chrome과 Playwright가 필요하다. 같은 환경을 만들 때만 아래의 검사 도구를 설치한다.

```bash
npm test
npm run evaluate:final
npm install --no-save --package-lock=false playwright@1.62.1
npm run test:ui
```

[브라우저 검사](../web/scripts/check-reader.mjs)는 합성 사진 한 장, 클립보드 오류, 단서 직접 선택, 전화번호의 연결 대상, 기록 저장과 삭제, 연습, 오프라인에서 다시 열기, 예전 팀 화면을 검사한다. 전화 연결과 외부 사이트 이동은 실행하지 않는다. 화면 10개 상태와 너비 13개를 조합한 130회에 대해 가로 넘침 및 표시된 활성 버튼·링크·요약의 크기를 검사한다. 화면을 저장하려면 GYEOTNUN_SCREENSHOTS 환경 변수에 출력 폴더를 지정한다.

PC의 Chrome 자동 검사 범위다. 실제 iPhone·Android에서의 홈 화면 설치, 보조 기기와 화면 낭독, 다양한 실사진의 인식률, 실제 피해 예방은 별도의 검증이 필요하다. [인터넷 원문 연구](validation/online-evidence.md)와 [사례별 검증](../web/eval/)을 사용한다. [가상 과제와 관찰표](validation/)는 선택 자료다.

기존 팀 API와 `?legacy=1`에서 사용하는 팀 화면을 보존했다. [서버 경고 집계](../api/quality_replay/)는 합성 요청을 이용한 별도 Python 실험이며 공개 웹앱에는 연결하지 않았다.

## 정적 게시

기본 브랜치에는 소스, `gh-pages` 브랜치 루트에는 `web/dist` 안의 빌드 결과만 둔다. 기본 브랜치의 커밋만으로 게시 여부를 판단하지 않는다. 기존 게시 커밋을 기준으로 `npm run build:local` 결과를 대조한다. `.nojekyll`, 기존 영상·자막, OCR 고지, 웹앱 설치 파일을 포함해 게시하고 `npm run test:ui -- --published`로 공개 주소의 텍스트·사진·오프라인·기존 영상 동작을 확인한다. 이 검사는 외부 기관 링크를 열거나 전화를 걸지 않는다.
