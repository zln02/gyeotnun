// This is a reading aid. A missing cue never means that a message is authentic.
// Match small clauses independently so that a warning does not hide a later request.
export const MAX = 1500;
const url =
  /(?:\b(?:https?|hxxps?):\/\/|www\.|(?:[a-z0-9-]{1,63}\.)+(?:invalid|example|test|com|net|org|kr|co|me|ly|io|app|link|xyz|info|shop|site|online|cc|top|to|click|biz|dev|ai|page|gl)\b)[^\s<>"'‘’가-힣]*/iu;
const rules = {
  secret:
    /(?:인증(?:번호|코드|문자|숫자|키)|비밀(?:번호|키)|비번|보안(?:카드|코드|번호)|신분증|주민(?:등록)?번호|주민증|면허증|여권|계좌정보|카드(?:번호|정보|사진)|통장사본|otp|cvc|개인정보).{0,21}?(?:입력|회신|전달|보내|보내기|보내달|보내줘|보내세|송부|제출|제공|공유|전송|답장|알려|요청|요구|첨부|적어|기입|촬영|올려|불러|말해|등록|찍어)/iu,
  money:
    /(?:송금|이체|입금|결제|지불|납부|선납|납입|대납|충전|정산|구매)(?:(?:을|를|해|하|해줄|하여|해줄것을|해달라|부탁|바라|진행|필요|요청|요구|유도|완료해|독촉|해서|하도록|하는|바람|하란|마쳐|해줘|하세요|바랍니다|요망|하라|해야|지시|좀|부터|먼저|바래|촉구))|(?:돈|대금|계좌|비용|수수료|금액|만원|천원|원만|원씩|상품권|현금|잔액|회비|교통비|배송비|보증금|대신|소액).{0,16}?(?:송금|이체|입금|결제|지불|납부|보내|부쳐|빌려|바꿔|넣어|충전|구매|사다)|(?:바로|즉시|당장|지금|까지|안에|오늘|우선|먼저|빨리|급히|대신|긴급).{0,8}?(?:입금|송금|이체|결제|납부)/u,
  contact:
    /(?:새(?:로운)?(?:휴대폰|전화|연락처|번호|핸드폰|메신저|계정|채팅|카톡|대화방)|다른(?:전화|번호|연락처|대화|채팅|메신저|앱|계정)|바뀐|변경된|아래(?:의)?(?:전화|번호|연락처)|별도|개인톡|오픈채팅|이번호|메신저|카톡|카카오톡|채팅방|텔레그램|낯선번호|모르는번호|문자속번호|새로알려).{0,24}?(?:전화|연락|통화|문자|답장|회신|옮|이동|추가|말을걸|대화|바꿔|들어|보내|요청|요구|접속|초대|연결|이용)/u,
  urgent:
    /(?:지금(?:즉시|바로|당장|만|곧)?|즉시|당장|급히|급하게|곧바로|빨리|서둘|서두르|지체없이|긴급|급해|오늘(?:중|내|안에|까지|만|마감)|금일(?:중|내|까지)|마감(?:이)?임박|곧마감|마감직전|기한임박|남지않|시간이없|(?:\d+|몇|십|오|한|두)(?:분|시간)(?:이?내|안에|밖에|후면|후정지|남았|안으로|이?지나면)|오늘.{1,6}시까지|늦으면|안하면.{0,5}(?:정지|취소|차단|불이익))/u,
};

// An app mention may describe an already installed tool, a warning, or a
// separate request. Scope the predicate to each mention before scanning
// for action words ("설치된 앱에서 확인" is not installation).
const appCue =
  /원격(?:으로)?(?:접속|지원|제어|조종|연결|조작|관리)|원격으로.{0,8}?(?:제어|조작|다루|연결)|화면[을를]?공유|제어권|재?설치|다운로드|다운받|내려받|깔(?:아|라|면|고|지|았|으|자)/gu;
const appObject =
  /앱|어플(?:리케이션)?|애플리케이션|프로그램|소프트웨어|apk|파일|기기|휴대전화|전화기|단말기|컴퓨터|노트북|태블릿|pc|폰/u;
const appStatus =
  /^(?:기|권한|기능|작업|절차|요청|요구)?[을를은는이가도]?(?:방법|여부|상태|내역|기록|이력|설명|안내|시각|날짜|일자|과정|오류|실패|제한|불가|도움말|확인서|중(?:입|이|$)|됐|되었|한적|한(?:앱|프로그램|소프트웨어|어플|애플리케이션|파일)|되었던|된|했던|되어있|돼있|해두었|해놓은|(?:하|마치)셨|마쳤|하였|해본|해봤|했(?:습|어|다)|았|끝났|끝나지|완료(?:$|했|됐|되었|된|안내|알림)|전(?:에|$)|후(?:에|$))/u;
const appRemoved =
  /해제|차단|중지|중단|거부|거절|취소|종료|비활성|꺼져|끊겼|금지|필요(?:가|는)?없|필요하지않|지마|지말|지않|주의하|조심하|신고하|예방|피하세|(?:하면|해선)안/u;
const pastControl =
  /(?:허용|승인|연결|시작|수락|권한부여|공유|동의)(?:한|이|가)?(?:이력|기록|내역|완료|되었|됐|했습|하셨|해제|종료|끝났)/u;
const remoteDirective =
  /허용|권한부여|승인|요청|요구|켜|수락|동의|연결|시작|실행|설치|진행|제공|넘겨|맡겨|열어|허락|활성화|가능하게|하도록|할수있게|시켜|선택/u;
const appTopic =
  /^[이가을를는은]?(?:할예정|예정|계획|문의|참고|선택사항|관련|여부|가능|건$|기록|사실|대상)/u;
const appDirective =
  /^(?:기|버튼|항목|설정|권한|절차)?(?:[을를은는이가만]|부터)?(?:다시|좀|먼저)?(?:해(?!본|봤)|하(?:세|십|셔|시|고|여|라|도록|는|면|려|길|기|실|자)|한후|한다음|할것|달|주|줘|필요|부탁|바라|바랍|바람|요망|권장|강요|요구|요청|유도|진행|선택|클릭|눌러|누르|시작|완료해|완료하|으세|으십|아주|아달|아야|허용|승인|동의|수락)/u;

function appIntent(s) {
  let reported = false;
  for (const m of s.matchAll(appCue)) {
    const stem = m[0];
    const before = s.slice(Math.max(0, m.index - 20), m.index);
    const after = s.slice(m.index + stem.length, m.index + stem.length + 18);
    const remote = /원격|공유|제어권/.test(stem);
    const device = appObject.test(before) || /앱|소프트웨어|프로그램|apk/.test(after);
    if ((!after && !/깔(?:아|라|자)/.test(stem)) || /^[이가]?여부$/.test(after)) continue;
    if (!remote && !device) {
      // A physical object can also be installed. A document can be downloaded.
      if (
        /[가-힣]{2,}(?:을|를|의)$/.test(before) ||
        /내려받|다운받/.test(stem) ||
        (before &&
          /^(?:을|를)?요청/.test(after) &&
          !/(?:먼저|다시|미리|시작|나서|후에|으로|에서)$/.test(before))
      )
        continue;
    }
    if (
      appRemoved.test(after) ||
      appStatus.test(after) ||
      pastControl.test(after) ||
      /깔았|깔지/.test(stem) ||
      (/(?:이미|기존에).{0,6}$/.test(before) && /^(?:한|해둔|해놓|되어|된|해두신)/.test(after))
    ) {
      reported = true;
      continue;
    }
    // The object supplies context for less formal or indirect requests.
    if (
      appDirective.test(after) ||
      (remote && (remoteDirective.test(after) || (device && stem.startsWith("원격으로")))) ||
      (!remote && device && !appTopic.test(after))
    )
      return "request";
  }
  return reported ? "routine" : null;
}
const denial =
  /(?:지(?:마십|마시|마세|말고|말라|않아도|않습)|필요(?:가|는)?없|적(?:이)?없|하지(?:마|않)|하지도마|하지말|말아|금지|불필요|허용하지|차단했|차단됐|거부했|거절했|필요없|필요하지않|주의(?:하|바|문|안내|$)|삼가|하지않|안해도|보내지(?:않|마|말)|누르지|열지마|알려주지|해선안|하면안|요청없|요구없|피하세|거절하|응하지|조심하|계시지않|요청한적없|받지않|요청이없|정지되지않|금합니다)/u;
const completed =
  /(?:이미설치|되어있|설치해두었|끝났|완료했|확정|승인(?:이)?완료|정상처리|하셨|되었|됐습니다|받았|완료(?:되|했|안내|알림|함|입니다|되었습니다|$)|취소완료|마쳤|발급됐|처리됐|이미끝|종료되|종료하였|종료됐|마감되|마감됐|지났|마감했|지난주|어제마감|지급완료|실행내역|배송중|완료된|종료했)/u;
const routine =
  /(?:열립니다|개최됩|진행중입|하고있습|예정입|부재중전화|시작합니|그대로사용|변동없|안내(?:문|드립|입니다|사항|해요|만|$)|알림|공지|발송|배달|배송|수령|도착|처리결과|내역|결제승인|입금확인|신청확인|예약(?:일|이|을|내용|하신|일정|확인|하셨|시간)|진행됩니다|정기점검|예정|휴무|개최|운영시간|개관|일정|변경되|안전수칙|예방|출금|승인되|접수되|이용해주셔서|정상적으로|발급|잔액|행사가|예방수칙|입니다$)/u;
const request =
  /(?:주시겠|주세|주실|주십시오|읽어보|선택해|골라|해주|해달|하라|보내|해줘|하십|해보|하세요|바랍니다|요청|재촉|요구|신청하(?!신|셨)|(?<!원격)접속|눌러|누르|클릭|열어|입력|수정해|확인해|방문해|내려받아보|부탁|해야|응답|답해|마쳐|회신|갱신|행동을|통화해|연락해|접속해|서둘|지시|재촉|한정|제한|압박|재등록|유도)/u;
export function assess(raw) {
  const normalized = raw
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu, "")
    .toLowerCase();
  const found = new Set();
  const web = normalized.match(url);
  if (web) found.add("link");
  const cleaned = normalized.replace(new RegExp(url, "giu"), " 웹주소 ");
  const slices = cleaned
    .split(
      /[\n.!?。;·•]|(?<=마시고|않으셔도|않고|마세요|금지|불필요|말고)[,，\s]+|(?:하지만|그런데|다만|대신에)/u,
    )
    .map((s) => s.replace(/[\s“”'"‘’…:()\[\]·_-]/gu, ""))
    .filter(Boolean);
  let action = false,
    notice = false;
  for (const s of slices) {
    if (
      /(?:관련해서|관련|관하여|중으로|이내|관련해|관련내용|가능여부|확인중)$/.test(s) &&
      !request.test(s)
    )
      continue;
    const app = appIntent(s);
    const no = denial.test(s),
      done = completed.test(s),
      wants = request.test(
        app === "routine"
          ? s.replace(
              /(?:요청|요구)(?=[이가은는도]?(?:취소|철회|거절|거부|회수|종료|해제|차단|완료|중단|승인|접수))/gu,
              "",
            )
          : s,
      );
    if (no || done || app === "routine" || routine.test(s)) notice = true;
    if (no) continue;
    if (app === "request" && (!done || wants)) found.add("app");
    if (wants && /(?:바로|곧장|당장)(?!가기|잡)/.test(s)) found.add("urgent");
    if (wants) action = true;
    for (const [id, rx] of Object.entries(rules)) {
      if (
        !rx.test(s) &&
        !(id === "money" && /(?:지시|부탁|요구|요청).{0,9}(?:입금|송금|결제|납부|이체)/.test(s))
      )
        continue;
      if (done && !wants) continue;
      if (id === "urgent" && !wants && routine.test(s) && !/(마감(?:이)?임박|긴급|재촉|압박)/u.test(s))
        continue;
      if (
        id === "money" &&
        /(?:영수증|입금자명|완료내역|결제일|결제금액|입금내역|결제내역|송금내역|결제취소|입금예정|입금완료|처리내역|승인내역)/u.test(
          s,
        ) &&
        !wants
      )
        continue;
      found.add(id);
    }
  }
  const priority = ["secret", "app", "money", "contact", "link", "urgent"];
  const signals = priority.filter((x) => found.has(x));
  const hasAction = signals.some((s) => !["link", "urgent"].includes(s));
  const context =
    hasAction || action || signals.includes("urgent") ? "request" : notice ? "routine" : "unclear";
  return { signals, context, topic: signals[0] ?? context };
}
export function validInput(text) {
  if (!text.trim()) return "문자를 입력하거나 아래 예시를 선택해 주세요.";
  if (text.length > MAX) return "문자가 너무 길어요. 필요한 부분만 1,500자 이내로 입력해 주세요.";
  if (!/[\p{L}\p{N}]/u.test(text)) return "읽을 수 있는 글자가 없어요. 원문과 대조해 주세요.";
  return "";
}
// Never render user-controlled URLs as anchors. Redact identifiers in the review only.
export function excerpt(text) {
  return text
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu, "")
    .replace(/[^@\s]+@[^@\s]+\.[^@\s]+/g, "[이메일]")
    .replace(/(?:h(?:tt|xx)ps?:\/\/|www\.)[가-힣][^\s<>]*/giu, "[웹 주소]")
    .replace(new RegExp(url, "giu"), "[웹 주소]")
    .replace(/(?:\d[\s\-().]*){4,}/g, "[숫자] ")
    .replace(/https?:\/\//gi, "[주소] ");
}
